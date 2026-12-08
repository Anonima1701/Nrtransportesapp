import { createFileRoute } from "@tanstack/react-router";
import { useState } from "react";
import { toast } from "sonner";
import { PageHeader } from "@/components/PageHeader";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { supabase } from "@/integrations/supabase/client";

export const Route = createFileRoute("/_authenticated/configuracoes")({
  head: () => ({ meta: [{ title: "Configurações — NR Transportes" }, { name: "description", content: "Configurações da conta e senha da NR Transportes." }, { property: "og:title", content: "Configurações — NR Transportes" }, { property: "og:description", content: "Configurações da conta e senha da NR Transportes." }, { property: "og:type", content: "website" }, { name: "twitter:card", content: "summary" }] }),
  component: Page,
});

function Page() {
  const { user } = Route.useRouteContext();
  const [loading, setLoading] = useState(false);

  const trocarSenha = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const fd = new FormData(e.currentTarget);
    setLoading(true);
    const { error } = await supabase.auth.updateUser({
      password: String(fd.get("nova")),
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      current_password: String(fd.get("atual")),
    } as any);
    setLoading(false);
    if (error) toast.error(error.message);
    else { toast.success("Senha alterada"); e.currentTarget.reset(); }
  };

  return (
    <div className="space-y-5">
      <PageHeader title="Configurações" />
      <section className="rounded-2xl bg-card p-4 shadow-card">
        <h2 className="font-semibold">Conta</h2>
        <p className="text-sm text-muted-foreground">{user.email}</p>
      </section>
      <form onSubmit={trocarSenha} className="space-y-3 rounded-2xl bg-card p-4 shadow-card">
        <h2 className="font-semibold">Alterar senha</h2>
        <div className="space-y-1.5"><Label>Senha atual</Label><Input name="atual" type="password" required /></div>
        <div className="space-y-1.5"><Label>Nova senha</Label><Input name="nova" type="password" minLength={6} required /></div>
        <Button type="submit" disabled={loading}>Salvar</Button>
      </form>
      <section className="rounded-2xl bg-card p-4 shadow-card text-sm text-muted-foreground">
        NR Transportes · São Luís, MA · Turismo e fretamento de passageiros
      </section>
    </div>
  );
}
