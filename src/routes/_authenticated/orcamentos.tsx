import { createFileRoute, redirect } from "@tanstack/react-router";

export const Route = createFileRoute("/_authenticated/orcamentos")({
  head: () => ({ meta: [
    { title: "Orçamentos na Agenda — NR Transportes" },
    { name: "description", content: "Os orçamentos agora estão reunidos à Agenda da NR Transportes." },
    { property: "og:title", content: "Orçamentos na Agenda — NR Transportes" },
    { property: "og:description", content: "Acesso à página unificada de Agenda e Orçamentos." },
    { property: "og:type", content: "website" },
    { name: "twitter:card", content: "summary" },
  ] }),
  beforeLoad: () => { throw redirect({ to: "/agenda", statusCode: 301 }); },
});
