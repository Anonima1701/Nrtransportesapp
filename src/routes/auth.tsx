import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useState } from "react";
import { Loader2 } from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import logo from "@/assets/logo-nr.png";

export const Route = createFileRoute("/auth")({
  head: () => ({
    meta: [
      { title: "Entrar — NR Transportes" },
      { name: "description", content: "Acesso ao painel administrativo da NR Transportes." },
      { property: "og:title", content: "Entrar — NR Transportes" },
      { property: "og:description", content: "Acesso ao painel administrativo da NR Transportes." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: AuthPage,
});

type Modo = "entrar" | "cadastrar" | "recuperar";
const emailOk = (e: string) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(e);

const traduzir = (msg: string) => {
  if (/invalid login/i.test(msg)) return "E-mail ou senha incorretos.";
  if (/not confirmed/i.test(msg)) return "Confirme seu e-mail antes de entrar.";
  if (/already registered/i.test(msg)) return "Este e-mail já está cadastrado.";
  if (/rate limit/i.test(msg)) return "Muitas tentativas. Aguarde alguns minutos.";
  if (/password/i.test(msg)) return "Senha inválida. Use pelo menos 6 caracteres.";
  return "Não foi possível concluir. Tente novamente.";
};

function AuthPage() {
  const [modo, setModo] = useState<Modo>("entrar");
  const [loading, setLoading] = useState(false);
  const [erros, setErros] = useState<{ email?: string; senha?: string; geral?: string }>({});
  const navigate = useNavigate();

  const submit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const fd = new FormData(e.currentTarget);
    const email = String(fd.get("email") ?? "").trim();
    const senha = String(fd.get("senha") ?? "");
    const v: typeof erros = {};
    if (!email) v.email = "Informe seu e-mail.";
    else if (!emailOk(email)) v.email = "E-mail inválido.";
    if (modo !== "recuperar") {
      if (!senha) v.senha = "Informe sua senha.";
      else if (senha.length < 6) v.senha = "A senha deve ter pelo menos 6 caracteres.";
    }
    setErros(v);
    if (Object.keys(v).length) return;

    setLoading(true);
    try {
      if (modo === "entrar") {
        const { error } = await supabase.auth.signInWithPassword({ email, password: senha });
        if (error) { setErros({ geral: traduzir(error.message) }); return; }
        navigate({ to: "/dashboard" });
      } else if (modo === "cadastrar") {
        const { error } = await supabase.auth.signUp({ email, password: senha, options: { emailRedirectTo: window.location.origin + "/dashboard" } });
        if (error) { setErros({ geral: traduzir(error.message) }); return; }
        toast.success("Conta criada! Confira seu e-mail para confirmar o acesso.");
        setModo("entrar");
      } else {
        const { error } = await supabase.auth.resetPasswordForEmail(email, { redirectTo: window.location.origin + "/reset-password" });
        if (error) { setErros({ geral: traduzir(error.message) }); return; }
        toast.success("Se o e-mail estiver cadastrado, você receberá um link para redefinir a senha.");
        setModo("entrar");
      }
    } finally {
      setLoading(false);
    }
  };

  const titulo = { entrar: "Acesse sua conta", cadastrar: "Primeiro acesso", recuperar: "Recuperar senha" }[modo];
  const botao = { entrar: "Entrar", cadastrar: "Criar conta", recuperar: "Enviar link" }[modo];

  return (
    <div className="flex min-h-screen items-center justify-center bg-hero-gradient p-4">
      <div className="w-full max-w-sm rounded-3xl bg-card p-6 shadow-card sm:p-8">
        <img src={logo} alt="NR Transportes" width={352} height={377} className="mx-auto h-28 w-auto object-contain" />
        <h1 className="mt-6 text-center text-xl font-bold">{titulo}</h1>
        <p className="mb-6 text-center text-sm text-muted-foreground">Painel administrativo</p>

        <form onSubmit={submit} noValidate className="space-y-4">
          <div className="space-y-1.5">
            <Label htmlFor="email">E-mail</Label>
            <Input id="email" name="email" type="email" autoComplete="email" placeholder="seu@email.com" aria-invalid={!!erros.email} />
            {erros.email && <p className="text-sm text-destructive">{erros.email}</p>}
          </div>
          {modo !== "recuperar" && (
            <div className="space-y-1.5">
              <div className="flex items-center justify-between">
                <Label htmlFor="senha">Senha</Label>
                {modo === "entrar" && (
                  <button type="button" className="text-xs font-medium text-primary" onClick={() => { setErros({}); setModo("recuperar"); }}>
                    Esqueci minha senha
                  </button>
                )}
              </div>
              <Input id="senha" name="senha" type="password" autoComplete={modo === "entrar" ? "current-password" : "new-password"} aria-invalid={!!erros.senha} />
              {erros.senha && <p className="text-sm text-destructive">{erros.senha}</p>}
            </div>
          )}
          {erros.geral && <p className="rounded-lg bg-destructive/10 p-3 text-sm text-destructive">{erros.geral}</p>}
          <Button type="submit" className="h-12 w-full" disabled={loading}>
            {loading ? <><Loader2 className="size-4 animate-spin" /> Aguarde...</> : botao}
          </Button>
        </form>

        <div className="mt-4 text-center text-sm">
          {modo === "entrar" ? (
            <button type="button" className="text-muted-foreground" onClick={() => { setErros({}); setModo("cadastrar"); }}>
              Primeiro acesso? <span className="font-medium text-primary">Criar conta</span>
            </button>
          ) : (
            <button type="button" className="font-medium text-primary" onClick={() => { setErros({}); setModo("entrar"); }}>
              Voltar para o login
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
