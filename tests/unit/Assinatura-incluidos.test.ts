import { describe, expect, it } from "vitest";
import { Assinatura, normalizarIncluidos } from "@/domain/Assinatura";
import { lerIncluidos } from "@/domain/catalogo";
import { ErroDeValidacao } from "@/domain/erros";
import { CalculadoraDePainel } from "@/domain/Painel";

const base = { usuarioId: "u", servicoId: null, nome: "Plano Exemplo", categoriaId: "streaming", valorCentavos: 1900, periodicidade: "mensal" as const, dataInicio: "2026-12-12", antecedenciaAlertaDias: 2 };

describe("Serviços incluídos", () => {
  it("normaliza: tira vazios, espaços e repetidos (sem diferenciar maiúsculas)", () => {
    expect(normalizarIncluidos([" Disney+ ", "", "disney+", "Prime  Video"])).toEqual(["Disney+", "Prime Video"]);
    expect(lerIncluidos("Disney+, Prime Video; ")).toEqual(["Disney+", "Prime Video"]);
  });
  it("guarda os incluídos e valida o limite", () => {
    expect(Assinatura.criar("1", { ...base, incluidos: ["Disney+"] }).incluidos).toEqual(["Disney+"]);
    expect(() => Assinatura.criar("1", { ...base, incluidos: Array.from({ length: 9 }, (_, i) => `S${i}`) })).toThrow(ErroDeValidacao);
  });
  it("incluídos não somam valor no painel", () => {
    const r = new CalculadoraDePainel("2026-12-02").resumir([Assinatura.criar("1", { ...base, incluidos: ["Disney+"] })]);
    expect(r.totalMensal).toBe(1900);
  });
});

describe("Período grátis", () => {
  const gratis = Assinatura.criar("2", { ...base, valorCentavos: 2499, dataInicio: "2027-08-24", periodoGratuito: true });

  it("não entra no total enquanto a primeira cobrança não chega", () => {
    expect(gratis.emPeriodoGratuito("2026-12-02")).toBe(true);
    expect(new CalculadoraDePainel("2026-12-02").resumir([gratis]).totalMensal).toBe(0);
  });
  it("passa a contar a partir da primeira cobrança", () => {
    expect(gratis.emPeriodoGratuito("2027-08-24")).toBe(false);
    expect(new CalculadoraDePainel("2027-08-24").resumir([gratis]).totalMensal).toBe(2499);
  });
  it("o alerta avisa que o período grátis está acabando", () => {
    expect(gratis.mensagemDeAlerta("2027-08-22", "R$ 24,99")).toBe("O período grátis de Plano Exemplo termina em 2 dias e a primeira cobrança é de R$ 24,99. Deseja manter ou cancelar?");
  });
  it("editar pode ligar e desligar o período grátis e trocar os incluídos", () => {
    const a = Assinatura.criar("3", base);
    a.editar({ periodoGratuito: true, incluidos: ["Disney+", " disney+ "] });
    expect(a.periodoGratuito).toBe(true);
    expect(a.incluidos).toEqual(["Disney+"]);
  });
});

describe("agruparExtras", () => {
  it("coloca cada extra logo abaixo da principal, mantendo a ordem do resto", async () => {
    const { agruparExtras } = await import("@/lib/apresentacao");
    const lista = [{ id: "g", extraDe: "p" }, { id: "n", extraDe: null }, { id: "p", extraDe: null }, { id: "x", extraDe: "sumiu" }];
    expect(agruparExtras(lista).map((a) => a.id)).toEqual(["n", "p", "g", "x"]);
  });
});
