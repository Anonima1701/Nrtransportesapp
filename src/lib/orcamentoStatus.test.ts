import { expect, it } from "vitest";
import { podeAceitarOrcamento, statusServicoOrcamento } from "./orcamentoStatus";

it("orçamento arquivado não pode ser reaceito pelos controles financeiros", () => {
  expect(podeAceitarOrcamento("arquivado")).toBe(false);
  expect(podeAceitarOrcamento("rascunho")).toBe(true);
});

it("viagem cancelada não aparece como agendada no orçamento", () => {
  expect(statusServicoOrcamento("viagem", "cancelado")).toBe("Cancelado");
  expect(statusServicoOrcamento("viagem", "agendado")).toBe("Agendado");
});