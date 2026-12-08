import { AgendaDashboard } from "@/components/AgendaDashboard";
import { SolicitacoesAdmin } from "@/components/SolicitacoesAdmin";
import { createFileRoute } from "@tanstack/react-router";
import { PainelOperacional } from "@/components/PainelOperacional";

export const Route = createFileRoute("/_authenticated/dashboard")({
  head: () => ({ meta: [{ title: "Dashboard — NR Transportes" }, { name: "description", content: "Visão geral de viagens, orçamentos e pagamentos da NR Transportes." }, { property: "og:title", content: "Dashboard — NR Transportes" }, { property: "og:description", content: "Visão geral de viagens, orçamentos e pagamentos da NR Transportes." }, { property: "og:type", content: "website" }, { name: "twitter:card", content: "summary" }] }),
  component: Page,
});

function Page() { return <><SolicitacoesAdmin /><AgendaDashboard /><PainelOperacional relatorio /></>; }
