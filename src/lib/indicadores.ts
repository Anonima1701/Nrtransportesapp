import type { Row } from "./crud";

export function noPeriodo(data: unknown, inicio: string, fim: string) {
  if (!data) return !inicio && !fim;
  const dia = String(data).slice(0, 10);
  return (!inicio || dia >= inicio) && (!fim || dia <= fim);
}

export function calcularIndicadores(servicos: Row[], orcamentos: Row[], pagamentos: Row[], manutencoes: Row[], inicio = "", fim = "") {
  const viagens = servicos.filter(s => noPeriodo(s.data_ida, inicio, fim));
  const orc = orcamentos.filter(o => noPeriodo(o.data_prevista ?? o.created_at, inicio, fim));
  const recebimentos = pagamentos.filter(p => p.status === "pago" && noPeriodo(p.data, inicio, fim));
  const manutencao = manutencoes.filter(m => noPeriodo(m.data, inicio, fim));
  const soma = (r: Row[], campo: string) => r.reduce((n, x) => n + Number(x[campo] ?? 0), 0);
  const saldos = orc.filter(o => !["cancelado", "recusado", "expirado", "arquivado"].includes(o.status)).map(o => ({ ...o, saldo: Math.max(Number(o.valor) - soma(pagamentos.filter(p => p.orcamento_id === o.id && p.status === "pago"), "valor"), 0) })).filter(o => o.saldo > 0);
  const avulsos = viagens.filter(s => !s.orcamento_id && s.status !== "cancelado").map(s => ({ ...s, saldo: Math.max(Number(s.valor) - soma(pagamentos.filter(p => p.servico_id === s.id && p.status === "pago"), "valor"), 0) })).filter(s => s.saldo > 0);
  return { viagens, agendadas: viagens.filter(s => ["agendado", "confirmado", "em_andamento"].includes(s.status)), concluidas: viagens.filter(s => s.status === "concluido"), canceladas: viagens.filter(s => s.status === "cancelado"), aprovados: orc.filter(o => ["aceito", "aprovado"].includes(o.status)), pendentes: orc.filter(o => ["rascunho", "pendente", "enviado", "aguardando_confirmacao"].includes(o.status)), recebimentos, totalRecebido: soma(recebimentos, "valor"), saldos: [...saldos, ...avulsos], totalPendente: soma([...saldos, ...avulsos], "saldo"), manutencao, custoManutencao: soma(manutencao, "custo") };
}