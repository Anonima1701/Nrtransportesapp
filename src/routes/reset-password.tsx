import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useState } from "react";
import { Loader2 } from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import logo from "@/assets/logo-nr.png";

export const Route = createFileRoute("/reset-password")({
  head: () => ({
    meta: [
      { title: "Redefinir senha — NR Transportes" },
      { name: "description", content: "Defina uma nova senha de acesso." },
      { property: "og:title", content: "Redefinir senha — NR Transportes" },
      { property: "og:description", content: "Defina uma nova senha de acesso." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: Page,
});

function Page() {
  const [loading, setLoading] = useState(false);
  const [erro, setErro] = useState("");
  const navigate = useNavigate();

  const submit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const fd = new FormData(e.currentTarget);
    const s1 = String(fd.get("s1")), s2 = String(fd.get("s2"));
    if (s1.length < 6) return setErro("A senha deve ter pelo menos 6 caracteres.");
    if (s1 !== s2) return setErro("As senhas não conferem.");
    setErro(""); setLoading(true);
    const { error } = await supabase.auth.updateUser({ password: s1 });
    setLoading(false);
    if (error) return setErro("Link inválido ou expirado. Solicite um novo.");
    toast.success("Senha redefinida com sucesso.");
    navigate({ to: "/dashboard" });
  };

  return (
    <div className="flex min-h-screen items-center justify-center bg-hero-gradient p-4">
      <form onSubmit={submit} noValidate className="w-full max-w-sm space-y-4 rounded-3xl bg-card p-6 shadow-card">
        <img src={logo} alt="NR Transportes" width={352} height={377} className="mx-auto h-24 w-auto object-contain" />
        <h1 className="text-center text-xl font-bold">Nova senha</h1>
        <div className="space-y-1.5"><Label htmlFor="s1">Nova senha</Label><Input id="s1" name="s1" type="password" /></div>
        <div className="space-y-1.5"><Label htmlFor="s2">Confirmar senha</Label><Input id="s2" name="s2" type="password" /></div>
        {erro && <p className="text-sm text-destructive">{erro}</p>}
        <Button type="submit" className="h-12 w-full" disabled={loading}>
          {loading ? <><Loader2 className="size-4 animate-spin" /> Salvando...</> : "Salvar nova senha"}
        </Button>
      </form>
    </div>
  );
}
