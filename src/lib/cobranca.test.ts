import { describe, it, expect } from "vitest";
import { calcCobranca } from "./cobranca";

describe("cobrança de orçamento", () => {
  it("entrada de 50% em R$ 1.000 exige R$ 500 e deixa saldo de R$ 500", () => {
    const c = calcCobranca(1000, "entrada_50", 500);
    expect(c.exigido).toBe(500);
    expect(c.saldo).toBe(500);
    expect(c.status).toBe("parcial");
  });
  it("pagamento integral de R$ 2.000 exige R$ 2.000 e zera o saldo", () => {
    const c = calcCobranca(2000, "integral", 2000);
    expect(c.total).toBe(2000);
    expect(c.recebido).toBe(2000);
    expect(c.exigido).toBe(2000);
    expect(c.saldo).toBe(0);
    expect(c.status).toBe("pago");
  });
});
