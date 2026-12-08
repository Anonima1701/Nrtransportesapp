import { createFileRoute } from "@tanstack/react-router";
import { EntityPage } from "@/components/EntityPage";
import { brl, dataBR } from "@/lib/crud";
import { useState } from "react";
import { useList } from "@/lib/crud";
import { Label } from "@/components/ui/label";

export const Route = createFileRoute("/_authenticated/manutencao")({
  head: () => ({ meta: [{ title: "Manutenção — NR Transportes" }, { name: "description", content: "Revisões, reparos e custos da frota da NR Transportes." }, { property: "og:title", content: "Manutenção — NR Transportes" }, { property: "og:description", content: "Revisões, reparos e custos da frota da NR Transportes." }, { property: "og:type", content: "website" }, { name: "twitter:card", content: "summary" }] }),
  component: Page,
});

function Page() {
  const [veiculo, setVeiculo] = useState("");
  const veiculos = useList("veiculos").data ?? [];
  const manutencoes = useList("manutencoes").data ?? [];
  const filtradas = manutencoes.filter(m => !veiculo || m.veiculo_id === veiculo);
  return (
    <div className="space-y-4"><div className="flex flex-wrap items-end gap-3 border-b pb-4"><div className="min-w-0 flex-1 space-y-1"><Label htmlFor="filtro-veiculo">Veículo</Label><select id="filtro-veiculo" className="h-10 w-full rounded-md border bg-background px-3 text-sm" value={veiculo} onChange={e => setVeiculo(e.target.value)}><option value="">Todos os veículos</option>{veiculos.map(v => <option key={v.id} value={v.id}>{v.modelo} · {v.placa}</option>)}</select></div><p className="py-2 text-sm">Custos registrados: <strong>{brl(filtradas.reduce((n, m) => n + Number(m.custo), 0))}</strong></p></div>
    <EntityPage table="manutencoes" title="Manutenção" subtitle="Revisões e reparos da frota" select="*, veiculos(modelo, placa)" orderBy="data" filter={r => !veiculo || r.veiculo_id === veiculo}
      fields={[
        { name: "veiculo_id", label: "Veículo", required: true, type: "ref", ref: { table: "veiculos", label: "placa" } },
        { name: "descricao", label: "Descrição", required: true },
        { name: "data", label: "Data", required: true, type: "date" },
        { name: "custo", label: "Custo (R$)", required: true, type: "number", min: 0 },
      ]}
      renderItem={(r) => ({ title: r.descricao, badge: r.status, right: brl(r.custo),
        subtitle: `${r.veiculos?.placa ?? "—"} · ${dataBR(r.data)}${r.proxima_data ? " · próx. " + dataBR(r.proxima_data) : ""}` })} /></div>
  );
}
