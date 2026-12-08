ALTER TABLE public.veiculos ADD COLUMN cor text;
ALTER TABLE public.orcamentos ADD COLUMN veiculo_id uuid REFERENCES public.veiculos(id), ADD COLUMN distancia_ida_km numeric, ADD COLUMN dias_parados integer NOT NULL DEFAULT 0;
ALTER TABLE public.servicos ADD COLUMN distancia_ida_km numeric, ADD COLUMN dias_parados integer NOT NULL DEFAULT 0;
ALTER TABLE public.orcamentos ADD CONSTRAINT orcamento_precificacao_valida CHECK ((distancia_ida_km IS NULL OR distancia_ida_km >= 0) AND dias_parados >= 0);
ALTER TABLE public.servicos ADD CONSTRAINT servico_precificacao_valida CHECK ((distancia_ida_km IS NULL OR distancia_ida_km >= 0) AND dias_parados >= 0);
ALTER TABLE public.manutencoes ADD CONSTRAINT manutencao_veiculo_obrigatorio CHECK (veiculo_id IS NOT NULL) NOT VALID;
CREATE FUNCTION public.calcular_preco_viagem() RETURNS trigger LANGUAGE plpgsql SET search_path=public AS $$ BEGIN IF NEW.distancia_ida_km IS NOT NULL THEN NEW.valor := round(NEW.distancia_ida_km * 2 * 6 + NEW.dias_parados * 700,2); END IF; RETURN NEW; END $$;
CREATE TRIGGER a_orcamento_preco BEFORE INSERT OR UPDATE ON public.orcamentos FOR EACH ROW EXECUTE FUNCTION public.calcular_preco_viagem();
CREATE TRIGGER a_servico_preco BEFORE INSERT OR UPDATE ON public.servicos FOR EACH ROW EXECUTE FUNCTION public.calcular_preco_viagem();
CREATE OR REPLACE FUNCTION public.guard_atribuicao_motorista() RETURNS trigger LANGUAGE plpgsql SET search_path=public AS $$
DECLARE inicio timestamptz; viagem public.servicos;
BEGIN
 IF TG_WHEN='AFTER' THEN RETURN NEW; END IF;
 IF auth.uid() IS NULL THEN RETURN NEW; END IF;
 IF TG_TABLE_NAME='orcamentos' THEN
  inicio := (NEW.data_prevista+NEW.horario_saida) AT TIME ZONE 'America/Fortaleza';
  IF TG_OP='UPDATE' THEN
   IF NEW.motorista_id IS NOT DISTINCT FROM OLD.motorista_id AND NEW.data_prevista IS NOT DISTINCT FROM OLD.data_prevista AND NEW.horario_saida IS NOT DISTINCT FROM OLD.horario_saida AND NEW.data_retorno IS NOT DISTINCT FROM OLD.data_retorno THEN RETURN NEW; END IF;
   SELECT * INTO viagem FROM public.servicos WHERE orcamento_id=NEW.id AND owner_id=NEW.owner_id;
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
CREATE OR REPLACE FUNCTION public.agendar_se_quitado(_id uuid) RETURNS uuid LANGUAGE plpgsql SET search_path=public AS $$
DECLARE o orcamentos; r record; sid uuid;
BEGIN
 SELECT * INTO o FROM orcamentos WHERE id=_id AND owner_id=auth.uid() FOR UPDATE;
 IF NOT FOUND THEN RAISE EXCEPTION 'Orçamento não encontrado'; END IF;
 SELECT * INTO r FROM resumo_orcamento(_id);
 IF r.servico_id IS NOT NULL THEN RETURN r.servico_id; END IF;
 IF o.status<>'aceito' OR r.valor_recebido<r.valor_exigido OR o.data_prevista IS NULL THEN RETURN NULL; END IF;
 PERFORM validar_atribuicao_motorista(o.motorista_id,(o.data_prevista+o.horario_saida) AT TIME ZONE 'America/Fortaleza',o.data_retorno,o.id,NULL);
 INSERT INTO servicos(cliente_id,motorista_id,veiculo_id,origem,destino,data_ida,data_volta,passageiros,valor,distancia_ida_km,dias_parados,status,observacoes,orcamento_id,confirmado_por,confirmado_em)
 VALUES(o.cliente_id,o.motorista_id,o.veiculo_id,o.origem,o.destino,(o.data_prevista+o.horario_saida) AT TIME ZONE 'America/Fortaleza',o.data_retorno,o.passageiros,o.valor,o.distancia_ida_km,o.dias_parados,'agendado',o.observacoes,o.id,auth.uid(),now())
 ON CONFLICT(orcamento_id) WHERE orcamento_id IS NOT NULL DO NOTHING RETURNING id INTO sid;
 RETURN coalesce(sid,(SELECT id FROM servicos WHERE orcamento_id=o.id));
END $$;
CREATE FUNCTION public.sincronizar_viagem_orcamento() RETURNS trigger LANGUAGE plpgsql SET search_path=public AS $$
BEGIN
 IF pg_trigger_depth()>1 THEN RETURN NEW; END IF;
 IF TG_TABLE_NAME='servicos' THEN
  IF NEW.orcamento_id IS NULL THEN RETURN NEW; END IF;
  UPDATE orcamentos SET cliente_id=NEW.cliente_id,motorista_id=NEW.motorista_id,veiculo_id=NEW.veiculo_id,origem=NEW.origem,destino=NEW.destino,data_prevista=(NEW.data_ida AT TIME ZONE 'America/Fortaleza')::date,horario_saida=(NEW.data_ida AT TIME ZONE 'America/Fortaleza')::time,data_retorno=NEW.data_volta,passageiros=NEW.passageiros,valor=NEW.valor,distancia_ida_km=NEW.distancia_ida_km,dias_parados=NEW.dias_parados,observacoes=NEW.observacoes WHERE id=NEW.orcamento_id AND owner_id=NEW.owner_id;
 ELSE
  UPDATE servicos SET cliente_id=NEW.cliente_id,motorista_id=NEW.motorista_id,veiculo_id=NEW.veiculo_id,origem=NEW.origem,destino=NEW.destino,data_ida=(NEW.data_prevista+NEW.horario_saida) AT TIME ZONE 'America/Fortaleza',data_volta=NEW.data_retorno,passageiros=NEW.passageiros,valor=NEW.valor,distancia_ida_km=NEW.distancia_ida_km,dias_parados=NEW.dias_parados,observacoes=NEW.observacoes,status=CASE WHEN NEW.status='cancelado' AND status<>'concluido' THEN 'cancelado' ELSE status END WHERE orcamento_id=NEW.id AND owner_id=NEW.owner_id;
  IF NEW.status='aceito' THEN PERFORM public.agendar_se_quitado(NEW.id); END IF;
 END IF;
 RETURN NEW;
END $$;
CREATE TRIGGER viagem_dados_sincronizar AFTER INSERT OR UPDATE ON public.servicos FOR EACH ROW EXECUTE FUNCTION public.sincronizar_viagem_orcamento();
CREATE TRIGGER orcamento_dados_sincronizar AFTER INSERT OR UPDATE ON public.orcamentos FOR EACH ROW EXECUTE FUNCTION public.sincronizar_viagem_orcamento();
CREATE FUNCTION public.agendar_apos_recebimento() RETURNS trigger LANGUAGE plpgsql SET search_path=public AS $$ BEGIN IF NEW.status='pago' AND NEW.orcamento_id IS NOT NULL THEN PERFORM public.agendar_se_quitado(NEW.orcamento_id); END IF; RETURN NEW; END $$;
CREATE TRIGGER pagamento_agendamento AFTER INSERT OR UPDATE ON public.pagamentos FOR EACH ROW EXECUTE FUNCTION public.agendar_apos_recebimento();