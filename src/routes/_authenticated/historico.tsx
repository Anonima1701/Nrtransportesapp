import { createFileRoute } from "@tanstack/react-router";
import { EntityPage } from "@/components/EntityPage";
import { brl, dataBR } from "@/lib/crud";
import { servicoFields } from "@/lib/servicoFields";
import { ViagemDetalhes } from "@/components/ViagemDetalhes";

export const Route = createFileRoute("/_authenticated/historico")({
  head: () => ({ meta: [{ title: "Histórico de viagens — NR Transportes" }, { name: "description", content: "Histórico de viagens concluídas e canceladas da NR Transportes." }, { property: "og:title", content: "Histórico de viagens — NR Transportes" }, { property: "og:description", content: "Histórico de viagens concluídas e canceladas da NR Transportes." }, { property: "og:type", content: "website" }, { name: "twitter:card", content: "summary" }] }),
  component: Page,
});

function Page() {
  return (
    <EntityPage table="servicos" title="Histórico de viagens" subtitle="Todas as viagens" readOnly layout="stacked" expandable
      select="*, clientes(nome), motoristas(nome, telefone, ativo, disponivel), veiculos(modelo, placa)" orderBy="data_ida" fields={servicoFields}
      renderItem={(r) => ({ title: `${r.origem} → ${r.destino}`, badge: r.status, right: brl(r.valor),
        summary: `${dataBR(r.data_ida)} · ${r.clientes?.nome ?? "Sem cliente"}`,
        subtitle: <ViagemDetalhes viagem={r} /> })} />
  );
}
