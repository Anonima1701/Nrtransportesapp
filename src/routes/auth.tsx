import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useState } from "react";
import { Loader2, Eye, EyeOff, CheckCircle2, Circle } from "lucide-react";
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
      { name: "description", content: "Acesso ao sistema de transportes da NR Transportes." },
      { property: "og:title", content: "Entrar — NR Transportes" },
      { property: "og:description", content: "Acesso ao sistema de transportes da NR Transportes." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: AuthPage,
});

type Modo = "entrar" | "cadastrar" | "recuperar";
const emailOk = (e: string) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(e);

const regrasSenha = (senha: string) => [
  { label: "16 caracteres ou mais", ok: senha.length >= 16 },
  { label: "Uma letra maiúscula", ok: /[A-Z]/.test(senha) },
  { label: "Uma letra minúscula", ok: /[a-z]/.test(senha) },
  { label: "Um número", ok: /[0-9]/.test(senha) },
  { label: "Um caractere especial", ok: /[^a-zA-Z0-9\s]/.test(senha) },
];

const traduzir = (msg: string, code?: string) => {
  if (code === "weak_password") {
    return "O servidor rejeitou a senha por segurança. Use uma senha longa, inédita, com letras, números e símbolos. Detalhe do servidor: " + msg;
  }
  if (/invalid login/i.test(msg)) return "E-mail ou senha incorretos.";
  if (/not confirmed/i.test(msg)) return "Confirme seu e-mail antes de entrar.";
  if (/already registered/i.test(msg)) return "Este e-mail já está cadastrado.";
  if (/rate limit/i.test(msg)) return "Muitas tentativas. Aguarde alguns minutos.";
  if (/password/i.test(msg)) return "Não foi possível validar a senha. Detalhe do servidor: " + msg;
  if (/signup.*disabled|signups not allowed/i.test(msg)) return "O servidor desabilitou o cadastro de novos usuários.";
  if (/database error/i.test(msg)) return "Erro no banco de dados ao cadastrar. Detalhe: " + msg;
  if (/failed to fetch|network|fetch failed/i.test(msg)) return "Falha de conexão com o servidor. Detalhe: " + msg;
  return "Não foi possível concluir. Detalhe: " + msg;
};

function AuthPage() {
  const [modo, setModo] = useState<Modo>("entrar");
  const [loading, setLoading] = useState(false);
  const [erros, setErros] = useState<{ email?: string; senha?: string; nome?: string; confirmacao?: string; geral?: string }>({});
  const [senhaDigitada, setSenhaDigitada] = useState("");
  const [confirmacao, setConfirmacao] = useState("");
  const [mostrarSenha, setMostrarSenha] = useState(false);
  const [mostrarConfirmacao, setMostrarConfirmacao] = useState(false);
  const regras = regrasSenha(senhaDigitada);
  const pontos = regras.filter(r => r.ok).length;
  const cadastroValido = senhaDigitada.length >= 8 && senhaDigitada === confirmacao;
  const mudarModo = (novo: Modo) => {
    setErros({});
    setSenhaDigitada("");
    setConfirmacao("");
    setMostrarSenha(false);
    setMostrarConfirmacao(false);
    setModo(novo);
  };
  const navigate = useNavigate();
  const [perfil, setPerfil] = useState<"admin" | "motorista">("motorista");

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
      else if (modo === "cadastrar" && senha.length < 8) v.senha = "A senha deve ter pelo menos 8 caracteres.";
    }
    const nome = String(fd.get("nome") ?? "").trim();
    if (modo === "cadastrar") {
      if (nome.length < 2) v.nome = "Informe seu nome.";
      if (senha !== fd.get("confirmacao")) v.confirmacao = "As senhas não coincidem.";
    }
    setErros(v);
    if (Object.keys(v).length) return;

    setLoading(true);
    try {
      if (modo === "entrar") {
        const { error } = await supabase.auth.signInWithPassword({ email, password: senha });
        if (error) { setErros({ geral: traduzir(error.message, error.code) + (error.code ? ` (Código: ${error.code})` : "") }); return; }
        navigate({ to: "/dashboard" });
      } else if (modo === "cadastrar") {
        const { data, error } = await supabase.auth.signUp({ email, password: senha, options: { data: { nome, perfil }, emailRedirectTo: window.location.origin + "/dashboard" } });
        if (error) { setErros({ geral: traduzir(error.message, error.code) + (error.code ? ` (Código: ${error.code})` : "") }); return; }
        if (data.user?.identities?.length === 0) {
          setErros({ geral: "Este e-mail pode já estar cadastrado. Tente entrar ou recuperar a senha." });
          return;
        }
        if (!data.user) { setErros({ geral: "O servidor não retornou um usuário. Verifique a configuração de autenticação." }); return; }
        if (data.session) { navigate({ to: "/dashboard" }); return; }
        toast.success("Conta criada! Confira seu e-mail para confirmar o acesso.");
        mudarModo("entrar");
      } else {
        const { error } = await supabase.auth.resetPasswordForEmail(email, { redirectTo: window.location.origin + "/reset-password" });
        if (error) { setErros({ geral: traduzir(error.message, error.code) + (error.code ? ` (Código: ${error.code})` : "") }); return; }
        toast.success("Se o e-mail estiver cadastrado, você receberá um link para redefinir a senha.");
        mudarModo("entrar");
      }
    } catch (error) {
      setErros({ geral: traduzir(error instanceof Error ? error.message : "Erro inesperado na autenticação.") });
    } finally {
      setLoading(false);
    }
  };

  const titulo = { entrar: "Acesse sua conta", cadastrar: "Primeiro acesso", recuperar: "Recuperar senha" }[modo];
  const botao = { entrar: "Entrar", cadastrar: "Criar conta", recuperar: "Enviar link" }[modo];

  return (
    <div className="flex min-h-screen items-center justify-center bg-hero-gradient p-4">
      <div className="w-full max-w-md rounded-3xl bg-card p-6 shadow-card sm:p-8">
        <img src={logo} alt="NR Transportes" width={1228} height={1281} className="mx-auto h-24 w-auto" />
        <h1 className="mt-6 text-center text-xl font-bold">{titulo}</h1>
        <p className="mb-6 text-center text-sm text-muted-foreground">Acesso ao sistema de transportes</p>

        <form onSubmit={submit} noValidate className="space-y-4">
          {modo === "cadastrar" && <>
            <div className="space-y-1.5">
              <Label htmlFor="nome">Nome completo</Label>
              <Input id="nome" name="nome" autoComplete="name" aria-invalid={!!erros.nome} />
              {erros.nome && <p className="text-sm text-destructive">{erros.nome}</p>}
            </div>
            <fieldset className="space-y-2">
              <legend className="text-sm font-medium">Tipo de conta</legend>
              <div className="grid grid-cols-2 gap-2">
                {(["motorista", "admin"] as const).map(tipo => <button key={tipo} type="button" aria-pressed={perfil === tipo} onClick={() => setPerfil(tipo)} className={`rounded-lg border p-3 text-sm font-medium ${perfil === tipo ? "border-primary bg-primary/10" : ""}`}>{tipo === "admin" ? "Administrador" : "Motorista"}</button>)}
              </div>
              {perfil === "admin" && <p className="text-xs text-muted-foreground">Sua conta precisará de aprovação administrativa.</p>}
            </fieldset>
          </>}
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
                  <button type="button" className="text-xs font-medium text-primary" onClick={() => { mudarModo("recuperar"); }}>
                    Esqueci minha senha
                  </button>
                )}
              </div>
              <div className="relative">
                <Input id="senha" name="senha" type={mostrarSenha ? "text" : "password"} value={senhaDigitada} onChange={e => { setSenhaDigitada(e.target.value); setErros(prev => ({ ...prev, senha: undefined, confirmacao: undefined, geral: undefined })); }} autoComplete={modo === "entrar" ? "current-password" : "new-password"} aria-invalid={!!erros.senha} className="pr-12" />
                <button type="button" aria-label={mostrarSenha ? "Ocultar senha" : "Mostrar senha"} aria-pressed={mostrarSenha} onClick={() => setMostrarSenha(v => !v)} className="absolute inset-y-0 right-0 flex w-11 items-center justify-center text-muted-foreground hover:text-primary">{mostrarSenha ? <EyeOff className="size-5" /> : <Eye className="size-5" />}</button>
              </div>
              {modo === "cadastrar" && <div className="space-y-2 rounded-xl border bg-muted/30 p-3">
                <div className="flex items-center justify-between text-xs font-medium"><span>Força estimada da senha</span><span aria-live="polite">{!senhaDigitada ? "Não informada" : pontos === 5 ? "Forte" : pontos >= 3 ? "Moderada" : "Fraca"}</span></div>
                <div className="flex gap-1" aria-hidden="true">{regras.map((r, i) => <span key={r.label} className={`h-1.5 flex-1 rounded-full ${i >= pontos || !senhaDigitada ? "bg-muted" : pontos === 5 ? "bg-emerald-600" : pontos >= 3 ? "bg-amber-500" : "bg-destructive"}`} />)}</div>
                <p className="text-xs text-muted-foreground">Recomendações para uma senha forte:</p>
                <ul className="space-y-1">{regras.map(r => <li key={r.label} className={`flex items-center gap-2 text-xs ${r.ok ? "text-emerald-700 dark:text-emerald-400" : "text-muted-foreground"}`}>{r.ok ? <CheckCircle2 className="size-3.5 shrink-0" /> : <Circle className="size-3.5 shrink-0" />}{r.label}</li>)}</ul>
                <p className="text-xs text-muted-foreground">Evite senhas comuns ou reutilizadas. O servidor pode exigir critérios adicionais.</p>
              </div>}
              {erros.senha && <p className="text-sm text-destructive">{erros.senha}</p>}
            </div>
          )}
          {modo === "cadastrar" && <div className="space-y-1.5">
            <Label htmlFor="confirmacao">Confirmar senha</Label>
            <div className="relative">
              <Input id="confirmacao" name="confirmacao" type={mostrarConfirmacao ? "text" : "password"} value={confirmacao} onChange={e => { setConfirmacao(e.target.value); setErros(prev => ({ ...prev, confirmacao: undefined })); }} autoComplete="new-password" aria-invalid={!!erros.confirmacao || (!!confirmacao && confirmacao !== senhaDigitada)} className="pr-12" />
              <button type="button" aria-label={mostrarConfirmacao ? "Ocultar confirmação" : "Mostrar confirmação"} aria-pressed={mostrarConfirmacao} onClick={() => setMostrarConfirmacao(v => !v)} className="absolute inset-y-0 right-0 flex w-11 items-center justify-center text-muted-foreground hover:text-primary">{mostrarConfirmacao ? <EyeOff className="size-5" /> : <Eye className="size-5" />}</button>
            </div>
            {confirmacao && <p aria-live="polite" className={`text-xs ${confirmacao === senhaDigitada ? "text-emerald-700 dark:text-emerald-400" : "text-destructive"}`}>{confirmacao === senhaDigitada ? "As senhas coincidem." : "As senhas não coincidem."}</p>}
            {erros.confirmacao && <p className="text-sm text-destructive">{erros.confirmacao}</p>}
          </div>}
          {erros.geral && <p role="alert" className="rounded-lg bg-destructive/10 p-3 text-sm text-destructive">{erros.geral}</p>}
          <Button type="submit" className="h-12 w-full" disabled={loading || (modo === "cadastrar" && !cadastroValido)}>
            {loading ? <><Loader2 className="size-4 animate-spin" /> Aguarde...</> : botao}
          </Button>
        </form>

        <div className="mt-4 text-center text-sm">
          {modo === "entrar" ? (
            <button type="button" className="text-muted-foreground" onClick={() => { mudarModo("cadastrar"); }}>
              Primeiro acesso? <span className="font-medium text-primary">Criar conta</span>
            </button>
          ) : (
            <button type="button" className="font-medium text-primary" onClick={() => { mudarModo("entrar"); }}>
              Voltar para o login
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
