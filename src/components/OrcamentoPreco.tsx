import { calcularViagem } from "@/lib/precificacao";
import { brl, type Row } from "@/lib/crud";

export function OrcamentoPreco({ values }: { values: Row }) {
  const distancia = values.distancia_ida_km;
  if (distancia == null || distancia === "") return <p className="mb-4 text-sm text-muted-foreground">Valor anterior: {brl(values.valor)} · Distância não informada</p>;
  const dias = Number(values.dias_parados ?? 0);
  if (!Number.isFinite(Number(distancia)) || Number(distancia) < 0 || !Number.isInteger(dias) || dias < 0) return <p role="alert" className="text-sm text-destructive">Informe distância e diárias válidas.</p>;
  const p = calcularViagem(Number(distancia), dias);
  return <dl className="mb-5 grid grid-cols-2 gap-3 border-y py-4 text-sm sm:grid-cols-3">
    {[["Ida e volta · R$ 6/km", brl(p.quilometragem)], ["Diárias · R$ 700/dia", brl(p.diarias)], ["Total", brl(p.total)], [values.forma_cobranca === "pos_viagem" ? "Entrada exigida" : values.forma_cobranca === "integral" ? "Pagamento integral" : "Entrada · 50%", brl(values.forma_cobranca === "pos_viagem" ? 0 : values.forma_cobranca === "integral" ? p.total : p.entrada)], ["Saldo após entrada", brl(values.forma_cobranca === "pos_viagem" ? p.total : values.forma_cobranca === "integral" ? 0 : p.saldo)]].map(([label, value]) => <div key={label} className="min-w-0"><dt className="text-muted-foreground">{label}</dt><dd className="mt-1 break-words font-semibold tabular-nums">{value}</dd></div>)}
  </dl>;
}