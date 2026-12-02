import { describe, expect, it } from "vitest";
import { abaVizinha, indiceDaAba } from "@/lib/abas";

describe("Abas: arrastar e sentido da transição", () => {
  it("arrastar avança Início → Calendário → Relatórios → Perfil, pulando Adicionar", () => {
    expect(abaVizinha("/", 1)).toBe("/calendario");
    expect(abaVizinha("/calendario", 1)).toBe("/relatorios");
    expect(abaVizinha("/relatorios", 1)).toBe("/perfil");
    expect(abaVizinha("/relatorios", -1)).toBe("/calendario");
  });

  it("não passa das pontas", () => {
    expect(abaVizinha("/", -1)).toBeNull();
    expect(abaVizinha("/perfil", 1)).toBeNull();
  });

  it("fora das telas raiz das abas o arrasto não troca de tela", () => {
    expect(abaVizinha("/adicionar", 1)).toBeNull();
    expect(abaVizinha("/assinaturas/abc", 1)).toBeNull();
    expect(abaVizinha("/calendario/x", 1)).toBeNull();
  });

  it("identifica a aba de telas internas para o sentido da animação", () => {
    expect(indiceDaAba("/")).toBe(0);
    expect(indiceDaAba("/adicionar/fatura")).toBe(2);
    expect(indiceDaAba("/relatorios")).toBe(3);
    expect(indiceDaAba("/assinaturas/abc")).toBe(-1);
    expect(indiceDaAba("/calendariox")).toBe(-1);
  });
});
