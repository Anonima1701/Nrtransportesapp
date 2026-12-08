DROP FUNCTION public.autorizar_motorista_indisponivel(uuid, text);
CREATE FUNCTION public.autorizar_motorista_indisponivel(_orcamento uuid, _motivo text, _motorista uuid DEFAULT NULL)
 RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public'
AS $function$
DECLARE o orcamentos; r record; inicio timestamptz; mid uuid;
BEGIN
 IF auth.uid() IS NULL OR NOT has_role(auth.uid(),'admin') THEN RAISE EXCEPTION 'Somente o administrador pode autorizar a substituição'; END IF;
 IF length(trim(coalesce(_motivo,'')))<10 THEN RAISE EXCEPTION 'Descreva a verificação realizada (mínimo 10 caracteres)'; END IF;
 SELECT * INTO o FROM orcamentos WHERE id=_orcamento AND owner_id=auth.uid() FOR UPDATE;
 mid := coalesce(_motorista, o.motorista_id);
 IF NOT FOUND OR mid IS NULL THEN RAISE EXCEPTION 'Orçamento ou motorista não encontrado'; END IF;
 IF EXISTS(SELECT 1 FROM servicos WHERE orcamento_id=o.id) THEN RAISE EXCEPTION 'Serviço já agendado: faça a substituição pela Agenda'; END IF;
 PERFORM 1 FROM motoristas WHERE id=mid AND owner_id=auth.uid() FOR UPDATE;
 IF NOT FOUND THEN RAISE EXCEPTION 'Motorista não encontrado'; END IF;
 inicio := (o.data_prevista+o.horario_saida) AT TIME ZONE 'America/Fortaleza';
 IF inicio IS NULL OR o.data_retorno IS NULL OR o.data_retorno<=inicio THEN RAISE EXCEPTION 'Informe saída e retorno válidos'; END IF;
 SELECT * INTO r FROM situacao_motorista(mid,inicio,o.data_retorno,o.id,NULL);
 IF r.conflito THEN RAISE EXCEPTION 'Autorização não pode ignorar conflito de horário'; END IF;
 INSERT INTO motorista_autorizacoes(owner_id,orcamento_id,motorista_id,inicio,fim,motivo,autorizado_por) VALUES(auth.uid(),o.id,mid,inicio,o.data_retorno,trim(_motivo),auth.uid());
 IF o.motorista_id IS DISTINCT FROM mid THEN UPDATE orcamentos SET motorista_id=mid WHERE id=o.id; END IF;
END $function$;
REVOKE EXECUTE ON FUNCTION public.autorizar_motorista_indisponivel(uuid,text,uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.autorizar_motorista_indisponivel(uuid,text,uuid) TO authenticated;