import { createFileRoute, redirect } from "@tanstack/react-router";

// Relatórios foi unificado ao Dashboard; endereço antigo redireciona.
export const Route = createFileRoute("/_authenticated/relatorios")({
  beforeLoad: () => { throw redirect({ to: "/dashboard" }); },
});
