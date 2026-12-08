CREATE OR REPLACE FUNCTION public.agendar_se_quitado(_id uuid)
 RETURNS uuid LANGUAGE plpgsql SET search_path TO 'public'
AS $function$
DECLARE o orcamentos; sid uuid;
BEGIN
 SELECT * INTO o FROM orcamentos WHERE id=_id AND owner_id=auth.uid() FOR UPDATE;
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

CREATE OR REPLACE FUNCTION public.marcar_aceite_orcamento()
 RETURNS trigger LANGUAGE plpgsql SET search_path TO 'public'
AS $function$ BEGIN
 IF NEW.status='aceito' THEN NEW.aceito_em := coalesce(NEW.aceito_em, now()); NEW.aceito_por := coalesce(NEW.aceito_por, auth.uid()); END IF;
 RETURN NEW; END $function$;

CREATE TRIGGER b_orcamento_aceite BEFORE INSERT OR UPDATE OF status ON public.orcamentos FOR EACH ROW EXECUTE FUNCTION public.marcar_aceite_orcamento();