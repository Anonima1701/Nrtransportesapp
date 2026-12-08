import { createFileRoute, Outlet, redirect, useRouterState } from "@tanstack/react-router";
import { supabase } from "@/integrations/supabase/client";
import { SidebarProvider, SidebarTrigger } from "@/components/ui/sidebar";
import { AppSidebar, navItems } from "@/components/AppSidebar";

export const Route = createFileRoute("/_authenticated")({
  ssr: false,
  beforeLoad: async ({ location }) => {
    const { data } = await supabase.auth.getUser();
    if (!data.user) throw redirect({ to: "/auth" });
    const { data: roles, error } = await supabase.from("user_roles").select("role").eq("user_id", data.user.id);
    if (error) throw new Error("Não foi possível verificar seu perfil. Tente novamente.");
    const role = roles?.some(r => r.role === "admin") ? "admin" : roles?.some(r => r.role === "motorista") ? "motorista" : "cliente";
    if (role !== "admin" && location.pathname !== "/dashboard") throw redirect({ to: "/dashboard" });
    return { user: data.user, role };
  },
  component: Layout,
});

function Layout() {
  const { role, user } = Route.useRouteContext();
  const path = useRouterState({ select: (s) => s.location.pathname });
  const current = navItems.find((n) => n.url === path)?.title ?? "NR Transportes";
  return (
    <SidebarProvider>
      <div className="flex min-h-screen w-full">
        <AppSidebar admin={role === "admin"} />
        <div className="flex min-w-0 flex-1 flex-col">
          <header className="sticky top-0 z-20 flex h-14 items-center gap-2 border-b bg-background/90 px-3 backdrop-blur">
            <SidebarTrigger className="size-10" />
            <span className="font-display font-semibold">{current}</span>
          </header>
          <main className="mx-auto w-full max-w-3xl flex-1 p-4 pb-10">
            {role === "admin" ? <Outlet /> : <section className="rounded-xl border bg-card p-6 space-y-3">
              <h1 className="text-xl font-bold">{role === "motorista" ? "Painel do motorista" : "Acesso pendente"}</h1>
              <p>Olá, {user.user_metadata?.['nome'] || user.email}.</p>
              <p className="text-sm text-muted-foreground">{role === "motorista" ? "Sua conta está ativa. A agenda individual de viagens será integrada em uma próxima etapa." : "Sua conta ainda não tem acesso administrativo. Solicite aprovação ao administrador responsável e entre novamente."}</p>
            </section>}
          </main>
        </div>
      </div>
    </SidebarProvider>
  );
}
