import { statusServico, tipoServico } from "@/lib/options";
import type { Field } from "@/components/EntityPage";
export const servicoFields: Field[] = [
  { name: "destino", label: "Destino", required: true },
  { name: "origem", label: "Origem", default: "São Luís" },
  { name: "tipo", label: "Tipo", type: "select" as const, options: tipoServico },
  { name: "data_ida", label: "Ida", type: "datetime" as const, required: true },
  { name: "data_volta", label: "Volta", type: "datetime" as const },
  { name: "passageiros", label: "Passageiros", type: "number" as const, default: 1 },
  { name: "cliente_id", label: "Cliente / agência", type: "ref" as const, ref: { table: "clientes" as const, label: "nome" } },
  { name: "motorista_id", label: "Motorista", type: "ref" as const, ref: { table: "motoristas" as const, label: "nome" } },
  { name: "veiculo_id", label: "Veículo", type: "ref" as const, ref: { table: "veiculos" as const, label: "placa" } },
  { name: "distancia_ida_km", label: "Distância somente de ida (km)", type: "number", min: 0 },
  { name: "dias_parados", label: "Dias parado no destino", type: "number", min: 0, step: 1, default: 0 },
  { name: "status", label: "Status", type: "select" as const, options: statusServico },
  { name: "observacoes", label: "Observações", type: "textarea" as const },
];
