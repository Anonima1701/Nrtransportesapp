import { expect, it } from "vitest";
import { calcularIndicadores } from "./indicadores";
it("não conta pagamentos pendentes como recebidos", () => expect(calcularIndicadores([], [], [{ status: "pendente", valor: 500 }, { status: "pago", valor: 100 }], []).totalRecebido).toBe(100));
it("não conta pagamentos estornados como recebidos", () => expect(calcularIndicadores([], [], [{ status: "estornado", valor: 888 }, { status: "pago", valor: 100 }], []).totalRecebido).toBe(100));
it("viagens canceladas não são concluídas", () => expect(calcularIndicadores([{ status: "cancelado" }, { status: "concluido" }], [], [], []).concluidas).toHaveLength(1));
it("não duplica saldo de orçamento e viagem vinculada", () => expect(calcularIndicadores([{ id: "s", orcamento_id: "o", valor: 1000 }], [{ id: "o", status: "aceito", valor: 1000 }], [{ orcamento_id: "o", status: "pago", valor: 500 }], []).totalPendente).toBe(500));
it("filtra valores pelo período", () => expect(calcularIndicadores([], [], [{ data: "2026-11-01", status: "pago", valor: 100 }, { data: "2026-10-01", status: "pago", valor: 200 }], [], "2026-11-01", "2026-11-30").totalRecebido).toBe(100));
it("soma custos registrados de manutenção", () => expect(calcularIndicadores([], [], [], [{ custo: 100 }, { custo: 350 }]).custoManutencao).toBe(450));