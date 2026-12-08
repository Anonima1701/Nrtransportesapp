BEGIN;
CREATE TABLE public.historico_despesas (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
 origem text NOT NULL CHECK (origem IN ('manutencao','viagem')),
 origem_id uuid NOT NULL,
 descricao text NOT NULL,
 valor numeric(12,2) NOT NULL CHECK (valor <> 0),
 tipo text NOT NULL CHECK (tipo IN ('saldo_anterior','pagamento','ajuste')),
 forma text CHECK (forma IN ('pix','dinheiro','cartao','boleto','transferencia','outro')),
 registrado_por uuid,
 registrado_em timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE public.historico_despesas ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.historico_despesas FROM PUBLIC, anon, authenticated;
GRANT SELECT ON public.historico_despesas TO authenticated;
CREATE POLICY historico_despesas_admin ON public.historico_despesas FOR SELECT TO authenticated USING (public.has_role(auth.uid(),'admin'));
CREATE INDEX historico_despesas_origem_idx ON public.historico_despesas(origem,origem_id);
-- Lock both sources before snapshot so no payment is missed during installation.
LOCK TABLE public.manutencoes, public.despesas_viagem IN SHARE ROW EXCLUSIVE MODE;
INSERT INTO public.historico_despesas(origem,origem_id,descricao,valor,tipo)
SELECT 'manutencao',id,coalesce(descricao,'Manutenção'),valor_pago,'saldo_anterior' FROM public.manutencoes WHERE valor_pago>0;
INSERT INTO public.historico_despesas(origem,origem_id,descricao,valor,tipo)
SELECT 'viagem',id,categoria||' · '||descricao,valor_pago,'saldo_anterior' FROM public.despesas_viagem WHERE valor_pago>0;
CREATE FUNCTION public.auditar_despesa_financeira() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE anterior numeric := 0; atual numeric := 0; fonte text; rotulo text; metodo text; natureza text;
BEGIN
 IF TG_OP='DELETE' THEN
   IF coalesce(OLD.valor_pago,0)<>0 THEN RAISE EXCEPTION 'Não exclua despesas com pagamentos registrados'; END IF;
   RETURN OLD;
 END IF;
 IF TG_OP='UPDATE' THEN
   anterior:=coalesce(OLD.valor_pago,0);
   IF OLD.valor_pago IS NOT NULL AND NEW.valor_pago IS NULL THEN RAISE EXCEPTION 'Não é permitido apagar o total pago'; END IF;
 END IF;
 atual:=coalesce(NEW.valor_pago,0);
 IF atual=anterior THEN RETURN NEW; END IF;
 IF TG_TABLE_NAME='manutencoes' THEN fonte:='manutencao'; rotulo:=coalesce(NEW.descricao,'Manutenção');
 ELSE fonte:='viagem'; rotulo:=NEW.categoria||' · '||NEW.descricao; END IF;
 metodo:=nullif(current_setting('nr.forma_pagamento',true),'');
 IF metodo NOT IN ('pix','dinheiro','cartao','boleto','transferencia','outro') THEN metodo:=NULL; END IF;
 natureza:=CASE WHEN metodo IS NOT NULL AND atual>anterior THEN 'pagamento' ELSE 'ajuste' END;
 INSERT INTO public.historico_despesas(origem,origem_id,descricao,valor,tipo,forma,registrado_por)
 VALUES(fonte,NEW.id,rotulo,atual-anterior,natureza,metodo,auth.uid());
 RETURN NEW;
END $$;
REVOKE ALL ON FUNCTION public.auditar_despesa_financeira() FROM PUBLIC, anon, authenticated;
CREATE TRIGGER historico_manutencao AFTER INSERT OR UPDATE OF valor_pago OR DELETE ON public.manutencoes FOR EACH ROW EXECUTE FUNCTION public.auditar_despesa_financeira();
CREATE TRIGGER historico_viagem AFTER INSERT OR UPDATE OF valor_pago OR DELETE ON public.despesas_viagem FOR EACH ROW EXECUTE FUNCTION public.auditar_despesa_financeira();
CREATE FUNCTION public.pagar_com_historico(_origem text,_id uuid,_valor numeric,_forma text) RETURNS void
LANGUAGE plpgsql SECURITY INVOKER SET search_path='' AS $$
BEGIN
 IF auth.uid() IS NULL OR NOT public.has_role(auth.uid(),'admin') THEN RAISE EXCEPTION 'Acesso negado'; END IF;
 IF _valor IS NULL OR _valor::text IN ('NaN','Infinity','-Infinity') OR _valor<=0 OR _valor<>round(_valor,2) THEN RAISE EXCEPTION 'Valor inválido'; END IF;
 IF _forma IS NULL OR _forma NOT IN ('pix','dinheiro','cartao','boleto','transferencia','outro') THEN RAISE EXCEPTION 'Forma inválida'; END IF;
 PERFORM set_config('nr.forma_pagamento',_forma,true);
 IF _origem='manutencao' THEN PERFORM public.registrar_pagamento_manutencao(_id,_valor);
 ELSIF _origem='viagem' THEN PERFORM public.pagar_despesa_viagem(_id,_valor);
 ELSE RAISE EXCEPTION 'Origem inválida'; END IF;
 PERFORM set_config('nr.forma_pagamento','',true);
END $$;
REVOKE ALL ON FUNCTION public.pagar_com_historico(text,uuid,numeric,text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.pagar_com_historico(text,uuid,numeric,text) TO authenticated;
NOTIFY pgrst, 'reload schema';
COMMIT;
