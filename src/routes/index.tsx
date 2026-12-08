import { createFileRoute, redirect } from "@tanstack/react-router";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "NR Transportes" },
      { name: "description", content: "Acesso ao painel administrativo da NR Transportes." },
      { property: "og:title", content: "NR Transportes — Acesso ao sistema" },
      { property: "og:description", content: "Acesso ao painel administrativo da NR Transportes." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  beforeLoad: () => {
    throw redirect({ to: "/auth" });
  },
  component: () => null,
});
