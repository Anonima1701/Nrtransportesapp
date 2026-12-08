BEGIN;
-- Aplicar após 0013. Não altera as políticas administrativas existentes.
CREATE TABLE public.motorista_contas (
 motorista_id uuid PRIMARY KEY REFERENCES public.motoristas(id) ON DELETE CASCADE,
 user_id uuid NOT NULL UNIQUE REFERENCES auth.users(id) ON DELETE CASCADE,
 vinculado_por uuid REFERENCES auth.users(id) ON DELETE SET NULL,
 vinculado_em timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE public.motorista_contas ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.motorista_contas FROM PUBLIC, anon, authenticated;
CREATE FUNCTION public.contas_motoristas_admin() RETURNS TABLE(user_id uuid,email text,nome text,motorista_id uuid)
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path='' AS $$
BEGIN
 IF NOT public.has_role(auth.uid(),'admin') THEN RAISE EXCEPTION 'Acesso negado'; END IF;
 RETURN QUERY SELECT u.id,u.email::text,coalesce(u.raw_user_meta_data->>'nome',''),c.motorista_id
 FROM auth.users u LEFT JOIN public.motorista_contas c ON c.user_id=u.id
 WHERE public.has_role(u.id,'motorista') AND NOT public.has_role(u.id,'admin') AND u.email_confirmed_at IS NOT NULL ORDER BY u.email;
END $$;
CREATE FUNCTION public.vincular_motorista(_motorista uuid,_usuario uuid) RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
BEGIN
 IF NOT public.has_role(auth.uid(),'admin') THEN RAISE EXCEPTION 'Acesso negado'; END IF;
 PERFORM 1 FROM public.motoristas WHERE id=_motorista FOR UPDATE;
 IF NOT FOUND THEN RAISE EXCEPTION 'Motorista não encontrado'; END IF;
 IF _usuario IS NULL THEN DELETE FROM public.motorista_contas WHERE motorista_id=_motorista; RETURN; END IF;
 IF NOT EXISTS(SELECT 1 FROM auth.users WHERE id=_usuario AND email_confirmed_at IS NOT NULL) OR NOT public.has_role(_usuario,'motorista') OR public.has_role(_usuario,'admin') THEN RAISE EXCEPTION 'Conta de motorista inválida ou não confirmada'; END IF;
 INSERT INTO public.motorista_contas(motorista_id,user_id,vinculado_por) VALUES(_motorista,_usuario,auth.uid())
 ON CONFLICT(motorista_id) DO UPDATE SET user_id=excluded.user_id,vinculado_por=excluded.vinculado_por,vinculado_em=now();
END $$;
CREATE FUNCTION public.meu_motorista() RETURNS uuid LANGUAGE sql STABLE SECURITY DEFINER SET search_path='' AS $$
 SELECT m.id FROM public.motoristas m JOIN public.motorista_contas c ON c.motorista_id=m.id
 WHERE c.user_id=auth.uid() AND m.ativo AND public.has_role(auth.uid(),'motorista') AND NOT public.has_role(auth.uid(),'admin');
$$;
CREATE FUNCTION public.painel_motorista() RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path='' AS $$
DECLARE mid uuid:=public.meu_motorista();
BEGIN
 IF mid IS NULL THEN RETURN jsonb_build_object('motorista',null,'viagens','[]'::jsonb); END IF;
 RETURN jsonb_build_object('motorista',(SELECT jsonb_build_object('nome',m.nome,'disponivel',m.disponivel) FROM public.motoristas m WHERE m.id=mid),
 'viagens',coalesce((SELECT jsonb_agg(jsonb_build_object('id',s.id,'origem',s.origem,'destino',s.destino,'data_ida',s.data_ida,'data_volta',s.data_volta,'status',s.status,'passageiros',s.passageiros,'tipo',s.tipo,'inicio_real',s.inicio_real,'fim_real',s.fim_real,'km_inicial',s.km_inicial,'km_final',s.km_final,'cliente',c.nome,'veiculo',v.modelo,'placa',v.placa) ORDER BY s.data_ida,s.id) FROM public.servicos s LEFT JOIN public.clientes c ON c.id=s.cliente_id LEFT JOIN public.veiculos v ON v.id=s.veiculo_id WHERE s.motorista_id=mid),'[]'::jsonb));
END $$;
-- A precificação não deve ser recalculada em uma alteração puramente operacional.
CREATE OR REPLACE FUNCTION public.calcular_preco_viagem() RETURNS trigger LANGUAGE plpgsql SET search_path=public AS $$
BEGIN
 IF TG_OP='UPDATE' THEN
  IF NEW.distancia_ida_km IS NOT DISTINCT FROM OLD.distancia_ida_km AND NEW.dias_parados IS NOT DISTINCT FROM OLD.dias_parados AND NEW.valor IS NOT DISTINCT FROM OLD.valor THEN RETURN NEW; END IF;
 END IF;
 IF NEW.distancia_ida_km IS NOT NULL THEN NEW.valor:=round(NEW.distancia_ida_km*2*6+NEW.dias_parados*700,2); END IF; RETURN NEW;
END $$;
CREATE OR REPLACE FUNCTION public.guard_atribuicao_motorista() RETURNS trigger LANGUAGE plpgsql SET search_path=public AS $$
DECLARE inicio timestamptz; viagem public.servicos;
BEGIN
 IF TG_WHEN='AFTER' THEN RETURN NEW; END IF;
 IF auth.uid() IS NULL THEN RETURN NEW; END IF;
 IF TG_TABLE_NAME='servicos' AND TG_OP='UPDATE' THEN
  IF public.has_role(auth.uid(),'motorista') AND NOT public.has_role(auth.uid(),'admin')
   AND EXISTS (SELECT 1 FROM public.motorista_contas c JOIN public.motoristas m ON m.id=c.motorista_id WHERE c.user_id=auth.uid() AND m.ativo AND m.id=OLD.motorista_id)
   AND (to_jsonb(NEW)-ARRAY['status','inicio_real','fim_real','km_inicial','km_final']) = (to_jsonb(OLD)-ARRAY['status','inicio_real','fim_real','km_inicial','km_final'])
   AND ((OLD.status IN ('agendado','confirmado') AND NEW.status='em_andamento') OR (OLD.status='em_andamento' AND NEW.status='concluido')) THEN RETURN NEW; END IF;
 END IF;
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
  IF TG_OP='UPDATE' THEN
   IF (to_jsonb(NEW)-ARRAY['status','inicio_real','fim_real','km_inicial','km_final','confirmado_por','confirmado_em']) = (to_jsonb(OLD)-ARRAY['status','inicio_real','fim_real','km_inicial','km_final','confirmado_por','confirmado_em']) THEN RETURN NEW; END IF;
  END IF;
  IF NEW.orcamento_id IS NULL THEN RETURN NEW; END IF;
  UPDATE orcamentos SET cliente_id=NEW.cliente_id,motorista_id=NEW.motorista_id,veiculo_id=NEW.veiculo_id,origem=NEW.origem,destino=NEW.destino,data_prevista=(NEW.data_ida AT TIME ZONE 'America/Fortaleza')::date,horario_saida=(NEW.data_ida AT TIME ZONE 'America/Fortaleza')::time,data_retorno=NEW.data_volta,passageiros=NEW.passageiros,valor=NEW.valor,distancia_ida_km=NEW.distancia_ida_km,dias_parados=NEW.dias_parados,observacoes=NEW.observacoes WHERE id=NEW.orcamento_id;
 ELSE
  UPDATE servicos SET cliente_id=NEW.cliente_id,motorista_id=NEW.motorista_id,veiculo_id=NEW.veiculo_id,origem=NEW.origem,destino=NEW.destino,data_ida=(NEW.data_prevista+NEW.horario_saida) AT TIME ZONE 'America/Fortaleza',data_volta=NEW.data_retorno,passageiros=NEW.passageiros,valor=NEW.valor,distancia_ida_km=NEW.distancia_ida_km,dias_parados=NEW.dias_parados,observacoes=NEW.observacoes,status=CASE WHEN NEW.status='cancelado' AND status<>'concluido' THEN 'cancelado' ELSE status END WHERE orcamento_id=NEW.id;
  IF NEW.status='aceito' THEN PERFORM public.agendar_se_quitado(NEW.id); END IF;
 END IF;
 RETURN NEW;
END $$;
CREATE FUNCTION public.executar_viagem_motorista(_id uuid,_acao text,_km numeric) RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE mid uuid:=public.meu_motorista(); s public.servicos; momento timestamptz:=clock_timestamp();
BEGIN
 IF mid IS NULL THEN RAISE EXCEPTION 'Conta não vinculada ou inativa'; END IF;
 -- Serializa inícios do mesmo motorista e alterações de vínculo.
 PERFORM 1 FROM public.motoristas WHERE id=mid FOR UPDATE;
 IF public.meu_motorista() IS DISTINCT FROM mid THEN RAISE EXCEPTION 'Vínculo alterado'; END IF;
 SELECT * INTO s FROM public.servicos WHERE id=_id AND motorista_id=mid FOR UPDATE;
 IF NOT FOUND THEN RAISE EXCEPTION 'Viagem não disponível'; END IF;
 IF _km IS NULL OR _km<0 OR _km>=100000000000 OR _km<>round(_km,1) THEN RAISE EXCEPTION 'Quilometragem inválida'; END IF;
 IF _acao='iniciar' THEN
  IF s.status NOT IN ('agendado','confirmado') OR s.inicio_real IS NOT NULL OR s.fim_real IS NOT NULL THEN RAISE EXCEPTION 'Viagem já iniciada ou situação inválida'; END IF;
  IF EXISTS(SELECT 1 FROM public.servicos WHERE motorista_id=mid AND status='em_andamento' AND id<>s.id) THEN RAISE EXCEPTION 'Finalize a viagem em andamento primeiro'; END IF;
  IF s.veiculo_id IS NULL THEN RAISE EXCEPTION 'Solicite a atribuição do veículo ao administrador'; END IF;
  PERFORM 1 FROM public.veiculos WHERE id=s.veiculo_id AND status<>'manutencao' FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'Veículo em manutenção ou indisponível'; END IF;
  IF EXISTS(SELECT 1 FROM public.servicos WHERE veiculo_id=s.veiculo_id AND status='em_andamento' AND id<>s.id) THEN RAISE EXCEPTION 'Veículo já está em viagem'; END IF;
  UPDATE public.servicos SET status='em_andamento',inicio_real=momento,km_inicial=_km WHERE id=s.id;
 ELSIF _acao='finalizar' THEN
  IF s.status<>'em_andamento' OR s.inicio_real IS NULL OR s.km_inicial IS NULL OR _km<s.km_inicial OR momento<s.inicio_real THEN RAISE EXCEPTION 'Confira a situação e quilometragem inicial'; END IF;
  UPDATE public.servicos SET status='concluido',fim_real=momento,km_final=_km WHERE id=s.id;
 ELSE RAISE EXCEPTION 'Ação inválida'; END IF;
END $$;
CREATE TABLE public.relatos_motorista (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(), servico_id uuid NOT NULL REFERENCES public.servicos(id) ON DELETE RESTRICT,
 motorista_id uuid NOT NULL REFERENCES public.motoristas(id) ON DELETE RESTRICT, criado_por uuid NOT NULL REFERENCES auth.users(id),
 categoria text NOT NULL CHECK(categoria IN ('Ocorrência','Combustível','Motorista','Alimentação','Hospedagem','Pedágio','Estacionamento','Outros')),
 descricao text NOT NULL CHECK(length(trim(descricao)) BETWEEN 1 AND 1500), valor numeric(12,2),
 criado_em timestamptz NOT NULL DEFAULT now(), situacao text NOT NULL DEFAULT 'pendente' CHECK(situacao IN ('pendente','aprovado','recusado')),
 analisado_por uuid REFERENCES auth.users(id), analisado_em timestamptz,
 CHECK((categoria='Ocorrência' AND valor IS NULL) OR (categoria<>'Ocorrência' AND valor IS NOT NULL AND valor>0))
);
CREATE INDEX relatos_motorista_conta_idx ON public.relatos_motorista(motorista_id, criado_por);
ALTER TABLE public.relatos_motorista ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.relatos_motorista FROM PUBLIC, anon, authenticated;
CREATE FUNCTION public.enviar_relato_motorista(_id uuid,_categoria text,_descricao text,_valor numeric) RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE mid uuid:=public.meu_motorista();
BEGIN
 IF mid IS NULL THEN RAISE EXCEPTION 'Conta não vinculada'; END IF;
 PERFORM 1 FROM public.motoristas WHERE id=mid FOR UPDATE;
 IF public.meu_motorista() IS DISTINCT FROM mid THEN RAISE EXCEPTION 'Vínculo alterado'; END IF;
 PERFORM 1 FROM public.servicos WHERE id=_id AND motorista_id=mid AND status IN ('em_andamento','concluido') FOR UPDATE;
 IF NOT FOUND THEN RAISE EXCEPTION 'Viagem não disponível para relatos'; END IF;
 IF _valor IS NOT NULL AND (_valor<=0 OR _valor>=10000000000 OR _valor<>round(_valor,2)) THEN RAISE EXCEPTION 'Valor inválido'; END IF;
 INSERT INTO public.relatos_motorista(servico_id,motorista_id,criado_por,categoria,descricao,valor) VALUES(_id,mid,auth.uid(),_categoria,trim(_descricao),_valor);
END $$;
CREATE FUNCTION public.listar_relatos_motorista() RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path='' AS $$
BEGIN
 IF public.has_role(auth.uid(),'admin') THEN
 RETURN coalesce((SELECT jsonb_agg(to_jsonb(r)||jsonb_build_object('motorista',m.nome,'destino',s.destino) ORDER BY r.criado_em DESC) FROM public.relatos_motorista r JOIN public.motoristas m ON m.id=r.motorista_id JOIN public.servicos s ON s.id=r.servico_id),'[]'::jsonb);
 END IF;
 RETURN coalesce((SELECT jsonb_agg(jsonb_build_object('id',r.id,'servico_id',r.servico_id,'categoria',r.categoria,'descricao',r.descricao,'valor',r.valor,'situacao',r.situacao,'criado_em',r.criado_em) ORDER BY r.criado_em DESC) FROM public.relatos_motorista r WHERE r.motorista_id=public.meu_motorista() AND r.criado_por=auth.uid()),'[]'::jsonb);
END $$;
CREATE FUNCTION public.analisar_relato_motorista(_id uuid,_aprovar boolean) RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE r public.relatos_motorista;
BEGIN
 IF NOT public.has_role(auth.uid(),'admin') THEN RAISE EXCEPTION 'Acesso negado'; END IF;
 SELECT * INTO r FROM public.relatos_motorista WHERE id=_id FOR UPDATE;
 IF NOT FOUND OR r.situacao<>'pendente' THEN RAISE EXCEPTION 'Relato já analisado ou inexistente'; END IF;
 IF _aprovar IS NULL THEN RAISE EXCEPTION 'Informe a decisão'; END IF;
 IF _aprovar AND r.categoria<>'Ocorrência' THEN
 INSERT INTO public.despesas_viagem(servico_id,categoria,descricao,valor,valor_pago,criado_por) VALUES(r.servico_id,r.categoria,r.descricao,r.valor,0,auth.uid());
 END IF;
 UPDATE public.relatos_motorista SET situacao=CASE WHEN _aprovar THEN 'aprovado' ELSE 'recusado' END,analisado_por=auth.uid(),analisado_em=now() WHERE id=r.id;
END $$;
REVOKE ALL ON FUNCTION public.contas_motoristas_admin() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.contas_motoristas_admin() TO authenticated;
REVOKE ALL ON FUNCTION public.vincular_motorista(uuid,uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.vincular_motorista(uuid,uuid) TO authenticated;
REVOKE ALL ON FUNCTION public.meu_motorista() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.meu_motorista() TO authenticated;
REVOKE ALL ON FUNCTION public.painel_motorista() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.painel_motorista() TO authenticated;
REVOKE ALL ON FUNCTION public.executar_viagem_motorista(uuid,text,numeric) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.executar_viagem_motorista(uuid,text,numeric) TO authenticated;
REVOKE ALL ON FUNCTION public.enviar_relato_motorista(uuid,text,text,numeric) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.enviar_relato_motorista(uuid,text,text,numeric) TO authenticated;
REVOKE ALL ON FUNCTION public.listar_relatos_motorista() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.listar_relatos_motorista() TO authenticated;
REVOKE ALL ON FUNCTION public.analisar_relato_motorista(uuid,boolean) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.analisar_relato_motorista(uuid,boolean) TO authenticated;
NOTIFY pgrst, 'reload schema';
COMMIT;
