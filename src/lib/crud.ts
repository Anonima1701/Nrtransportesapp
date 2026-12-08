import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";

export type TableName = "manutencoes" | "clientes" | "motoristas" | "veiculos" | "servicos" | "orcamentos" | "pagamentos";

// eslint-disable-next-line @typescript-eslint/no-explicit-any
export type Row = any;

export function useList(table: TableName, select = "*", orderBy = "created_at", ascending = false) {
  return useQuery({
    queryKey: [table, select, orderBy, ascending],
    queryFn: async () => {
      const { data, error } = await supabase.from(table).select(select).order(orderBy, { ascending });
      if (error) throw error;
      return (data ?? []) as unknown as Row[];
    },
  });
}

export function useSave(table: TableName) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (values: Partial<Row>) => {
      const { id, ...rest } = values;
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const q = supabase.from(table) as any;
      const { error } = id ? await q.update(rest).eq("id", id) : await q.insert(rest);
      if (error) throw error;
    },
    onSuccess: () => {
      qc.invalidateQueries();
      toast.success("Salvo com sucesso");
    },
    onError: (e: Error) => toast.error(e.message),
  });
}

export function useRemove(table: TableName) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase.from(table).delete().eq("id", id);
      if (error) throw error;
    },
    onSuccess: () => {
      qc.invalidateQueries();
      toast.success("Removido");
    },
    onError: (e: Error) => toast.error(e.message),
  });
}

export const brl = (v: number | string | null | undefined) =>
  Number(v ?? 0).toLocaleString("pt-BR", { style: "currency", currency: "BRL" });

export const dataBR = (v: string | null | undefined, hora = false) => {
  if (!v) return "—";
  const d = new Date(v.length === 10 ? v + "T12:00:00" : v);
  return hora
    ? d.toLocaleString("pt-BR", { day: "2-digit", month: "2-digit", year: "numeric", hour: "2-digit", minute: "2-digit", hour12: false })
    : d.toLocaleDateString("pt-BR", { day: "2-digit", month: "2-digit", year: "numeric" });
};
