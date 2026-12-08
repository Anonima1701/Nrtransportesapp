import { brl, dataBR, type Row } from "@/lib/crud";

export function ViagemDetalhes({ viagem: r }: { viagem: Row }) {
  return <dl className="grid gap-4 sm:grid-cols-2">
    {[["Cliente / agência", r.clientes?.nome ?? "Sem cliente"], ["Motorista", r.motoristas?.nome ?? "Não atribuído"], ["Disponibilidade atual", !r.motoristas ? "—" : r.motoristas.ativo && r.motoristas.disponivel ? "Disponível" : "Indisponível"], ["Telefone do motorista", r.motoristas?.telefone ?? "—"], ["Veículo", r.veiculos ? `${r.veiculos.modelo} · ${r.veiculos.placa}` : "Não atribuído"], ["Saída", dataBR(r.data_ida, true)], ["Retorno", dataBR(r.data_volta, true)], ["Passageiros", r.passageiros], ["Valor contratado", brl(r.valor)], ["Distância de ida", r.distancia_ida_km == null ? "Não informada" : `${r.distancia_ida_km} km`], ["Diárias", r.dias_parados ?? 0], ["Orçamento de origem", r.orcamento_id ? "Vinculado" : "Registro anterior sem orçamento"], ["Observações", r.observacoes ?? "—"]].map(([label, value]) => <div key={String(label)} className="min-w-0"><dt>{label}</dt><dd className="mt-1 break-words font-medium text-foreground">{value}</dd></div>)}
  </dl>;
}