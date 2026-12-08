import { describe, expect, it } from "vitest";
import { filtrarAgendaOrcamentos, unirAgendaOrcamentos } from "./agendaOrcamentos";

describe("Agenda e Orçamentos", () => {
  const rows = unirAgendaOrcamentos([
    { id: "rascunho", status: "rascunho" },
    { id: "aceito", status: "aceito" },
    { id: "cancelado", status: "cancelado" },
    { id: "arquivo", status: "arquivado" },
  ], [
    { id: "viagem", orcamento_id: "aceito", status: "agendado" },
    { id: "cancelada", orcamento_id: "cancelado", status: "cancelado" },
    { id: "anterior", status: "confirmado" },
  ]);
  it("shows one card for each budget and linked service without recreating either", () => {
    expect(rows).toHaveLength(5);
    expect(rows.find(r => r.id === "aceito")?._servico.id).toBe("viagem");
    expect(rows.filter(r => r.id === "viagem")).toHaveLength(0);
  });
  it("keeps existing services without a budget", () => {
    expect(rows.find(r => r.id === "anterior")?._orcamento).toBe(false);
  });
  it("Todos includes cancellations but keeps archived records out of the routine", () => {
    expect(rows.filter(r => filtrarAgendaOrcamentos(r, "todos")).map(r => r.id).sort()).toEqual(["aceito", "anterior", "cancelado", "rascunho"]);
    expect(rows.filter(r => filtrarAgendaOrcamentos(r, "todos", true)).map(r => r.id)).toEqual(["arquivo"]);
  });
  it("Orçamentos shows only budgets without a scheduled or cancelled service", () => {
    expect(rows.filter(r => filtrarAgendaOrcamentos(r, "orcamentos")).map(r => r.id)).toEqual(["rascunho"]);
  });
  it("Agendados includes linked and legacy active trips", () => {
    expect(rows.filter(r => filtrarAgendaOrcamentos(r, "agendados")).map(r => r.id).sort()).toEqual(["aceito", "anterior"]);
  });
  it("Cancelados recognizes the linked service cancellation", () => {
    expect(rows.filter(r => filtrarAgendaOrcamentos(r, "cancelados")).map(r => r.id)).toEqual(["cancelado"]);
    expect(filtrarAgendaOrcamentos({ status: "aceito", _servico: { status: "cancelado" } }, "cancelados")).toBe(true);
  });
  it("completed trips remain in Todos, not Agendados", () => {
    const r = { status: "aceito", _servico: { status: "concluido" } };
    expect(filtrarAgendaOrcamentos(r, "todos")).toBe(true);
    expect(filtrarAgendaOrcamentos(r, "agendados")).toBe(false);
  });
});