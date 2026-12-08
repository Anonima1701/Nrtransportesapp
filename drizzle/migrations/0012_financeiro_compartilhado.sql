-- NR Transportes: executar no banco atual, uma vez, após backup.
BEGIN;
ALTER TABLE public.clientes ADD COLUMN tipo_cliente text NOT NULL DEFAULT 'pessoa' CHECK(tipo_cliente IN ('pessoa','agencia','empresa')),
 ADD COLUMN responsavel text, ADD COLUMN condicao_pagamento text NOT NULL DEFAULT 'entrada_50' CHECK(condicao_pagamento IN ('entrada_50','integral','pos_viagem')),
 ADD COLUMN prazo_pagamento_dias integer NOT NULL DEFAULT 0 CHECK(prazo_pagamento_dias BETWEEN 0 AND 365);
ALTER TABLE public.orcamentos ADD COLUMN vencimento_recebimento date;
ALTER TABLE public.orcamentos DROP CONSTRAINT orcamentos_forma_cobranca_check;
ALTER TABLE public.orcamentos ADD CONSTRAINT orcamentos_forma_cobranca_check CHECK(forma_cobranca IN ('entrada_50','integral','pos_viagem'));
ALTER TABLE public.manutencoes ADD COLUMN fornecedor text,
 ADD COLUMN valor_entrada numeric(12,2) NOT NULL DEFAULT 0,
 ADD COLUMN quantidade_parcelas integer NOT NULL DEFAULT 1,
 ADD COLUMN valor_pago numeric(12,2), ADD COLUMN primeiro_vencimento date;
-- Valores antigos não foram comprovados: NULL significa pagamento a conciliar.
ALTER TABLE public.manutencoes ADD CONSTRAINT manutencao_financeiro_valido CHECK (
 custo >= 0 AND valor_entrada BETWEEN 0 AND custo AND quantidade_parcelas BETWEEN 1 AND 120
 AND (valor_pago IS NULL OR (valor_pago BETWEEN 0 AND custo AND valor_pago >= valor_entrada))
 AND (custo = valor_entrada OR primeiro_vencimento IS NOT NULL OR valor_pago IS NULL OR valor_pago = custo)
 ) NOT VALID;
-- Preserva as políticas restritivas existentes e registra o compartilhamento já aplicado.
DO $$ DECLARE t text; BEGIN
 FOREACH t IN ARRAY ARRAY['clientes','motoristas','veiculos','servicos','orcamentos','pagamentos','manutencoes'] LOOP
 EXECUTE format('DROP POLICY IF EXISTS owner_all ON public.%I',t);
 EXECUTE format('DROP POLICY IF EXISTS admin_compartilhado ON public.%I',t);
 EXECUTE format('CREATE POLICY admin_compartilhado ON public.%I FOR ALL TO authenticated USING (public.has_role(auth.uid(), ''admin'')) WITH CHECK (public.has_role(auth.uid(), ''admin''))',t);
 END LOOP;
END $$;
DROP POLICY IF EXISTS owner_read ON public.motorista_autorizacoes;
DROP POLICY IF EXISTS admin_compartilhado_read ON public.motorista_autorizacoes;
CREATE POLICY admin_compartilhado_read ON public.motorista_autorizacoes FOR SELECT TO authenticated USING(public.has_role(auth.uid(),'admin'));
CREATE OR REPLACE FUNCTION public.resumo_orcamento(_id uuid)
RETURNS TABLE(valor_total numeric, valor_exigido numeric, valor_recebido numeric, saldo numeric, status_pagamento text, servico_id uuid)
LANGUAGE sql STABLE SECURITY INVOKER SET search_path = public AS $$
  SELECT o.valor,
    CASE WHEN o.forma_cobranca='pos_viagem' THEN 0 WHEN o.forma_cobranca='integral' THEN o.valor ELSE round(o.valor/2,2) END,
    coalesce(r.v,0), greatest(o.valor-coalesce(r.v,0),0),
    CASE WHEN coalesce(r.v,0)<=0 THEN 'pendente' WHEN coalesce(r.v,0)>=o.valor THEN 'pago' ELSE 'parcial' END,
    (SELECT s.id FROM servicos s WHERE s.orcamento_id=o.id)
  FROM orcamentos o
  LEFT JOIN LATERAL (SELECT sum(p.valor) v FROM pagamentos p WHERE (p.orcamento_id=o.id OR (p.orcamento_id IS NULL AND EXISTS (SELECT 1 FROM servicos s WHERE s.id=p.servico_id AND s.orcamento_id=o.id))) AND p.status='pago') r ON true
  WHERE o.id=_id AND public.has_role(auth.uid(),'admin');
$$;

CREATE OR REPLACE FUNCTION public.agendar_se_quitado(_id uuid)
 RETURNS uuid LANGUAGE plpgsql SET search_path TO 'public'
AS $function$
DECLARE o orcamentos; sid uuid;
BEGIN
 IF auth.uid() IS NULL OR NOT public.has_role(auth.uid(),'admin') THEN RAISE EXCEPTION 'Acesso negado' USING ERRCODE='42501'; END IF;
 SELECT * INTO o FROM orcamentos WHERE id=_id FOR UPDATE;
 IF NOT FOUND THEN RAISE EXCEPTION 'Orçamento não encontrado'; END IF;
 SELECT id INTO sid FROM servicos WHERE orcamento_id=o.id;
 IF sid IS NOT NULL THEN RETURN sid; END IF;
 IF o.status<>'aceito' OR o.data_prevista IS NULL THEN RETURN NULL; END IF;
 PERFORM validar_atribuicao_motorista(o.motorista_id,(o.data_prevista+o.horario_saida) AT TIME ZONE 'America/Fortaleza',o.data_retorno,o.id,NULL);
 INSERT INTO servicos(cliente_id,motorista_id,veiculo_id,origem,destino,data_ida,data_volta,passageiros,valor,distancia_ida_km,dias_parados,status,observacoes,orcamento_id,confirmado_por,confirmado_em)
 VALUES(o.cliente_id,o.motorista_id,o.veiculo_id,o.origem,o.destino,(o.data_prevista+o.horario_saida) AT TIME ZONE 'America/Fortaleza',o.data_retorno,o.passageiros,o.valor,o.distancia_ida_km,o.dias_parados,'agendado',o.observacoes,o.id,auth.uid(),now())
 ON CONFLICT(orcamento_id) WHERE orcamento_id IS NOT NULL DO NOTHING RETURNING id INTO sid;
 sid := coalesce(sid,(SELECT id FROM servicos WHERE orcamento_id=o.id));
 UPDATE pagamentos SET servico_id=sid WHERE orcamento_id=o.id AND servico_id IS NULL;
 RETURN sid;
END $function$;

CREATE OR REPLACE FUNCTION public.aceitar_orcamento(_id uuid, _forma text)
RETURNS uuid LANGUAGE plpgsql SECURITY INVOKER SET search_path = public AS $$
BEGIN
 IF auth.uid() IS NULL OR NOT public.has_role(auth.uid(),'admin') THEN RAISE EXCEPTION 'Acesso negado' USING ERRCODE='42501'; END IF;
  IF _forma IS NULL OR _forma NOT IN ('entrada_50','integral','pos_viagem') THEN RAISE EXCEPTION 'Forma inválida'; END IF;
  UPDATE orcamentos SET status='aceito', forma_cobranca=_forma, aceito_em=coalesce(aceito_em,now()), aceito_por=coalesce(aceito_por,auth.uid())
  WHERE id=_id AND status IN ('rascunho','pendente','enviado','aguardando_confirmacao','aceito');
  IF NOT FOUND THEN RAISE EXCEPTION 'Orçamento não encontrado'; END IF;
  RETURN agendar_se_quitado(_id);
END $$;

CREATE OR REPLACE FUNCTION public.registrar_recebimento(_id uuid, _valor numeric, _forma text)
RETURNS uuid LANGUAGE plpgsql SECURITY INVOKER SET search_path = public AS $$
DECLARE r record;
BEGIN
 IF auth.uid() IS NULL OR NOT public.has_role(auth.uid(),'admin') THEN RAISE EXCEPTION 'Acesso negado' USING ERRCODE='42501'; END IF;
  PERFORM 1 FROM public.orcamentos WHERE id=_id AND status='aceito' FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'Orçamento aceito não encontrado'; END IF;
  SELECT * INTO r FROM resumo_orcamento(_id);
  IF NOT FOUND THEN RAISE EXCEPTION 'Orçamento não encontrado'; END IF;
  IF _valor IS NULL OR _valor::text IN ('NaN','Infinity','-Infinity') OR _valor <> round(_valor,2) OR _valor <= 0 THEN RAISE EXCEPTION 'Valor deve ser maior que zero'; END IF;
  IF _valor > r.saldo THEN RAISE EXCEPTION 'Valor maior que o saldo pendente'; END IF;
  INSERT INTO pagamentos(orcamento_id, servico_id, valor, forma, status, observacoes, confirmado_por, confirmado_em)
  VALUES (_id, r.servico_id, _valor, coalesce(_forma,'pix'), 'pago', 'Recebimento de orçamento', auth.uid(), now());
  RETURN agendar_se_quitado(_id);
END $$;

CREATE OR REPLACE FUNCTION public.situacao_motorista(_motorista uuid, _inicio timestamptz, _fim timestamptz, _orcamento uuid DEFAULT NULL, _servico uuid DEFAULT NULL)
RETURNS TABLE(disponivel boolean, conflito boolean, autorizado boolean) LANGUAGE plpgsql SET search_path TO 'public' AS $$
BEGIN
 IF auth.uid() IS NULL OR NOT public.has_role(auth.uid(),'admin') THEN RAISE EXCEPTION 'Acesso negado' USING ERRCODE='42501'; END IF;
 IF NOT EXISTS(SELECT 1 FROM motoristas WHERE id=_motorista) THEN RAISE EXCEPTION 'Motorista não encontrado'; END IF;
 RETURN QUERY SELECT m.ativo AND m.disponivel,
 EXISTS(SELECT 1 FROM servicos s WHERE s.motorista_id=m.id AND s.status NOT IN ('concluido','cancelado') AND s.id IS DISTINCT FROM _servico AND (_orcamento IS NULL OR s.orcamento_id IS DISTINCT FROM _orcamento) AND _inicio < coalesce(s.data_volta,'infinity'::timestamptz) AND coalesce(_fim,'infinity'::timestamptz) > s.data_ida),
 EXISTS(SELECT 1 FROM motorista_autorizacoes a WHERE a.orcamento_id=_orcamento AND a.motorista_id=m.id AND a.inicio=_inicio AND a.fim=_fim)
 FROM motoristas m WHERE m.id=_motorista;
END $$;

CREATE OR REPLACE FUNCTION public.validar_atribuicao_motorista(_motorista uuid, _inicio timestamptz, _fim timestamptz, _orcamento uuid DEFAULT NULL, _servico uuid DEFAULT NULL)
RETURNS void LANGUAGE plpgsql SET search_path=public AS $$
DECLARE r record;
BEGIN
 IF _motorista IS NULL THEN RETURN; END IF;
 IF NOT public.has_role(auth.uid(),'admin') THEN RAISE EXCEPTION 'Somente o administrador pode atribuir motoristas'; END IF;
 PERFORM 1 FROM motoristas WHERE id=_motorista FOR UPDATE;
 IF NOT FOUND THEN RAISE EXCEPTION 'Motorista não encontrado'; END IF;
 IF _inicio IS NULL OR _fim IS NULL OR _fim<=_inicio THEN RAISE EXCEPTION 'Informe saída e retorno válidos para atribuir o motorista'; END IF;
 SELECT * INTO r FROM situacao_motorista(_motorista,_inicio,_fim,_orcamento,_servico);
 IF r.conflito THEN RAISE EXCEPTION 'Motorista com conflito de horário em outro serviço'; END IF;
 IF NOT r.disponivel AND NOT r.autorizado THEN RAISE EXCEPTION 'Motorista indisponível. Selecione outro motorista ou solicite autorização explícita do administrador'; END IF;
END $$;

CREATE OR REPLACE FUNCTION public.autorizar_motorista_indisponivel(_orcamento uuid, _motivo text, _motorista uuid DEFAULT NULL)
 RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public'
AS $function$
DECLARE o orcamentos; r record; inicio timestamptz; mid uuid;
BEGIN
 IF auth.uid() IS NULL OR NOT has_role(auth.uid(),'admin') THEN RAISE EXCEPTION 'Somente o administrador pode autorizar a substituição'; END IF;
 IF length(trim(coalesce(_motivo,'')))<10 THEN RAISE EXCEPTION 'Descreva a verificação realizada (mínimo 10 caracteres)'; END IF;
 SELECT * INTO o FROM orcamentos WHERE id=_orcamento FOR UPDATE;
 mid := coalesce(_motorista, o.motorista_id);
 IF NOT FOUND OR mid IS NULL THEN RAISE EXCEPTION 'Orçamento ou motorista não encontrado'; END IF;
 IF EXISTS(SELECT 1 FROM servicos WHERE orcamento_id=o.id) THEN RAISE EXCEPTION 'Serviço já agendado: faça a substituição pela Agenda'; END IF;
 PERFORM 1 FROM motoristas WHERE id=mid FOR UPDATE;
 IF NOT FOUND THEN RAISE EXCEPTION 'Motorista não encontrado'; END IF;
 inicio := (o.data_prevista+o.horario_saida) AT TIME ZONE 'America/Fortaleza';
 IF inicio IS NULL OR o.data_retorno IS NULL OR o.data_retorno<=inicio THEN RAISE EXCEPTION 'Informe saída e retorno válidos'; END IF;
 SELECT * INTO r FROM situacao_motorista(mid,inicio,o.data_retorno,o.id,NULL);
 IF r.conflito THEN RAISE EXCEPTION 'Autorização não pode ignorar conflito de horário'; END IF;
 INSERT INTO motorista_autorizacoes(owner_id,orcamento_id,motorista_id,inicio,fim,motivo,autorizado_por) VALUES(auth.uid(),o.id,mid,inicio,o.data_retorno,trim(_motivo),auth.uid());
 IF o.motorista_id IS DISTINCT FROM mid THEN UPDATE orcamentos SET motorista_id=mid WHERE id=o.id; END IF;
END $function$;

CREATE OR REPLACE FUNCTION public.guard_atribuicao_motorista() RETURNS trigger LANGUAGE plpgsql SET search_path=public AS $$
DECLARE inicio timestamptz; viagem public.servicos;
BEGIN
 IF TG_WHEN='AFTER' THEN RETURN NEW; END IF;
 IF auth.uid() IS NULL THEN RETURN NEW; END IF;
 IF TG_TABLE_NAME='orcamentos' THEN
  inicio := (NEW.data_prevista+NEW.horario_saida) AT TIME ZONE 'America/Fortaleza';
  IF TG_OP='UPDATE' THEN
   IF NEW.motorista_id IS NOT DISTINCT FROM OLD.motorista_id AND NEW.data_prevista IS NOT DISTINCT FROM OLD.data_prevista AND NEW.horario_saida IS NOT DISTINCT FROM OLD.horario_saida AND NEW.data_retorno IS NOT DISTINCT FROM OLD.data_retorno THEN RETURN NEW; END IF;
   SELECT * INTO viagem FROM public.servicos WHERE orcamento_id=NEW.id;
   IF FOUND THEN
    IF pg_trigger_depth()>1 AND NEW.motorista_id IS NOT DISTINCT FROM viagem.motorista_id AND inicio IS NOT DISTINCT FROM viagem.data_ida AND NEW.data_retorno IS NOT DISTINCT FROM viagem.data_volta THEN RETURN NEW; END IF;
    RAISE EXCEPTION 'Viagem já agendada: altere o motorista e o período na Agenda de serviços';
   END IF;
  END IF;
  IF NEW.motorista_id IS NULL THEN
   IF TG_OP='UPDATE' AND OLD.motorista_id IS NOT NULL AND NOT public.has_role(auth.uid(),'admin') THEN RAISE EXCEPTION 'Somente o administrador pode remover a atribuição'; END IF;
  ELSE PERFORM public.validar_atribuicao_motorista(NEW.motorista_id,inicio,NEW.data_retorno,NEW.id,NULL); END IF;
 ELSE
  IF TG_OP='UPDATE' THEN
   IF NEW.motorista_id IS NOT DISTINCT FROM OLD.motorista_id AND NEW.data_ida IS NOT DISTINCT FROM OLD.data_ida AND NEW.data_volta IS NOT DISTINCT FROM OLD.data_volta AND NEW.status IS NOT DISTINCT FROM OLD.status AND NEW.orcamento_id IS NOT DISTINCT FROM OLD.orcamento_id THEN RETURN NEW; END IF;
  END IF;
  IF NEW.motorista_id IS NULL THEN
   IF TG_OP='UPDATE' AND OLD.motorista_id IS NOT NULL AND NOT public.has_role(auth.uid(),'admin') THEN RAISE EXCEPTION 'Somente o administrador pode remover a atribuição'; END IF;
  ELSIF NEW.status NOT IN ('concluido','cancelado') THEN PERFORM public.validar_atribuicao_motorista(NEW.motorista_id,NEW.data_ida,NEW.data_volta,NEW.orcamento_id,NEW.id); END IF;
 END IF;
 RETURN NEW;
END $$;

CREATE OR REPLACE FUNCTION public.sincronizar_viagem_orcamento() RETURNS trigger LANGUAGE plpgsql SET search_path=public AS $$
BEGIN
 IF pg_trigger_depth()>1 THEN RETURN NEW; END IF;
 IF TG_TABLE_NAME='servicos' THEN
  IF NEW.orcamento_id IS NULL THEN RETURN NEW; END IF;
  UPDATE orcamentos SET cliente_id=NEW.cliente_id,motorista_id=NEW.motorista_id,veiculo_id=NEW.veiculo_id,origem=NEW.origem,destino=NEW.destino,data_prevista=(NEW.data_ida AT TIME ZONE 'America/Fortaleza')::date,horario_saida=(NEW.data_ida AT TIME ZONE 'America/Fortaleza')::time,data_retorno=NEW.data_volta,passageiros=NEW.passageiros,valor=NEW.valor,distancia_ida_km=NEW.distancia_ida_km,dias_parados=NEW.dias_parados,observacoes=NEW.observacoes WHERE id=NEW.orcamento_id;
 ELSE
  UPDATE servicos SET cliente_id=NEW.cliente_id,motorista_id=NEW.motorista_id,veiculo_id=NEW.veiculo_id,origem=NEW.origem,destino=NEW.destino,data_ida=(NEW.data_prevista+NEW.horario_saida) AT TIME ZONE 'America/Fortaleza',data_volta=NEW.data_retorno,passageiros=NEW.passageiros,valor=NEW.valor,distancia_ida_km=NEW.distancia_ida_km,dias_parados=NEW.dias_parados,observacoes=NEW.observacoes,status=CASE WHEN NEW.status='cancelado' AND status<>'concluido' THEN 'cancelado' ELSE status END WHERE orcamento_id=NEW.id;
  IF NEW.status='aceito' THEN PERFORM public.agendar_se_quitado(NEW.id); END IF;
 END IF;
 RETURN NEW;
END $$;
CREATE OR REPLACE FUNCTION public.registrar_pagamento_manutencao(_id uuid, _valor numeric)
RETURNS void LANGUAGE plpgsql SECURITY INVOKER SET search_path = '' AS $$
BEGIN
 IF auth.uid() IS NULL OR NOT public.has_role(auth.uid(),'admin') THEN RAISE EXCEPTION 'Acesso negado' USING ERRCODE='42501'; END IF;
 IF _valor IS NULL OR _valor::text IN ('NaN','Infinity','-Infinity') OR _valor <= 0 OR _valor <> round(_valor,2) THEN RAISE EXCEPTION 'Informe um valor positivo com até dois decimais'; END IF;
 UPDATE public.manutencoes SET valor_pago=valor_pago+_valor WHERE id=_id AND valor_pago IS NOT NULL AND valor_pago+_valor<=custo;
 IF NOT FOUND THEN RAISE EXCEPTION 'Valor superior ao saldo, registro inexistente ou pagamento a conciliar'; END IF;
END $$;
REVOKE ALL ON FUNCTION public.registrar_pagamento_manutencao(uuid,numeric) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.registrar_pagamento_manutencao(uuid,numeric) TO authenticated;
CREATE OR REPLACE FUNCTION public.definir_vencimento_recebimento() RETURNS trigger LANGUAGE plpgsql SECURITY INVOKER SET search_path='' AS $$
BEGIN
 IF NEW.vencimento_recebimento IS NULL AND NEW.forma_cobranca='pos_viagem' AND NEW.data_retorno IS NOT NULL THEN
  NEW.vencimento_recebimento := (NEW.data_retorno AT TIME ZONE 'America/Fortaleza')::date + coalesce((SELECT prazo_pagamento_dias FROM public.clientes WHERE id=NEW.cliente_id),0);
 END IF;
 RETURN NEW;
END $$;
CREATE TRIGGER c_orcamento_vencimento BEFORE INSERT OR UPDATE ON public.orcamentos FOR EACH ROW EXECUTE FUNCTION public.definir_vencimento_recebimento();
NOTIFY pgrst, 'reload schema';
COMMIT;
