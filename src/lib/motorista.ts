export function inicioOrcamento(data?: string | null, hora?: string | null) {
  return data && hora ? `${data}T${hora.slice(0, 8)}${hora.length === 5 ? ":00" : ""}-03:00` : null;
}

export function validarPedidoExcecao(motivo: string, confirmado: boolean) {
  return confirmado && motivo.trim().length >= 10;
}

export function bloqueioMotorista(situacao: { disponivel: boolean; conflito: boolean; autorizado: boolean } | undefined, inicio: string | null, fim: string | null) {
  if (!inicio || !fim || new Date(fim) <= new Date(inicio)) return "Informe saída e retorno válidos para verificar a agenda.";
  if (!situacao) return "Verificando disponibilidade e agenda…";
  if (situacao.conflito) return "Conflito de horário com outro serviço.";
  if (!situacao.disponivel && !situacao.autorizado) return "Motorista indisponível. Selecione outro motorista.";
  return null;
}