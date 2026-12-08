import { useState } from "react";
import { CalendarDays, FileText } from "lucide-react";
import { useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { EntityPage, type Field } from "@/components/EntityPage";
import { MotoristaForm, OrcamentoMotorista, useMotoristaUpdates } from "@/components/OrcamentoMotorista";
import { OrcamentoPagamento } from "@/components/OrcamentoPagamento";
import { OrcamentoPreco } from "@/components/OrcamentoPreco";
import { useExcluirOrcamento } from "@/components/OrcamentoExcluir";
import { ViagemDetalhes } from "@/components/ViagemDetalhes";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { brl, dataBR, useList, type Row } from "@/lib/crud";
import { statusOrcamentoBarra, statusOrcamento, statusServico, tipoServico, formaCobranca } from "@/lib/options";
import { servicoFields } from "@/lib/servicoFields";
import { validarPedidoExcecao } from "@/lib/motorista";
import { statusServicoOrcamento } from "@/lib/orcamentoStatus";
import { unirAgendaOrcamentos, filtrarAgendaOrcamentos, type AgendaFiltro } from "@/lib/agendaOrcamentos";
import { supabase } from "@/integrations/supabase/client";

const budgetFields: Field[] = [
        { name: "origem", label: "Origem", default: "São Luís" },
        { name: "destino", label: "Destino", required: true },
        { name: "cliente_id", label: "Cliente / agência", type: "ref", ref: { table: "clientes", label: "nome" } },
        { name: "data_prevista", label: "Data de saída", type: "date" },
        { name: "horario_saida", label: "Horário de saída (HH:MM)", default: "08:00" },
        { name: "data_retorno", label: "Retorno (data e hora)", type: "datetime" },
        { name: "passageiros", label: "Passageiros", type: "number", default: 1 },
        { name: "veiculo_id", label: "Veículo", type: "ref", ref: { table: "veiculos", label: "placa" } },
        { name: "distancia_ida_km", label: "Distância somente de ida (km)", type: "number", min: 0, required: false },
        { name: "dias_parados", label: "Dias parado no destino", type: "number", min: 0, step: 1, default: 0 },
        { name: "forma_cobranca", label: "Forma de pagamento", type: "select", options: [{ value: "cliente", label: "Usar condição do cliente" }, ...formaCobranca], default: "cliente" },
        { name: "vencimento_recebimento", label: "Vencimento do saldo (opcional)", type: "date" },
        { name: "status", label: "Status do orçamento", type: "select", options: statusOrcamentoBarra, default: "rascunho" },
        { name: "observacoes", label: "Observações", type: "textarea" },
      ];

function fieldsForRow(r: Row | null): Field[] {
  if (r && !r._orcamento) return servicoFields.filter(f => f.name !== "motorista_id");
  return [...budgetFields, ...(r?._servico ? [
    { name: "status_servico", label: "Status do serviço", type: "select" as const, options: statusServico },
    { name: "tipo_servico", label: "Tipo de serviço", type: "select" as const, options: tipoServico },
  ] : [])];
}

export function AgendaOrcamentos() {
  const [arquivados, setArquivados] = useState(false);
  const [filtro, setFiltro] = useState<AgendaFiltro>("todos");
  const excluir = useExcluirOrcamento();
  const qc = useQueryClient();
  const clientes = useList("clientes");
  const budgets = useList("orcamentos", "*, clientes(nome), motoristas(nome), veiculos(placa)");
  const services = useList("servicos", "*, clientes(nome), motoristas(nome, telefone, ativo, disponivel), veiculos(modelo, placa)");
  const rows = unirAgendaOrcamentos(budgets.data ?? [], services.data ?? []).map(r => ({ ...r, status_servico: r._servico?.status, tipo_servico: r._servico?.tipo }));
  async function salvar(values: Row, editing: Row | null) {
    const { id, excecao_motorista, excecao_motivo, excecao_confirmada, status_servico, tipo_servico, ...record } = values;
    try {
      if (editing && !editing._orcamento) {
        const { error } = await supabase.from("servicos").update(record).eq("id", editing.id);
        if (error) throw error;
        toast.success("Serviço atualizado");
        return;
      }
      const cliente = clientes.data?.find(c => c.id === record.cliente_id);
      if (record.forma_cobranca === "cliente") record.forma_cobranca = cliente?.condicao_pagamento ?? "entrada_50";
      if (excecao_motorista && !validarPedidoExcecao(String(excecao_motivo ?? ""), excecao_confirmada === "sim")) throw new Error("Informe ao menos 10 caracteres e confirme explicitamente a autorização.");
      if (excecao_motorista) record.motorista_id = null;
      const result = id
        ? await supabase.from("orcamentos").update(record).eq("id", id).select("id").single()
        : await supabase.from("orcamentos").insert(record).select("id").single();
      if (result.error) throw result.error;
      if (editing?._servico && (status_servico !== editing._servico.status || tipo_servico !== editing._servico.tipo)) {
        const { error } = await supabase.from("servicos").update({ status: status_servico, tipo: tipo_servico }).eq("id", editing._servico.id);
        if (error) throw new Error(`Orçamento salvo. Serviço não atualizado: ${error.message}`);
      }
      if (excecao_motorista) {
        const { error } = await supabase.rpc("autorizar_motorista_indisponivel", { _orcamento: result.data.id, _motorista: excecao_motorista, _motivo: String(excecao_motivo).trim() });
        if (error) {
          toast.error(`Orçamento salvo sem motorista. A autorização não foi concluída: ${error.message}. Abra Editar para tentar novamente.`);
          return;
        }
      }
      toast.success(excecao_motorista ? "Orçamento salvo e exceção autorizada e registrada." : "Salvo com sucesso");
    } catch (error) { toast.error(error instanceof Error ? error.message : String((error as { message?: string }).message ?? error)); throw error; }
    finally { void qc.invalidateQueries(); }
  }
  useMotoristaUpdates();
  return <div className="space-y-3">
    <div className="flex flex-wrap gap-2" role="group" aria-label="Filtro de Agenda e Orçamentos">
      {([["todos", "Todos"], ["orcamentos", "Orçamentos"], ["agendados", "Agendados"], ["cancelados", "Cancelados"]] as const).map(([value, label]) => <Button key={value} size="sm" variant={filtro === value ? "default" : "outline"} aria-pressed={filtro === value} onClick={() => setFiltro(value)}>{label}</Button>)}
    </div>
    <div className="flex gap-2" role="group" aria-label="Arquivo de registros">
      <Button size="sm" variant={arquivados ? "outline" : "secondary"} aria-pressed={!arquivados} onClick={() => setArquivados(false)}>Ativos</Button>
      <Button size="sm" variant={arquivados ? "secondary" : "outline"} aria-pressed={arquivados} onClick={() => setArquivados(true)}>Arquivados</Button>
    </div>
    <EntityPage table="orcamentos" title="Agenda e Orçamentos" createLabel="Novo orçamento"
      formTitle={r => r && !r._orcamento ? "Editar serviço" : r ? "Editar orçamento e viagem" : "Novo orçamento"}
      layout="stacked" expandable select="*, clientes(nome), motoristas(nome), veiculos(placa)"
      records={{ data: rows, isLoading: budgets.isLoading || services.isLoading, error: budgets.error ?? services.error }}
      filter={r => filtrarAgendaOrcamentos(r, filtro, arquivados)}
      fields={budgetFields} fieldsForRow={fieldsForRow}
      extraFields={["motorista_id", "excecao_motorista", "excecao_motivo", "excecao_confirmada"]}
      onSave={salvar} canDelete={r => r._orcamento} onDelete={r => void excluir.pedir(r)}
      renderExtra={(v, ed) => <><OrcamentoPreco values={{...v, forma_cobranca: v.forma_cobranca === "cliente" ? clientes.data?.find(c => c.id === v.cliente_id)?.condicao_pagamento ?? "entrada_50" : v.forma_cobranca}} /><MotoristaForm values={v} editing={ed} agenda={Boolean(ed && !ed._orcamento)} /></>}
      renderItem={r => {
        const service = r._servico;
        const status = service ? statusServicoOrcamento(service.id, service.status) : statusOrcamento.find(s => s.value === r.status)?.label ?? r.status;
        return {
          title: `${service?.origem ?? r.origem} → ${service?.destino ?? r.destino}`,
          right: <div className="flex flex-col items-end gap-2"><span>{brl(service?.valor ?? r.valor)}</span><Badge variant={service?.status === "cancelado" || r.status === "cancelado" ? "destructive" : service ? "default" : "secondary"} className="gap-1">{service ? <CalendarDays className="size-3" /> : <FileText className="size-3" />}{status}</Badge></div>,
          summary: `${service?.clientes?.nome ?? r.clientes?.nome ?? "Sem cliente"} · ${dataBR(service?.data_ida ?? r.data_prevista, Boolean(service))} · ${service?.motoristas?.nome ?? r.motoristas?.nome ?? "Sem motorista"}`,
          subtitle: <>
            {service && <section className="space-y-3"><h3 className="font-semibold text-foreground">Serviço · {statusServicoOrcamento(service.id, service.status)}</h3><ViagemDetalhes viagem={service} /></section>}
            {r._orcamento && <>
              <h3 className={service ? "mb-3 mt-4 border-t pt-4 font-semibold text-foreground" : "mb-3 font-semibold text-foreground"}>Orçamento · {statusOrcamento.find(s => s.value === r.status)?.label ?? r.status}</h3>
              <dl className="grid min-w-0 gap-3 sm:grid-cols-2">
                {[
                  ["Cliente / agência", r.clientes?.nome ?? "Sem cliente"],
                  ["Data de saída", dataBR(r.data_prevista)],
                  ["Horário de saída", String(r.horario_saida ?? "").slice(0, 5) || "—"],
                  ["Passageiros", r.passageiros ?? "—"],
                  ["Veículo", r.veiculos?.placa ?? "Não atribuído"],
                  ["Retorno", dataBR(r.data_retorno, true)],
                  ["Distância de ida", r.distancia_ida_km == null ? "Não informada" : `${r.distancia_ida_km} km`],
                  ["Diárias", r.dias_parados ?? 0],
                  ["Observações", r.observacoes ?? "—"],
                ].map(([label, value]) => <div key={String(label)} className="min-w-0 break-words"><dt>{label}</dt><dd className="mt-1 font-medium text-foreground">{value}</dd></div>)}
              </dl>
              <OrcamentoMotorista o={r} /><OrcamentoPagamento o={r} />
            </>}
          </>,
        };
      }} />
    {excluir.dialog}
  </div>;
}
