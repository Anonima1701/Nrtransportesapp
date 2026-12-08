import { useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import type { Row } from "@/lib/crud";

type Estado = { o: Row; servico: Row | null; pagamentos: number } | null;

/** Deletes a budget only when nothing is linked; otherwise offers archive/cancel. */
export function useExcluirOrcamento() {
  const qc = useQueryClient();
  const [estado, setEstado] = useState<Estado>(null);
  const [busy, setBusy] = useState(false);

  const pedir = async (o: Row) => {
    const [s, p] = await Promise.all([
      supabase.from("servicos").select("id,status").eq("orcamento_id", o.id).maybeSingle(),
      supabase.from("pagamentos").select("id", { count: "exact", head: true }).eq("orcamento_id", o.id),
    ]);
    if (s.error || p.error) return void toast.error((s.error ?? p.error)!.message);
    if (!s.data && !p.count) {
      if (!confirm("Excluir este orçamento? Esta ação não pode ser desfeita.")) return;
      const { error } = await supabase.from("orcamentos").delete().eq("id", o.id);
      if (error) return void toast.error(error.message);
      toast.success("Orçamento excluído");
      return void qc.invalidateQueries();
    }
    setEstado({ o, servico: s.data, pagamentos: p.count ?? 0 });
  };

  const mudar = async (status: "arquivado" | "cancelado") => {
    if (!estado) return;
    setBusy(true);
    const { error } = await supabase.from("orcamentos").update({ status }).eq("id", estado.o.id);
    let err = error;
    if (!err && status === "cancelado" && estado.servico && !["concluido", "cancelado"].includes(estado.servico.status)) {
      err = (await supabase.from("servicos").update({ status: "cancelado" }).eq("id", estado.servico.id)).error;
    }
    setBusy(false);
    if (err) return void toast.error(err.message);
    toast.success(status === "arquivado" ? "Orçamento arquivado" : "Orçamento cancelado");
    setEstado(null);
    void qc.invalidateQueries();
  };

  const dialog = (
    <Dialog open={!!estado} onOpenChange={(v) => !v && setEstado(null)}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Não é possível excluir</DialogTitle>
          <DialogDescription>
            {estado?.servico ? "Este orçamento já gerou uma viagem na agenda" : "Este orçamento já tem pagamentos registrados"}
            {estado?.servico && estado.pagamentos > 0 ? " e possui pagamentos registrados" : ""}. Para preservar o histórico e o financeiro, ele não pode ser apagado. Você pode arquivá-lo (sai da rotina, mas fica guardado) ou cancelá-lo{estado?.servico ? " (a viagem na agenda também será cancelada)" : ""}.
          </DialogDescription>
        </DialogHeader>
        <DialogFooter className="gap-2 sm:gap-0">
          <Button variant="outline" onClick={() => setEstado(null)} disabled={busy}>Voltar</Button>
          <Button variant="secondary" onClick={() => mudar("arquivado")} disabled={busy}>Arquivar</Button>
          <Button variant="destructive" onClick={() => mudar("cancelado")} disabled={busy}>Cancelar orçamento</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );

  return { pedir, dialog };
}
