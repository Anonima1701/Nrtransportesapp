import { describe, expect, it } from "vitest";
import { calcularViagem } from "./precificacao";

describe("Preço da viagem NR", () => {
  it("cobra R$6/km sobre ida e volta", () => expect(calcularViagem(100, 0).quilometragem).toBe(1200));
  it("cobra R$700 por dia parado", () => expect(calcularViagem(0, 3).diarias).toBe(2100));
  it("soma km e diárias", () => expect(calcularViagem(100, 2).total).toBe(2600));
  it("calcula 50% de entrada", () => expect(calcularViagem(100, 2).entrada).toBe(1300));
  it("calcula 50% de saldo", () => expect(calcularViagem(100, 2).saldo).toBe(1300));
  it("rejeita diárias fracionadas", () => expect(() => calcularViagem(100, 1.5)).toThrow());
});