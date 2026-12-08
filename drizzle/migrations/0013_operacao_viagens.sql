BEGIN;
ALTER TABLE public.servicos ADD COLUMN IF NOT EXISTS inicio_real timestamptz, ADD COLUMN IF NOT EXISTS fim_real timestamptz, ADD COLUMN IF NOT EXISTS km_inicial numeric(12,1), ADD COLUMN IF NOT EXISTS km_final numeric(12,1);
ALTER TABLE public.servicos ADD CONSTRAINT servicos_operacao_valida CHECK ((fim_real IS NULL OR (inicio_real IS NOT NULL AND fim_real >= inicio_real)) AND (km_inicial IS NULL OR km_inicial >= 0) AND (km_final IS NULL OR (km_inicial IS NOT NULL AND km_final >= km_inicial)));
CREATE TABLE public.despesas_viagem (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
 servico_id uuid NOT NULL REFERENCES public.servicos(id) ON DELETE RESTRICT,
 categoria text NOT NULL CHECK (categoria IN ('Combustível','Motorista','Alimentação','Hospedagem','Pedágio','Estacionamento','Outros')),
 descricao text NOT NULL DEFAULT '',
 valor numeric(12,2) NOT NULL CHECK (valor > 0 AND valor < 10000000000),
 valor_pago numeric(12,2) NOT NULL DEFAULT 0 CHECK (valor_pago >= 0 AND valor_pago <= valor),
 vencimento date,
 created_at timestamptz NOT NULL DEFAULT now(),
 criado_por uuid DEFAULT auth.uid()
);
CREATE INDEX despesas_viagem_servico_idx ON public.despesas_viagem(servico_id);
ALTER TABLE public.despesas_viagem ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.despesas_viagem FROM anon, authenticated;
GRANT SELECT, INSERT ON public.despesas_viagem TO authenticated;
CREATE POLICY despesas_admin_select ON public.despesas_viagem FOR SELECT TO authenticated USING (public.has_role(auth.uid(),'admin'));
CREATE POLICY despesas_admin_insert ON public.despesas_viagem FOR INSERT TO authenticated WITH CHECK (public.has_role(auth.uid(),'admin') AND criado_por = auth.uid());
CREATE FUNCTION public.pagar_despesa_viagem(_id uuid, _valor numeric) RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp AS $$
BEGIN
 IF auth.uid() IS NULL OR NOT public.has_role(auth.uid(),'admin') THEN RAISE EXCEPTION 'Acesso negado'; END IF;
 IF _valor IS NULL OR _valor <= 0 OR _valor >= 10000000000 OR _valor <> round(_valor,2) THEN RAISE EXCEPTION 'Valor inválido'; END IF;
 UPDATE public.despesas_viagem SET valor_pago = valor_pago + _valor WHERE id = _id AND valor_pago + _valor <= valor;
 IF NOT FOUND THEN RAISE EXCEPTION 'Despesa inexistente ou valor superior ao saldo atual'; END IF;
END;
$$;
REVOKE ALL ON FUNCTION public.pagar_despesa_viagem(uuid,numeric) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.pagar_despesa_viagem(uuid,numeric) TO authenticated;
NOTIFY pgrst, 'reload schema';
COMMIT;
