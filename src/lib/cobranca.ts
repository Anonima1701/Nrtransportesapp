export type FormaCobranca = "entrada_50" | "integral" | "pos_viagem";

/** Mirrors the backend rule in resumo_orcamento(). */
export function calcCobranca(total: number, forma: FormaCobranca, recebido = 0) {
  const exigido = forma === "pos_viagem" ? 0 : forma === "integral" ? total : Math.round((total / 2) * 100) / 100;
  const saldo = Math.max(total - recebido, 0);
  const status = recebido <= 0 ? "pendente" : recebido >= total ? "pago" : "parcial";
  return { total, exigido, recebido, saldo, saldoAposExigido: total - exigido, status };
}
