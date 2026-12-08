import { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { brl, dataBR, useList, type Row } from "@/lib/crud";
import { formasPagamento } from "@/lib/options";
import { podeAceitarOrcamento, statusServicoOrcamento } from "@/lib/orcamentoStatus";

const statusLabel: Record<string, string> = { pendente: "Nenhum recebimento", parcial: "Parcialmente pago", pago: "Pago" };

export function OrcamentoPagamento({ o }: { o: Row }) {
  const qc = useQueryClient();
  const [valor, setValor] = useState("");
  const [forma, setForma] = useState("pix");
  const [busy, setBusy] = useState(false);
  const services = useList("servicos");
  const resumo = useQuery({
    queryKey: ["resumo_orcamento", o.id, o.valor, o.forma_cobranca, o.status],
    queryFn: async () => {
      const { data, error } = await supabase.rpc("resumo_orcamento", { _id: o.id });
      if (error) throw error;
      return data?.[0];
    },
  });
  const r = resumo.data;

  async function run(fn: () => PromiseLike<{ data: unknown; error: { message: string } | null }>, ok: string) {
    setBusy(true);
    try {
    const { data, error } = await fn();
    if (error) return void toast.error(error.message);
    toast.success(data ? `${ok} Viagem vinculada na Agenda.` : ok);
    setValor("");
    qc.invalidateQueries();
    } catch (e) { toast.error(String(e)); } finally { setBusy(false); }
  }

  if (resumo.error) return <p role="alert" className="text-destructive">{resumo.error.message}</p>;
  if (!r) return <p className="text-sm">Carregando recebimentos...</p>;
  const aceito = o.status === "aceito";
  return (
    <div className="mt-4 min-w-0 space-y-4 border-t pt-4 text-sm text-foreground" onClick={(e) => e.stopPropagation()}>
      <dl className="grid min-w-0 grid-cols-1 gap-x-6 gap-y-4 sm:grid-cols-2">
        {[
          ["Valor contratado", brl(r.valor_total)],
          [`Entrada exigida (${o.forma_cobranca === "pos_viagem" ? "0%" : o.forma_cobranca === "integral" ? "100%" : "50%"})`, brl(r.valor_exigido)],
          ["Total recebido", brl(r.valor_recebido)],
          ["Saldo pendente", brl(r.saldo)],
          ["Vencimento", dataBR(o.vencimento_recebimento)],
          ["Status do pagamento", statusLabel[r.status_pagamento] ?? r.status_pagamento],
          ["Status do serviço", statusServicoOrcamento(r.servico_id, services.data?.find(s => s.id === r.servico_id)?.status)],
        ].map(([label, value]) => (
          <div key={label} className="min-w-0 space-y-1">
            <dt className="text-sm text-muted-foreground">{label}</dt>
            <dd className="m-0 break-words text-base font-semibold tabular-nums">{value}</dd>
          </div>
        ))}
      </dl>
      {podeAceitarOrcamento(o.status) && (
        <div className="grid min-w-0 grid-cols-1 gap-2 sm:grid-cols-2">
          <Button size="sm" disabled={busy} onClick={() => run(() => supabase.rpc("aceitar_orcamento", { _id: o.id, _forma: "entrada_50" }), "Aceito com entrada de 50%.")}>Aceitar · entrada 50%</Button>
          <Button size="sm" variant="secondary" disabled={busy} onClick={() => run(() => supabase.rpc("aceitar_orcamento", { _id: o.id, _forma: "integral" }), "Aceito com pagamento integral.")}>Aceitar · integral</Button>
          <Button size="sm" variant="outline" disabled={busy} onClick={() => run(() => supabase.rpc("aceitar_orcamento", { _id: o.id, _forma: "pos_viagem" }), "Aceito com pagamento após a viagem.")}>Aceitar · após viagem</Button>
        </div>
      )}
      {aceito && Number(r.saldo) > 0 && (
        <div className="grid min-w-0 grid-cols-1 items-center gap-2 sm:grid-cols-2">
          <Input className="h-10 min-w-0 w-full" aria-label="Valor do recebimento" inputMode="decimal" placeholder={String(Math.max(Number(r.valor_exigido) - Number(r.valor_recebido), 0) || r.saldo)}
            value={valor} onChange={(e) => setValor(e.target.value)} />
          <select aria-label="Forma de recebimento" className="h-10 min-w-0 w-full rounded-md border bg-background px-2" value={forma} onChange={(e) => setForma(e.target.value)}>
            {formasPagamento.map((f) => <option key={f.value} value={f.value}>{f.label}</option>)}
          </select>
          <Button className="sm:col-span-2" size="sm" disabled={busy || !valor} onClick={() => run(() => supabase.rpc("registrar_recebimento", { _id: o.id, _valor: Number(valor.replace(",", ".")), _forma: forma }), "Recebimento registrado.")}>Registrar recebimento</Button>
        </div>
      )}
      {aceito && !r.servico_id && !o.data_prevista && <p className="text-destructive">Informe a data de saída para agendar automaticamente.</p>}
    </div>
  );
}
