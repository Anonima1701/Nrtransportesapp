import { useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { PageHeader } from "@/components/PageHeader";
import { OrcamentoPagamento } from "@/components/OrcamentoPagamento";
import { brl, dataBR, useList } from "@/lib/crud";

export const Route = createFileRoute("/_authenticated/financeiro")({
  head: () => ({ meta: [{ title: "Financeiro — NR Transportes" }, { name: "description", content: "Recebimentos vinculados aos orçamentos e viagens da NR Transportes." }, { property: "og:title", content: "Financeiro — NR Transportes" }, { property: "og:description", content: "Recebimentos vinculados aos orçamentos e viagens da NR Transportes." }, { property: "og:type", content: "website" }, { name: "twitter:card", content: "summary" }] }),
  component: Page,
});

function Page() {
  const pagamentos = useList("pagamentos", "*, orcamentos(origem, destino, clientes(nome))", "created_at");
  const orcamentos = useList("orcamentos", "*, clientes(nome)");
  const [id, setId] = useState("");
  const lista = (orcamentos.data ?? []).filter((o) => o.status !== "arquivado" && o.status !== "cancelado");
  const sel = lista.find((o) => o.id === id);
  const pagos = (pagamentos.data ?? []).filter((p) => p.status === "pago");
  const recebido = pagos.reduce((a, p) => a + Number(p.valor), 0);
  return (
    <div className="space-y-4">
      <PageHeader title="Pagamentos" subtitle="Recebimentos registrados direto no orçamento e na viagem" />
      <div className="rounded-2xl bg-card p-4 shadow-card"><div className="text-xs text-muted-foreground">Total recebido (confirmado)</div><div className="text-lg font-bold text-success">{brl(recebido)}</div></div>
      <div className="rounded-2xl bg-card p-4 shadow-card space-y-2">
        <label htmlFor="orc" className="text-sm font-medium">Orçamento</label>
        <select id="orc" className="h-10 w-full min-w-0 rounded-md border bg-background px-2" value={id} onChange={(e) => setId(e.target.value)}>
          <option value="">Selecione um orçamento…</option>
          {lista.map((o) => <option key={o.id} value={o.id}>{`${o.clientes?.nome ?? "Sem cliente"} · ${o.origem} → ${o.destino} · ${dataBR(o.data_prevista)} · ${brl(o.valor)}`}</option>)}
        </select>
        {sel && <>
          <p className="text-sm text-muted-foreground">Cliente: <b className="text-foreground">{sel.clientes?.nome ?? "Sem cliente"}</b> · Viagem: <b className="text-foreground">{sel.origem} → {sel.destino}</b></p>
          {sel.status !== "aceito" && <p className="text-sm text-destructive">Este orçamento ainda não está Aceito. Aceite-o para registrar recebimentos.</p>}
          <OrcamentoPagamento o={sel} />
        </>}
      </div>
      <div className="rounded-2xl bg-card p-4 shadow-card">
        <h2 className="mb-2 font-semibold">Histórico de recebimentos</h2>
        {pagos.length === 0 ? <p className="text-sm text-muted-foreground">Nenhum recebimento registrado.</p> :
          <ul className="divide-y text-sm">{pagos.map((p) => (
            <li key={p.id} className="flex flex-wrap justify-between gap-2 py-2">
              <span className="min-w-0">{p.orcamentos ? `${p.orcamentos.clientes?.nome ?? "Sem cliente"} · ${p.orcamentos.origem} → ${p.orcamentos.destino}` : "Avulso"} · {dataBR(p.data)} · {String(p.forma).toUpperCase()}</span>
              <b className="tabular-nums">{brl(p.valor)}</b>
            </li>))}</ul>}
      </div>
    </div>
  );
}
