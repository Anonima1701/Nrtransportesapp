import { createFileRoute } from "@tanstack/react-router";
import { AgendaOrcamentos } from "@/components/AgendaOrcamentos";

export const Route = createFileRoute("/_authenticated/agenda")({
  head: () => ({ meta: [
    { title: "Agenda e Orçamentos — NR Transportes" },
    { name: "description", content: "Orçamentos, viagens agendadas e recebimentos da NR Transportes em uma única página." },
    { property: "og:title", content: "Agenda e Orçamentos — NR Transportes" },
    { property: "og:description", content: "Acompanhe orçamento e viagem vinculada, datas, motoristas e pagamentos." },
    { property: "og:type", content: "website" },
    { name: "twitter:card", content: "summary" },
  ] }),
  component: AgendaOrcamentos,
});
