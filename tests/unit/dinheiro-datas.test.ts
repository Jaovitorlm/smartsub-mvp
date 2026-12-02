import { describe, expect, it } from "vitest";
import { diferencaEmDias, ehDataValida, formatarBR, hojeEmBrasilia, somarDias, somarMeses } from "@/domain/datas";
import { centavosParaCampo, formatarBRL, interpretarValor } from "@/domain/dinheiro";

describe("interpretarValor", () => {
  it.each([
    ["51,90", 5190],
    ["R$ 51,90", 5190],
    ["1.234,56", 123456],
    ["9,9", 990],
    ["51.90", 5190],
    ["7", 700],
  ])("%s → %i centavos", (txt, c) => {
    expect(interpretarValor(txt)).toEqual({ centavos: c, corrigido: false });
  });
  it("corrige trocas típicas do OCR e avisa que corrigiu", () => {
    expect(interpretarValor("35,0O")).toEqual({ centavos: 3500, corrigido: true });
    expect(interpretarValor("l59,90")).toEqual({ centavos: 15990, corrigido: true });
  });
  it.each(["", "abc", "12,345", "1,2,3"])("rejeita %s", (txt) => {
    expect(interpretarValor(txt)).toBeNull();
  });
});

describe("formatação", () => {
  it("formata em reais", () => {
    expect(formatarBRL(5190)).toBe("R$ 51,90");
    expect(formatarBRL(123456)).toBe("R$ 1.234,56");
    expect(centavosParaCampo(5190)).toBe("51,90");
  });
  it("formata data", () => {
    expect(formatarBR("2026-12-02")).toBe("02/12/2026");
  });
});

describe("datas", () => {
  it("valida datas reais", () => {
    expect(ehDataValida("2026-02-28")).toBe(true);
    expect(ehDataValida("2026-02-29")).toBe(false);
    expect(ehDataValida("2026-13-01")).toBe(false);
    expect(ehDataValida("02/12/2026")).toBe(false);
  });
  it("soma meses atravessando o ano", () => {
    expect(somarMeses("2026-11-30", 3)).toBe("2027-02-28");
    expect(somarMeses("2026-12-15", 1)).toBe("2027-01-15");
  });
  it("calcula diferença e soma dias", () => {
    expect(diferencaEmDias("2026-12-30", "2027-01-02")).toBe(3);
    expect(somarDias("2026-12-30", 3)).toBe("2027-01-02");
  });
  it("usa o fuso de Brasília para 'hoje'", () => {
    // 02:00 UTC do dia 3 ainda é dia 2 em Brasília (UTC-3)
    expect(hojeEmBrasilia(new Date("2026-12-03T02:00:00Z"))).toBe("2026-12-02");
  });
});
