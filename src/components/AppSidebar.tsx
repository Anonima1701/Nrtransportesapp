import { Link, useNavigate, useRouterState } from "@tanstack/react-router";
import {
  LayoutDashboard, CalendarDays, Users, IdCard, Bus, Wallet, History, Wrench, Settings, LogOut,
} from "lucide-react";
import { useQueryClient } from "@tanstack/react-query";
import {
  Sidebar, SidebarContent, SidebarFooter, SidebarGroup, SidebarGroupContent, SidebarHeader,
  SidebarMenu, SidebarMenuButton, SidebarMenuItem, useSidebar,
} from "@/components/ui/sidebar";
import { supabase } from "@/integrations/supabase/client";
import logo from "@/assets/logo-nr.png";

export const navItems = [
  { title: "Dashboard", url: "/dashboard", icon: LayoutDashboard },
  { title: "Agenda e Orçamentos", url: "/agenda", icon: CalendarDays },
  { title: "Clientes e agências", url: "/clientes", icon: Users },
  { title: "Motoristas", url: "/motoristas", icon: IdCard },
  { title: "Veículos", url: "/veiculos", icon: Bus },
  { title: "Financeiro", url: "/financeiro", icon: Wallet },
  { title: "Histórico de viagens", url: "/historico", icon: History },
  { title: "Manutenção", url: "/manutencao", icon: Wrench },
  { title: "Configurações", url: "/configuracoes", icon: Settings },
] as const;

export function AppSidebar({ admin }: { admin: boolean }) {
  const path = useRouterState({ select: (s) => s.location.pathname });
  const { setOpenMobile } = useSidebar();
  const qc = useQueryClient();
  const navigate = useNavigate();

  const sair = async () => {
    await qc.cancelQueries();
    qc.clear();
    await supabase.auth.signOut();
    navigate({ to: "/auth", replace: true });
  };

  return (
    <Sidebar collapsible="icon">
      <SidebarHeader>
        <div className="flex justify-center px-2 py-3">
          <img
            src={logo}
            alt="NR Transportes"
            width={1228}
            height={1281}
            className="h-20 w-auto object-contain transition-all group-data-[collapsible=icon]:h-11"
          />
        </div>
      </SidebarHeader>
      <SidebarContent>
        <SidebarGroup>
          <SidebarGroupContent>
            <SidebarMenu>
              {navItems.filter(it => admin || it.url === "/dashboard").map((it) => (
                <SidebarMenuItem key={it.url}>
                  <SidebarMenuButton asChild isActive={path === it.url} tooltip={it.title} size="lg">
                    <Link to={it.url} onClick={() => setOpenMobile(false)}>
                      <it.icon className="size-5" />
                      <span>{it.title}</span>
                    </Link>
                  </SidebarMenuButton>
                </SidebarMenuItem>
              ))}
            </SidebarMenu>
          </SidebarGroupContent>
        </SidebarGroup>
      </SidebarContent>
      <SidebarFooter>
        <SidebarMenu>
          <SidebarMenuItem>
            <SidebarMenuButton onClick={sair} tooltip="Sair">
              <LogOut className="size-5" /><span>Sair</span>
            </SidebarMenuButton>
          </SidebarMenuItem>
        </SidebarMenu>
      </SidebarFooter>
    </Sidebar>
  );
}
