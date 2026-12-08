CREATE OR REPLACE FUNCTION public.guard_atribuicao_motorista()
RETURNS trigger LANGUAGE plpgsql SET search_path TO 'public' AS $$
DECLARE inicio timestamptz; viagem public.servicos;
BEGIN
 IF TG_WHEN='AFTER' THEN
  IF NEW.orcamento_id IS NOT NULL AND (TG_OP='INSERT' OR NEW.motorista_id IS DISTINCT FROM OLD.motorista_id) THEN
   UPDATE public.orcamentos SET motorista_id=NEW.motorista_id WHERE id=NEW.orcamento_id AND owner_id=NEW.owner_id AND motorista_id IS DISTINCT FROM NEW.motorista_id;
   IF NOT EXISTS(SELECT 1 FROM public.orcamentos WHERE id=NEW.orcamento_id AND owner_id=NEW.owner_id AND motorista_id IS NOT DISTINCT FROM NEW.motorista_id) THEN RAISE EXCEPTION 'Não foi possível sincronizar o motorista com o orçamento'; END IF;
  END IF;
  RETURN NEW;
 END IF;
 IF auth.uid() IS NULL THEN RETURN NEW; END IF;
 IF TG_TABLE_NAME='orcamentos' THEN
  inicio := (NEW.data_prevista+NEW.horario_saida) AT TIME ZONE 'America/Fortaleza';
  IF TG_OP='UPDATE' THEN
   IF NEW.motorista_id IS NOT DISTINCT FROM OLD.motorista_id AND NEW.data_prevista IS NOT DISTINCT FROM OLD.data_prevista AND NEW.horario_saida IS NOT DISTINCT FROM OLD.horario_saida AND NEW.data_retorno IS NOT DISTINCT FROM OLD.data_retorno THEN RETURN NEW; END IF;
   SELECT * INTO viagem FROM public.servicos WHERE orcamento_id=NEW.id AND owner_id=NEW.owner_id;
   IF FOUND THEN
    IF pg_trigger_depth()>1 AND NEW.motorista_id IS NOT DISTINCT FROM viagem.motorista_id AND NEW.data_prevista IS NOT DISTINCT FROM OLD.data_prevista AND NEW.horario_saida IS NOT DISTINCT FROM OLD.horario_saida AND NEW.data_retorno IS NOT DISTINCT FROM OLD.data_retorno THEN RETURN NEW; END IF;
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
CREATE TRIGGER servico_motorista_sincronizar AFTER INSERT OR UPDATE OF motorista_id ON public.servicos FOR EACH ROW EXECUTE FUNCTION public.guard_atribuicao_motorista();
CREATE OR REPLACE FUNCTION public.situacao_motorista(_motorista uuid, _inicio timestamptz, _fim timestamptz, _orcamento uuid DEFAULT NULL, _servico uuid DEFAULT NULL)
RETURNS TABLE(disponivel boolean, conflito boolean, autorizado boolean) LANGUAGE plpgsql SET search_path TO 'public' AS $$
BEGIN
 IF NOT EXISTS(SELECT 1 FROM motoristas WHERE id=_motorista AND owner_id=auth.uid()) THEN RAISE EXCEPTION 'Motorista não encontrado'; END IF;
 RETURN QUERY SELECT m.ativo AND m.disponivel,
 EXISTS(SELECT 1 FROM servicos s WHERE s.motorista_id=m.id AND s.status NOT IN ('concluido','cancelado') AND s.id IS DISTINCT FROM _servico AND (_orcamento IS NULL OR s.orcamento_id IS DISTINCT FROM _orcamento) AND _inicio < coalesce(s.data_volta,'infinity'::timestamptz) AND coalesce(_fim,'infinity'::timestamptz) > s.data_ida),
 EXISTS(SELECT 1 FROM motorista_autorizacoes a WHERE a.owner_id=auth.uid() AND a.orcamento_id=_orcamento AND a.motorista_id=m.id AND a.inicio=_inicio AND a.fim=_fim)
 FROM motoristas m WHERE m.id=_motorista AND m.owner_id=auth.uid();
END $$;