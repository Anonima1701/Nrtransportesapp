# Offline operation

# Agenda e Orçamentos unificados
- [x] Unificar navegação e cartões vinculados, preservando os endereços antigos.
- [x] Manter criação, edição, recebimentos, cancelamento e registros anteriores sem orçamento.
- [x] Testar filtros, fluxo completo com registro temporário e apresentação no computador/celular.

# Validação geral
- [ ] Validar orçamento, recebimentos, Agenda, cadastros, indicadores e proteções com dados temporários.
- [ ] Conferir telas e navegação no computador e celular; corrigir apenas problemas reproduzidos.
- [ ] Remover registros temporários e apresentar resultados aprovados, reprovados e pendentes.

# Reorganização visual e funcional
- [ ] Simplificar cadastros e criar cartões expansíveis em Orçamentos e Agenda.
- [ ] Adicionar cálculo por km/diárias e vínculo de veículo preservando valores antigos.
- [ ] Sincronizar dados de orçamento/viagem e impedir duplicação.
- [ ] Histórico automático e indicadores reais com período e detalhes.
- [ ] Testar cálculos, sincronização, regras financeiras e telas no celular/computador.

# Complemento da Etapa 2
- [x] Sincronizar motorista da Agenda com o orçamento na mesma operação.
- [x] Mostrar disponibilidade na seleção da Agenda.
- [x] Criar orçamento sem atribuição inválida e registrar exceção explícita.
- [x] Executar testes funcionais isolados e regressões financeiras.

# Disponibilidade do motorista nos orçamentos
- [x] Associar motorista opcional e retorno ao orçamento; validar disponibilidade, permissões e conflitos no banco.
- [x] Mostrar seleção, situação atual e conflitos nos formulários e cards, atualizando automaticamente.
- [ ] Testar ausência de motorista, disponível, indisponível, conflitos, mudança de status e confirmação com nova verificação.

# Layout de Orçamentos
- [x] Reorganizar cards e resumo financeiro sem alterar registros ou lógica.
- [x] Conferir os dois cenários financeiros e o layout no computador e celular (testes de cálculo e exemplos temporários no navegador; conta real sem registros).

- [ ] Add guarded production-only offline application caching — deferred outside the current layout-only request.
- [ ] Persist account-scoped records and changes, then synchronize on reconnection — deferred outside the current layout-only request.
- [ ] Preserve existing sign-in security and show connection/synchronization status — deferred outside the current layout-only request.
- [ ] Test offline records, reconnection and preview safety; document publication-only verification limitations — depends on the deferred offline implementation.
# Documento "Parte 2" (estrutura completa)
- [x] Orçamento: entrada 50% / integral, recebimento e agendamento automático
- [ ] Restante da Parte 2 (perfis, permissões por cargo, campos extras) — aguardando o usuário

# Correções funcionais (orçamento → agenda → pagamentos)
- [x] Barra de status com Rascunho / Aguardando Confirmação / Aceito.
- [x] Viagem criada na Agenda ao aceitar, sem duplicidade; edições sincronizadas.
- [x] Pagamentos selecionam orçamento existente e registram recebimento nele.
- [x] Relatórios unificado ao Dashboard.
- [ ] Remover registros temporários VALIDACAO_NR_20261109 da validação anterior — aguardando confirmação do usuário.
