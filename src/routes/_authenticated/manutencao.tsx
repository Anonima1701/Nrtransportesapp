import { createFileRoute } from "@tanstack/react-router";
import { EntityPage, type Field } from "@/components/EntityPage";
import { brl, dataBR } from "@/lib/crud";
import { useState } from "react";
import { useList } from "@/lib/crud";
import { tipoManutencao, statusManutencao } from "@/lib/options";
import { Label } from "@/components/ui/label";

export const Route = createFileRoute("/_authenticated/manutencao")({
  head: () => ({ meta: [{ title: "Manutenção — NR Transportes" }, { name: "description", content: "Revisões, reparos e custos da frota da NR Transportes." }, { property: "og:title", content: "Manutenção — NR Transportes" }, { property: "og:description", content: "Revisões, reparos e custos da frota da NR Transportes." }, { property: "og:type", content: "website" }, { name: "twitter:card", content: "summary" }] }),
  component: Page,
});

const campos: Field[] = [
        { name: "veiculo_id", label: "Veículo", required: true, type: "ref", ref: { table: "veiculos", label: "placa" } },
        { name: "descricao", label: "Descrição", required: true },
        { name: "data", label: "Data", required: true, type: "date" },
        { name: "tipo", label: "Tipo", type: "select", options: tipoManutencao, default: "preventiva" },
        { name: "status", label: "Situação do serviço", type: "select", options: statusManutencao, default: "agendada" },
        { name: "fornecedor", label: "Fornecedor / oficina" },
        { name: "custo", label: "Valor total (R$)", required: true, type: "number", min: 0, step: 0.01 },
        { name: "valor_entrada", label: "Entrada já paga (R$)", required: true, type: "number", min: 0, step: 0.01, default: 0 },
        { name: "quantidade_parcelas", label: "Parcelas do saldo (1 = à vista)", required: true, type: "number", min: 1, step: 1, default: 1 },
        { name: "primeiro_vencimento", label: "Primeiro vencimento (se houver saldo)", type: "date" },
        { name: "valor_pago", label: "Total já pago, incluindo entrada (R$)", type: "number", min: 0, step: 0.01, default: 0, required: true },
      ];

function Page() {
  const [veiculo, setVeiculo] = useState("");
  const veiculos = useList("veiculos").data ?? [];
  const manutencoes = useList("manutencoes").data ?? [];
  const filtradas = manutencoes.filter(m => !veiculo || m.veiculo_id === veiculo);
  return (
    <div className="space-y-4"><div className="flex flex-wrap items-end gap-3 border-b pb-4"><div className="min-w-0 flex-1 space-y-1"><Label htmlFor="filtro-veiculo">Veículo</Label><select id="filtro-veiculo" className="h-10 w-full rounded-md border bg-background px-3 text-sm" value={veiculo} onChange={e => setVeiculo(e.target.value)}><option value="">Todos os veículos</option>{veiculos.map(v => <option key={v.id} value={v.id}>{v.modelo} · {v.placa}</option>)}</select></div><p className="py-2 text-sm">Custos registrados: <strong>{brl(filtradas.reduce((n, m) => n + Number(m.custo), 0))}</strong></p></div>
    <EntityPage table="manutencoes" title="Manutenção" subtitle="Revisões e reparos da frota" select="*, veiculos(modelo, placa)" orderBy="data" filter={r => !veiculo || r.veiculo_id === veiculo}
      fieldsForRow={(row) => campos.map(f => row && f.name === "valor_pago" ? {...f, default: undefined, required: false} : f)}
      fields={campos}
      allowDelete={false}
      renderExtra={(v) => <div className="rounded-lg border p-3 text-sm space-y-1"><p>A entrada está incluída no total pago. Preencha o total pago com a soma da entrada e das parcelas já quitadas.</p><p>Saldo contratado após entrada: <b>{brl(Math.max(Number(v.custo ?? 0)-Number(v.valor_entrada ?? 0),0))}</b></p><p>Parcela média: <b>{brl(Math.max(Number(v.custo ?? 0)-Number(v.valor_entrada ?? 0),0)/Math.max(1,Number(v.quantidade_parcelas ?? 1)))}</b></p><p>Saldo a pagar: <b>{v.valor_pago == null ? "A conciliar" : brl(Math.max(Number(v.custo ?? 0)-Number(v.valor_pago),0))}</b></p></div>}
      renderItem={(r) => ({ title: r.descricao, badge: r.status, right: <div>{brl(r.custo)}<div className="text-xs text-muted-foreground">{r.valor_pago == null ? "A conciliar" : `Pago: ${brl(r.valor_pago)} · Saldo: ${brl(Number(r.custo)-Number(r.valor_pago))}`}</div></div>,
        subtitle: `${r.fornecedor ?? "Fornecedor não informado"} · ${r.veiculos?.placa ?? "—"} · ${dataBR(r.data)}${r.proxima_data ? " · próx. " + dataBR(r.proxima_data) : ""}` })} /></div>
  );
}
