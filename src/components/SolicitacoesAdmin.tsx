import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { supabase } from "@/integrations/supabase/client";

function mensagemErro(error: unknown) {
  const e = error as { code?: string; message?: string } | null;
  if (e?.code === "PGRST202" || e?.code === "42883") return "Função SQL não encontrada. Solicite a aplicação da migração 0011_cadastro_perfis.sql ao responsável pelo banco.";
  if (e?.code === "42501" || /acesso negado/i.test(e?.message ?? "")) return "Acesso negado pelo banco de dados. Verifique seu perfil administrativo.";
  return e?.message ? `${e.message}${e.code ? ` (${e.code})` : ""}` : "Não foi possível consultar o banco.";
}

async function comPrazo<T>(executar: (signal: AbortSignal) => PromiseLike<T>): Promise<T> {
  const controller = new AbortController();
  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    return await Promise.race([
      Promise.resolve(executar(controller.signal)),
      new Promise<T>((_, reject) => {
        timer = setTimeout(() => {
          reject(new Error("O banco não respondeu em 15 segundos. Verifique a conexão e tente novamente."));
          controller.abort();
        }, 15000);
      }),
    ]);
  } finally { if (timer !== undefined) clearTimeout(timer); }
}

export function SolicitacoesAdmin() {
  const qc = useQueryClient();
  const [busy, setBusy] = useState(false);
  const { data, error, isError, isPending, isFetching, refetch } = useQuery({
    queryKey: ["solicitacoes-admin"],
    retry: false,
    networkMode: "always",
    queryFn: async () => {
      const { data, error } = await comPrazo(signal => supabase.rpc("solicitacoes_admin").abortSignal(signal));
      if (error) throw error;
      return data ?? [];
    },
  });
  async function aprovar(id: string) {
    if (!window.confirm("Conceder acesso administrativo a esta conta?")) return;
    setBusy(true);
    try {
      const { error } = await comPrazo(signal => supabase.rpc("aprovar_admin", { _id: id }).abortSignal(signal));
      if (error) throw error;
      toast.success("Administrador aprovado.");
    } catch (e) {
      toast.error(`Não foi possível confirmar a aprovação: ${mensagemErro(e)} Confira a lista antes de tentar novamente.`);
    } finally {
      await qc.invalidateQueries({ queryKey: ["solicitacoes-admin"] });
      setBusy(false);
    }
  }
  return <section className="mb-4 space-y-3 rounded-xl border bg-card p-4">
    <div className="flex flex-wrap items-center justify-between gap-2">
      <h2 className="font-semibold">Solicitações de administrador</h2>
      <Button variant="outline" size="sm" disabled={isFetching || busy} onClick={() => void refetch()}>Atualizar</Button>
    </div>
    {isPending ? <p role="status">Consultando o banco...</p> : isError ? <p role="alert" className="text-sm text-destructive">{mensagemErro(error)}</p> : !data?.length ? <p className="text-sm text-muted-foreground">Nenhuma solicitação pendente.</p> : data.map(item => <div key={item.user_id} className="flex flex-wrap items-center justify-between gap-2 border-t pt-2"><div className="min-w-0 break-all"><p>{item.nome}</p><p className="text-sm text-muted-foreground">{item.email}</p></div><Button size="sm" disabled={busy || isFetching} onClick={() => void aprovar(item.user_id)}>Aprovar</Button></div>)}
  </section>;
}
