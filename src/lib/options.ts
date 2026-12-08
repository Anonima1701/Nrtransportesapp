const o = (...v: [string, string][]) => v.map(([value, label]) => ({ value, label }));

export const statusServico = o(["agendado", "Agendado"], ["confirmado", "Confirmado"], ["em_andamento", "Em andamento"], ["concluido", "Concluído"], ["cancelado", "Cancelado"]);
export const tipoServico = o(["turismo", "Turismo"], ["fretamento", "Fretamento"], ["transfer", "Transfer"], ["excursao", "Excursão"]);
// "aceito" is set only via the Aceitar buttons (backend aceitar_orcamento), never by the select.
export const statusOrcamento = o(["rascunho", "Rascunho"], ["pendente", "Pendente"], ["enviado", "Enviado"], ["aguardando_confirmacao", "Aguardando confirmação"], ["aceito", "Aceito"], ["recusado", "Recusado"], ["expirado", "Expirado"], ["cancelado", "Cancelado"], ["arquivado", "Arquivado"]);
// Status bar of Orçamentos: only these three; arquivado/cancelado are set via the delete dialog.
export const statusOrcamentoBarra = o(["rascunho", "Rascunho"], ["aguardando_confirmacao", "Aguardando Confirmação"], ["aceito", "Aceito"]);
export const formaCobranca = o(["entrada_50", "Entrada de 50%"], ["integral", "Pagamento integral (100%)"], ["pos_viagem", "Pagamento após a viagem"]);
export const formasPagamento = o(["pix", "PIX"], ["dinheiro", "Dinheiro"], ["cartao", "Cartão"], ["transferencia", "Transferência"], ["boleto", "Boleto"]);
export const statusPagamento = o(["pendente", "Pendente"], ["pago", "Pago"], ["atrasado", "Atrasado"]);
export const tipoVeiculo = o(["van", "Van"], ["micro", "Micro-ônibus"], ["onibus", "Ônibus"], ["4x4", "Caminhonete 4x4"], ["carro", "Carro"]);
export const statusVeiculo = o(["disponivel", "Disponível"], ["em_viagem", "Em viagem"], ["manutencao", "Em manutenção"]);
export const tipoManutencao = o(["preventiva", "Preventiva"], ["corretiva", "Corretiva"], ["revisao", "Revisão"], ["pneus", "Pneus"], ["documentacao", "Documentação"]);
export const statusManutencao = o(["agendada", "Agendada"], ["realizada", "Realizada"]);
export const tipoCliente = o(["pessoa", "Pessoa física"], ["agencia", "Agência"], ["empresa", "Empresa"]);
