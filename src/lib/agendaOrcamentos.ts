import type { Row } from "@/lib/crud";

export type AgendaFiltro = "todos" | "orcamentos" | "agendados" | "cancelados";

/** A linked service enriches its budget card; only unlinked services get their own card. */
export function unirAgendaOrcamentos(orcamentos: Row[], servicos: Row[]): Row[] {
  const byBudget = new Map(servicos.filter(s => s.orcamento_id).map(s => [s.orcamento_id, s]));
  const budgetIds = new Set(orcamentos.map(o => o.id));
  return [
    ...orcamentos.map(o => ({ ...o, _orcamento: true, _servico: byBudget.get(o.id) ?? null })),
    ...servicos.filter(s => !s.orcamento_id || !budgetIds.has(s.orcamento_id)).map(s => ({ ...s, _orcamento: false, _servico: s })),
  ].sort((a, b) => String(b.created_at ?? "").localeCompare(String(a.created_at ?? "")));
}

export function filtrarAgendaOrcamentos(r: Row, filtro: AgendaFiltro, arquivados = false): boolean {
  if ((r.status === "arquivado") !== arquivados) return false;
  const cancelado = r.status === "cancelado" || r._servico?.status === "cancelado";
  if (filtro === "cancelados") return cancelado;
  if (filtro === "orcamentos") return r._orcamento && !r._servico && !cancelado;
  if (filtro === "agendados") return Boolean(r._servico) && !cancelado && r._servico.status !== "concluido";
  return true;
}