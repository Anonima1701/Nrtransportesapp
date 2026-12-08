export const VALOR_KM = 6;
export const VALOR_DIARIA = 700;

export function calcularViagem(distanciaIda: number, diasParados: number) {
  if (!Number.isFinite(distanciaIda) || distanciaIda < 0) throw new Error("Informe uma distância válida.");
  if (!Number.isInteger(diasParados) || diasParados < 0) throw new Error("Informe um número inteiro de diárias.");
  const quilometragem = Math.round(distanciaIda * 2 * VALOR_KM * 100) / 100;
  const diarias = diasParados * VALOR_DIARIA;
  const total = quilometragem + diarias;
  const entrada = Math.round(total * 50) / 100;
  return { quilometragem, diarias, total, entrada, saldo: total - entrada };
}