BEGIN;
-- Requer a migração 0014 já instalada.
CREATE TABLE public.estornos_financeiros (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
 origem text NOT NULL CHECK (origem IN ('recebimento','despesa')),
 lancamento_id uuid NOT NULL,
 valor numeric(12,2) NOT NULL CHECK (valor > 0),
 motivo text NOT NULL CHECK (length(btrim(motivo)) BETWEEN 3 AND 1000),
 registrado_por uuid NOT NULL,
 registrado_em timestamptz NOT NULL DEFAULT now(),
 UNIQUE (origem,lancamento_id)
);
ALTER TABLE public.estornos_financeiros ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.estornos_financeiros FROM PUBLIC, anon, authenticated;
GRANT SELECT ON public.estornos_financeiros TO authenticated;
CREATE POLICY estornos_admin ON public.estornos_financeiros FOR SELECT TO authenticated USING (public.has_role(auth.uid(),'admin'));
-- Um recebimento confirmado não pode ser apagado ou ter seus dados financeiros
-- alterados diretamente pelo aplicativo. O vínculo inicial ao serviço é permitido.
CREATE FUNCTION public.proteger_recebimento_confirmado() RETURNS trigger
LANGUAGE plpgsql SET search_path='' AS $$
BEGIN
 IF TG_OP='INSERT' THEN
   IF NEW.status='estornado' THEN RAISE EXCEPTION 'Estorno exige lançamento original'; END IF;
   RETURN NEW;
 END IF;
 IF TG_OP='DELETE' THEN
   IF OLD.status IN ('pago','estornado') THEN RAISE EXCEPTION 'Recebimentos confirmados não podem ser excluídos'; END IF;
   RETURN OLD;
 END IF;
 IF OLD.status='estornado' THEN
   IF (to_jsonb(NEW)-'servico_id') IS DISTINCT FROM (to_jsonb(OLD)-'servico_id') OR (OLD.servico_id IS NOT NULL AND NEW.servico_id IS DISTINCT FROM OLD.servico_id) THEN RAISE EXCEPTION 'Recebimento estornado é imutável'; END IF;
 ELSIF OLD.status='pago' THEN
   IF (NEW.id,NEW.owner_id,NEW.orcamento_id,NEW.valor,NEW.forma,NEW.data,NEW.confirmado_por,NEW.confirmado_em,NEW.created_at) IS DISTINCT FROM (OLD.id,OLD.owner_id,OLD.orcamento_id,OLD.valor,OLD.forma,OLD.data,OLD.confirmado_por,OLD.confirmado_em,OLD.created_at)
     OR (OLD.servico_id IS NOT NULL AND NEW.servico_id IS DISTINCT FROM OLD.servico_id) THEN
     RAISE EXCEPTION 'Dados financeiros confirmados não podem ser alterados';
   END IF;
   IF NEW.status IS DISTINCT FROM OLD.status AND NOT (NEW.status='estornado' AND EXISTS (SELECT 1 FROM public.estornos_financeiros e WHERE e.origem='recebimento' AND e.lancamento_id=OLD.id)) THEN
     RAISE EXCEPTION 'Use o estorno formal';
   END IF;
 ELSIF NEW.status='estornado' THEN RAISE EXCEPTION 'Somente recebimentos confirmados podem ser estornados';
 END IF;
 RETURN NEW;
END $$;
CREATE TRIGGER proteger_recebimento BEFORE INSERT OR UPDATE OR DELETE ON public.pagamentos FOR EACH ROW EXECUTE FUNCTION public.proteger_recebimento_confirmado();
ALTER TABLE public.historico_despesas ADD COLUMN estorno_de uuid REFERENCES public.historico_despesas(id);
CREATE UNIQUE INDEX historico_estorno_unico ON public.historico_despesas(estorno_de) WHERE estorno_de IS NOT NULL;
CREATE FUNCTION public.estornar_lancamento(_origem text,_id uuid,_motivo text) RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE h public.historico_despesas%ROWTYPE; p public.pagamentos%ROWTYPE; oid uuid; eid uuid; saldo_antes numeric;
BEGIN
 IF auth.uid() IS NULL OR NOT public.has_role(auth.uid(),'admin') THEN RAISE EXCEPTION 'Acesso negado' USING ERRCODE='42501'; END IF;
 IF _motivo IS NULL OR length(btrim(_motivo)) NOT BETWEEN 3 AND 1000 THEN RAISE EXCEPTION 'Informe o motivo (3 a 1000 caracteres)'; END IF;
 IF _origem='recebimento' THEN
   SELECT coalesce(x.orcamento_id,s.orcamento_id) INTO oid FROM public.pagamentos x LEFT JOIN public.servicos s ON s.id=x.servico_id WHERE x.id=_id;
   IF oid IS NOT NULL THEN PERFORM 1 FROM public.orcamentos WHERE id=oid FOR UPDATE; END IF;
   SELECT * INTO p FROM public.pagamentos WHERE id=_id FOR UPDATE;
   IF NOT FOUND OR p.status<>'pago' OR p.valor<=0 THEN RAISE EXCEPTION 'Recebimento não disponível para estorno'; END IF;
   INSERT INTO public.estornos_financeiros(origem,lancamento_id,valor,motivo,registrado_por) VALUES(_origem,_id,p.valor,btrim(_motivo),auth.uid());
   UPDATE public.pagamentos SET status='estornado' WHERE id=_id;
 ELSIF _origem='despesa' THEN
   SELECT * INTO h FROM public.historico_despesas WHERE id=_id;
   IF NOT FOUND OR h.tipo<>'pagamento' OR h.valor<=0 THEN RAISE EXCEPTION 'Somente pagamentos individuais podem ser estornados'; END IF;
   IF h.origem='manutencao' THEN
     SELECT valor_pago INTO saldo_antes FROM public.manutencoes WHERE id=h.origem_id FOR UPDATE;
   ELSE
     SELECT valor_pago INTO saldo_antes FROM public.despesas_viagem WHERE id=h.origem_id FOR UPDATE;
   END IF;
   IF NOT FOUND OR saldo_antes IS NULL OR saldo_antes<h.valor THEN RAISE EXCEPTION 'Saldo pago insuficiente para estorno'; END IF;
   INSERT INTO public.estornos_financeiros(origem,lancamento_id,valor,motivo,registrado_por) VALUES(_origem,_id,h.valor,btrim(_motivo),auth.uid()) RETURNING id INTO eid;
   -- O trigger 0014 registra a redução como ajuste. Vinculamos esse registro
   -- na mesma transação, sem lançar uma segunda saída negativa.
   PERFORM set_config('nr.forma_pagamento','',true);
   IF h.origem='manutencao' THEN
     UPDATE public.manutencoes SET valor_pago=valor_pago-h.valor WHERE id=h.origem_id AND valor_pago-h.valor>=valor_entrada;
     IF NOT FOUND THEN RAISE EXCEPTION 'Estorno reduziria o total pago abaixo da entrada registrada; concilie a entrada primeiro'; END IF;
   ELSE
     UPDATE public.despesas_viagem SET valor_pago=valor_pago-h.valor WHERE id=h.origem_id;
   END IF;
   UPDATE public.historico_despesas SET estorno_de=h.id WHERE id=(SELECT a.id FROM public.historico_despesas a WHERE a.origem=h.origem AND a.origem_id=h.origem_id AND a.valor=-h.valor AND a.tipo='ajuste' AND a.estorno_de IS NULL AND a.registrado_em=now() AND a.registrado_por=auth.uid() ORDER BY a.id LIMIT 1);
   IF NOT FOUND THEN RAISE EXCEPTION 'Registro de ajuste não encontrado'; END IF;
 ELSE RAISE EXCEPTION 'Origem inválida'; END IF;
END $$;
REVOKE ALL ON FUNCTION public.estornar_lancamento(text,uuid,text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.estornar_lancamento(text,uuid,text) TO authenticated;
-- Bucket privado: somente administradores podem enviar e ler comprovantes.
INSERT INTO storage.buckets(id,name,public,file_size_limit,allowed_mime_types)
VALUES('nr-comprovantes','nr-comprovantes',false,10485760,ARRAY['application/pdf','image/jpeg','image/png','image/webp'])
ON CONFLICT (id) DO UPDATE SET public=false,file_size_limit=10485760,allowed_mime_types=EXCLUDED.allowed_mime_types;
CREATE POLICY nr_comprovantes_select ON storage.objects FOR SELECT TO authenticated USING (bucket_id='nr-comprovantes' AND public.has_role(auth.uid(),'admin'));
CREATE POLICY nr_comprovantes_insert ON storage.objects FOR INSERT TO authenticated WITH CHECK (
 bucket_id='nr-comprovantes' AND public.has_role(auth.uid(),'admin') AND array_length(storage.foldername(name),1)=2 AND
 ((split_part(name,'/',1)='recebimento' AND EXISTS(SELECT 1 FROM public.pagamentos p WHERE p.id::text=split_part(name,'/',2) AND p.status IN ('pago','estornado')))
 OR (split_part(name,'/',1)='despesa' AND EXISTS(SELECT 1 FROM public.historico_despesas h WHERE h.id::text=split_part(name,'/',2) AND h.valor>0)))
);
-- Restrições adicionais para o bucket, mesmo se houver políticas amplas antigas.
CREATE POLICY nr_comprovantes_restringir_select ON storage.objects AS RESTRICTIVE FOR SELECT TO public USING (bucket_id<>'nr-comprovantes' OR (auth.uid() IS NOT NULL AND public.has_role(auth.uid(),'admin')));
CREATE POLICY nr_comprovantes_restringir_insert ON storage.objects AS RESTRICTIVE FOR INSERT TO public WITH CHECK (bucket_id<>'nr-comprovantes' OR (auth.uid() IS NOT NULL AND bucket_id='nr-comprovantes' AND public.has_role(auth.uid(),'admin') AND array_length(storage.foldername(name),1)=2 AND
 ((split_part(name,'/',1)='recebimento' AND EXISTS(SELECT 1 FROM public.pagamentos p WHERE p.id::text=split_part(name,'/',2) AND p.status IN ('pago','estornado')))
 OR (split_part(name,'/',1)='despesa' AND EXISTS(SELECT 1 FROM public.historico_despesas h WHERE h.id::text=split_part(name,'/',2) AND h.valor>0)))));
CREATE POLICY nr_comprovantes_sem_update ON storage.objects AS RESTRICTIVE FOR UPDATE TO public USING (bucket_id<>'nr-comprovantes') WITH CHECK (bucket_id<>'nr-comprovantes');
CREATE POLICY nr_comprovantes_sem_delete ON storage.objects AS RESTRICTIVE FOR DELETE TO public USING (bucket_id<>'nr-comprovantes');
NOTIFY pgrst, 'reload schema';
COMMIT;
