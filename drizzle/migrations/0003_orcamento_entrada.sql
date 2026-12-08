ALTER TABLE public.orcamentos
  ADD COLUMN forma_cobranca text NOT NULL DEFAULT 'entrada_50' CHECK (forma_cobranca IN ('entrada_50','integral')),
  ADD COLUMN origem text NOT NULL DEFAULT 'São Luís',
  ADD COLUMN horario_saida time NOT NULL DEFAULT '08:00',
  ADD COLUMN aceito_em timestamptz,
  ADD COLUMN aceito_por uuid;
ALTER TABLE public.pagamentos
  ADD COLUMN orcamento_id uuid REFERENCES public.orcamentos(id),
  ADD COLUMN confirmado_por uuid,
  ADD COLUMN confirmado_em timestamptz;
ALTER TABLE public.servicos
  ADD COLUMN orcamento_id uuid REFERENCES public.orcamentos(id),
  ADD COLUMN confirmado_por uuid,
  ADD COLUMN confirmado_em timestamptz;
CREATE UNIQUE INDEX servicos_orcamento_unico ON public.servicos(orcamento_id) WHERE orcamento_id IS NOT NULL;
CREATE INDEX pagamentos_orcamento_idx ON public.pagamentos(orcamento_id);

CREATE OR REPLACE FUNCTION public.resumo_orcamento(_id uuid)
RETURNS TABLE(valor_total numeric, valor_exigido numeric, valor_recebido numeric, saldo numeric, status_pagamento text, servico_id uuid)
LANGUAGE sql STABLE SECURITY INVOKER SET search_path = public AS $$
  SELECT o.valor,
    CASE WHEN o.forma_cobranca='integral' THEN o.valor ELSE round(o.valor/2,2) END,
    coalesce(r.v,0), greatest(o.valor-coalesce(r.v,0),0),
    CASE WHEN coalesce(r.v,0)<=0 THEN 'pendente' WHEN coalesce(r.v,0)>=o.valor THEN 'pago' ELSE 'parcial' END,
    (SELECT s.id FROM servicos s WHERE s.orcamento_id=o.id)
  FROM orcamentos o
  LEFT JOIN LATERAL (SELECT sum(p.valor) v FROM pagamentos p WHERE p.orcamento_id=o.id AND p.status='pago') r ON true
  WHERE o.id=_id AND o.owner_id=auth.uid();
$$;

CREATE OR REPLACE FUNCTION public.agendar_se_quitado(_id uuid)
RETURNS uuid LANGUAGE plpgsql SECURITY INVOKER SET search_path = public AS $$
DECLARE o orcamentos; r record; sid uuid;
BEGIN
  SELECT * INTO o FROM orcamentos WHERE id=_id AND owner_id=auth.uid() FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'Orçamento não encontrado'; END IF;
  SELECT * INTO r FROM resumo_orcamento(_id);
  IF r.servico_id IS NOT NULL THEN RETURN r.servico_id; END IF;
  IF o.status <> 'aceito' OR r.valor_recebido < r.valor_exigido OR o.data_prevista IS NULL THEN RETURN NULL; END IF;
  INSERT INTO servicos(cliente_id, origem, destino, data_ida, passageiros, valor, status, observacoes, orcamento_id, confirmado_por, confirmado_em)
  VALUES (o.cliente_id, o.origem, o.destino, (o.data_prevista + o.horario_saida) AT TIME ZONE 'America/Fortaleza', o.passageiros, o.valor, 'agendado', o.observacoes, o.id, auth.uid(), now())
  ON CONFLICT (orcamento_id) WHERE orcamento_id IS NOT NULL DO NOTHING
  RETURNING id INTO sid;
  RETURN coalesce(sid, (SELECT id FROM servicos WHERE orcamento_id=o.id));
END $$;

CREATE OR REPLACE FUNCTION public.aceitar_orcamento(_id uuid, _forma text)
RETURNS uuid LANGUAGE plpgsql SECURITY INVOKER SET search_path = public AS $$
BEGIN
  IF _forma NOT IN ('entrada_50','integral') THEN RAISE EXCEPTION 'Forma inválida'; END IF;
  UPDATE orcamentos SET status='aceito', forma_cobranca=_forma, aceito_em=coalesce(aceito_em,now()), aceito_por=coalesce(aceito_por,auth.uid())
  WHERE id=_id AND owner_id=auth.uid();
  IF NOT FOUND THEN RAISE EXCEPTION 'Orçamento não encontrado'; END IF;
  RETURN agendar_se_quitado(_id);
END $$;

CREATE OR REPLACE FUNCTION public.registrar_recebimento(_id uuid, _valor numeric, _forma text)
RETURNS uuid LANGUAGE plpgsql SECURITY INVOKER SET search_path = public AS $$
DECLARE r record;
BEGIN
  SELECT * INTO r FROM resumo_orcamento(_id);
  IF NOT FOUND THEN RAISE EXCEPTION 'Orçamento não encontrado'; END IF;
  IF _valor IS NULL OR _valor <= 0 THEN RAISE EXCEPTION 'Valor deve ser maior que zero'; END IF;
  IF _valor > r.saldo THEN RAISE EXCEPTION 'Valor maior que o saldo pendente'; END IF;
  INSERT INTO pagamentos(orcamento_id, servico_id, valor, forma, status, observacoes, confirmado_por, confirmado_em)
  VALUES (_id, r.servico_id, _valor, coalesce(_forma,'pix'), 'pago', 'Recebimento de orçamento', auth.uid(), now());
  RETURN agendar_se_quitado(_id);
END $$;

GRANT EXECUTE ON FUNCTION public.resumo_orcamento(uuid), public.agendar_se_quitado(uuid), public.aceitar_orcamento(uuid,text), public.registrar_recebimento(uuid,numeric,text) TO authenticated;