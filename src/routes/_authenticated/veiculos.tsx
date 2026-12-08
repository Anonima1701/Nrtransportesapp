import { createFileRoute } from "@tanstack/react-router";
import { EntityPage } from "@/components/EntityPage";
import { statusVeiculo } from "@/lib/options";

export const Route = createFileRoute("/_authenticated/veiculos")({
  head: () => ({ meta: [{ title: "Veículos — NR Transportes" }, { name: "description", content: "Cadastro e disponibilidade dos veículos da NR Transportes." }, { property: "og:title", content: "Veículos — NR Transportes" }, { property: "og:description", content: "Cadastro e disponibilidade dos veículos da NR Transportes." }, { property: "og:type", content: "website" }, { name: "twitter:card", content: "summary" }] }),
  component: Page,
});

function Page() {
  return (
    <EntityPage table="veiculos" title="Veículos" orderBy="modelo" ascending
      fields={[
        { name: "modelo", label: "Modelo", required: true, default: "Master Van" },
        { name: "cor", label: "Cor", type: "select", options: [{ value: "prata", label: "Prata" }, { value: "branca", label: "Branca" }] },
        { name: "placa", label: "Placa", required: true },
        { name: "ano", label: "Ano", type: "number" },
        { name: "status", label: "Status", type: "select", options: statusVeiculo },
      ]}
      renderItem={(r) => ({ title: `${r.modelo} · ${r.placa}`, badge: r.status, subtitle: [r.cor === "prata" ? "Prata" : r.cor === "branca" ? "Branca" : "Cor não informada", r.ano].filter(Boolean).join(" · ") })} />
  );
}
