export function podeAceitarOrcamento(status: string) {
  return !["aceito", "recusado", "cancelado", "expirado", "arquivado"].includes(status);
}

export function statusServicoOrcamento(servicoId: string | null | undefined, status?: string) {
  if (!servicoId) return "Ainda não agendado";
  const labels: Record<string, string> = { agendado: "Agendado", confirmado: "Confirmado", em_andamento: "Em andamento", concluido: "Concluído", cancelado: "Cancelado" };
  return status ? labels[status] ?? status : "Carregando…";
}