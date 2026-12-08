ALTER TABLE public.motoristas ADD COLUMN disponivel boolean NOT NULL DEFAULT true;
ALTER TABLE public.orcamentos ADD COLUMN motorista_id uuid REFERENCES public.motoristas(id), ADD COLUMN data_retorno timestamptz;
ALTER TABLE public.orcamentos ADD CONSTRAINT orcamento_retorno_valido CHECK (data_retorno IS NULL OR data_prevista IS NULL OR data_retorno > ((data_prevista + horario_saida) AT TIME ZONE 'America/Fortaleza')) NOT VALID;
CREATE INDEX servicos_motorista_periodo_idx ON public.servicos(motorista_id, data_ida, data_volta);
CREATE TABLE public.motorista_autorizacoes (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(), owner_id uuid NOT NULL DEFAULT auth.uid(), orcamento_id uuid NOT NULL REFERENCES public.orcamentos(id), motorista_id uuid NOT NULL REFERENCES public.motoristas(id), inicio timestamptz NOT NULL, fim timestamptz NOT NULL, motivo text NOT NULL, autorizado_por uuid NOT NULL, autorizado_em timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT ON public.motorista_autorizacoes TO authenticated;
GRANT ALL ON public.motorista_autorizacoes TO service_role;
ALTER TABLE public.motorista_autorizacoes ENABLE ROW LEVEL SECURITY;
CREATE POLICY owner_read ON public.motorista_autorizacoes FOR SELECT TO authenticated USING(owner_id=auth.uid());
CREATE OR REPLACE FUNCTION public.situacao_motorista(_motorista uuid, _inicio timestamptz, _fim timestamptz, _orcamento uuid DEFAULT NULL, _servico uuid DEFAULT NULL)
RETURNS TABLE(disponivel boolean, conflito boolean, autorizado boolean)
LANGUAGE plpgsql SET search_path=public AS $$
BEGIN
 IF NOT EXISTS(SELECT 1 FROM motoristas WHERE id=_motorista AND owner_id=auth.uid()) THEN RAISE EXCEPTION 'Motorista não encontrado'; END IF;
 RETURN QUERY SELECT m.ativo AND m.disponivel,
 EXISTS(SELECT 1 FROM servicos s WHERE s.motorista_id=m.id AND s.status NOT IN ('concluido','cancelado') AND s.id IS DISTINCT FROM _servico AND s.orcamento_id IS DISTINCT FROM _orcamento AND _inicio < coalesce(s.data_volta,'infinity'::timestamptz) AND coalesce(_fim,'infinity'::timestamptz) > s.data_ida),
 EXISTS(SELECT 1 FROM motorista_autorizacoes a WHERE a.owner_id=auth.uid() AND a.orcamento_id=_orcamento AND a.motorista_id=m.id AND a.inicio=_inicio AND a.fim=_fim)
 FROM motoristas m WHERE m.id=_motorista AND m.owner_id=auth.uid();
END $$;
GRANT EXECUTE ON FUNCTION public.situacao_motorista(uuid,timestamptz,timestamptz,uuid,uuid) TO authenticated;
CREATE OR REPLACE FUNCTION public.validar_atribuicao_motorista(_motorista uuid, _inicio timestamptz, _fim timestamptz, _orcamento uuid DEFAULT NULL, _servico uuid DEFAULT NULL)
RETURNS void LANGUAGE plpgsql SET search_path=public AS $$
DECLARE r record;
BEGIN
 IF _motorista IS NULL THEN RETURN; END IF;
 IF NOT public.has_role(auth.uid(),'admin') THEN RAISE EXCEPTION 'Somente o administrador pode atribuir motoristas'; END IF;
 PERFORM 1 FROM motoristas WHERE id=_motorista AND owner_id=auth.uid() FOR UPDATE;
 IF NOT FOUND THEN RAISE EXCEPTION 'Motorista não encontrado'; END IF;
 IF _inicio IS NULL OR _fim IS NULL OR _fim<=_inicio THEN RAISE EXCEPTION 'Informe saída e retorno válidos para atribuir o motorista'; END IF;
 SELECT * INTO r FROM situacao_motorista(_motorista,_inicio,_fim,_orcamento,_servico);
 IF r.conflito THEN RAISE EXCEPTION 'Motorista com conflito de horário em outro serviço'; END IF;
 IF NOT r.disponivel AND NOT r.autorizado THEN RAISE EXCEPTION 'Motorista indisponível. Selecione outro motorista ou solicite autorização explícita do administrador'; END IF;
END $$;
REVOKE ALL ON FUNCTION public.validar_atribuicao_motorista(uuid,timestamptz,timestamptz,uuid,uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.validar_atribuicao_motorista(uuid,timestamptz,timestamptz,uuid,uuid) TO authenticated;
CREATE OR REPLACE FUNCTION public.guard_motorista_disponibilidade()
RETURNS trigger LANGUAGE plpgsql SET search_path=public AS $$
BEGIN
 IF auth.uid() IS NULL THEN RETURN NEW; END IF;
 IF TG_OP='INSERT' OR NEW.disponivel IS DISTINCT FROM OLD.disponivel OR NEW.ativo IS DISTINCT FROM OLD.ativo THEN
  IF NOT public.has_role(auth.uid(),'admin') THEN RAISE EXCEPTION 'Somente o administrador pode alterar a disponibilidade do motorista'; END IF;
 END IF;
 RETURN NEW;
END $$;
CREATE TRIGGER motorista_disponibilidade_guard BEFORE INSERT OR UPDATE ON public.motoristas FOR EACH ROW EXECUTE FUNCTION public.guard_motorista_disponibilidade();
CREATE OR REPLACE FUNCTION public.guard_atribuicao_motorista()
RETURNS trigger LANGUAGE plpgsql SET search_path=public AS $$
DECLARE inicio timestamptz;
BEGIN
 IF auth.uid() IS NULL THEN RETURN NEW; END IF;
 IF TG_TABLE_NAME='orcamentos' THEN
  inicio := (NEW.data_prevista+NEW.horario_saida) AT TIME ZONE 'America/Fortaleza';
  IF TG_OP='UPDATE' THEN
   IF NEW.motorista_id IS NOT DISTINCT FROM OLD.motorista_id AND NEW.data_prevista IS NOT DISTINCT FROM OLD.data_prevista AND NEW.horario_saida IS NOT DISTINCT FROM OLD.horario_saida AND NEW.data_retorno IS NOT DISTINCT FROM OLD.data_retorno THEN RETURN NEW; END IF;
   IF EXISTS(SELECT 1 FROM servicos WHERE orcamento_id=NEW.id) THEN RAISE EXCEPTION 'Viagem já agendada: altere o motorista e o período na Agenda de serviços'; END IF;
  END IF;
  IF NEW.motorista_id IS NULL THEN
   IF TG_OP='UPDATE' AND OLD.motorista_id IS NOT NULL AND NOT public.has_role(auth.uid(),'admin') THEN RAISE EXCEPTION 'Somente o administrador pode remover a atribuição'; END IF;
  ELSE PERFORM validar_atribuicao_motorista(NEW.motorista_id,inicio,NEW.data_retorno,NEW.id,NULL); END IF;
 ELSE
  IF TG_OP='UPDATE' THEN
   IF NEW.motorista_id IS NOT DISTINCT FROM OLD.motorista_id AND NEW.data_ida IS NOT DISTINCT FROM OLD.data_ida AND NEW.data_volta IS NOT DISTINCT FROM OLD.data_volta AND NEW.status IS NOT DISTINCT FROM OLD.status THEN RETURN NEW; END IF;
  END IF;
  IF NEW.motorista_id IS NULL THEN
   IF TG_OP='UPDATE' AND OLD.motorista_id IS NOT NULL AND NOT public.has_role(auth.uid(),'admin') THEN RAISE EXCEPTION 'Somente o administrador pode remover a atribuição'; END IF;
  ELSIF NEW.status NOT IN ('concluido','cancelado') THEN PERFORM validar_atribuicao_motorista(NEW.motorista_id,NEW.data_ida,NEW.data_volta,NEW.orcamento_id,NEW.id); END IF;
 END IF;
 RETURN NEW;
END $$;
CREATE TRIGGER orcamento_motorista_guard BEFORE INSERT OR UPDATE ON public.orcamentos FOR EACH ROW EXECUTE FUNCTION public.guard_atribuicao_motorista();
CREATE TRIGGER servico_motorista_guard BEFORE INSERT OR UPDATE ON public.servicos FOR EACH ROW EXECUTE FUNCTION public.guard_atribuicao_motorista();
CREATE OR REPLACE FUNCTION public.autorizar_motorista_indisponivel(_orcamento uuid, _motivo text)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE o orcamentos; r record; inicio timestamptz;
BEGIN
 IF auth.uid() IS NULL OR NOT has_role(auth.uid(),'admin') THEN RAISE EXCEPTION 'Somente o administrador pode autorizar a substituição'; END IF;
 IF length(trim(coalesce(_motivo,'')))<10 THEN RAISE EXCEPTION 'Descreva a verificação realizada (mínimo 10 caracteres)'; END IF;
 SELECT * INTO o FROM orcamentos WHERE id=_orcamento AND owner_id=auth.uid() FOR UPDATE;
 IF NOT FOUND OR o.motorista_id IS NULL THEN RAISE EXCEPTION 'Orçamento ou motorista não encontrado'; END IF;
 IF EXISTS(SELECT 1 FROM servicos WHERE orcamento_id=o.id) THEN RAISE EXCEPTION 'Serviço já agendado: faça a substituição pela Agenda'; END IF;
 PERFORM 1 FROM motoristas WHERE id=o.motorista_id AND owner_id=auth.uid() FOR UPDATE;
 IF NOT FOUND THEN RAISE EXCEPTION 'Motorista não encontrado'; END IF;
 inicio := (o.data_prevista+o.horario_saida) AT TIME ZONE 'America/Fortaleza';
 IF inicio IS NULL OR o.data_retorno IS NULL OR o.data_retorno<=inicio THEN RAISE EXCEPTION 'Informe saída e retorno válidos'; END IF;
 SELECT * INTO r FROM situacao_motorista(o.motorista_id,inicio,o.data_retorno,o.id,NULL);
 IF r.conflito THEN RAISE EXCEPTION 'Autorização não pode ignorar conflito de horário'; END IF;
 INSERT INTO motorista_autorizacoes(owner_id,orcamento_id,motorista_id,inicio,fim,motivo,autorizado_por) VALUES(auth.uid(),o.id,o.motorista_id,inicio,o.data_retorno,trim(_motivo),auth.uid());
END $$;
REVOKE ALL ON FUNCTION public.autorizar_motorista_indisponivel(uuid,text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.autorizar_motorista_indisponivel(uuid,text) TO authenticated;
CREATE OR REPLACE FUNCTION public.agendar_se_quitado(_id uuid)
RETURNS uuid LANGUAGE plpgsql SET search_path=public AS $$
DECLARE o orcamentos; r record; sid uuid;
BEGIN
 SELECT * INTO o FROM orcamentos WHERE id=_id AND owner_id=auth.uid() FOR UPDATE;
 IF NOT FOUND THEN RAISE EXCEPTION 'Orçamento não encontrado'; END IF;
 SELECT * INTO r FROM resumo_orcamento(_id);
 IF r.servico_id IS NOT NULL THEN RETURN r.servico_id; END IF;
 IF o.status<>'aceito' OR r.valor_recebido<r.valor_exigido OR o.data_prevista IS NULL THEN RETURN NULL; END IF;
 PERFORM validar_atribuicao_motorista(o.motorista_id,(o.data_prevista+o.horario_saida) AT TIME ZONE 'America/Fortaleza',o.data_retorno,o.id,NULL);
 INSERT INTO servicos(cliente_id,motorista_id,origem,destino,data_ida,data_volta,passageiros,valor,status,observacoes,orcamento_id,confirmado_por,confirmado_em)
 VALUES(o.cliente_id,o.motorista_id,o.origem,o.destino,(o.data_prevista+o.horario_saida) AT TIME ZONE 'America/Fortaleza',o.data_retorno,o.passageiros,o.valor,'agendado',o.observacoes,o.id,auth.uid(),now())
 ON CONFLICT(orcamento_id) WHERE orcamento_id IS NOT NULL DO NOTHING RETURNING id INTO sid;
 RETURN coalesce(sid,(SELECT id FROM servicos WHERE orcamento_id=o.id));
END $$;