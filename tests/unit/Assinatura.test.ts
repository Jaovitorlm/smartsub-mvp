import { describe, expect, it } from "vitest";
import { Assinatura, type NovaAssinatura } from "@/domain/Assinatura";
import { ErroDeValidacao } from "@/domain/erros";

const base: NovaAssinatura = {
  usuarioId: "u1", servicoId: "netflix", nome: "Netflix", categoriaId: "streaming",
  valorCentavos: 5190, periodicidade: "mensal", dataInicio: "2026-10-05", antecedenciaAlertaDias: 2,
};
const criar = (p: Partial<NovaAssinatura> = {}) => Assinatura.criar("a1", { ...base, ...p });

describe("Assinatura — próxima cobrança (UC10, regra de negócio)", () => {
  it("devolve a própria data de início se ela ainda não passou", () => {
    expect(criar({ dataInicio: "2026-12-10" }).proximaCobranca("2026-12-02")).toBe("2026-12-10");
  });
  it("conta a cobrança de hoje como a próxima", () => {
    expect(criar({ dataInicio: "2026-10-02" }).proximaCobranca("2026-12-02")).toBe("2026-12-02");
  });
  it("avança mês a mês na assinatura mensal", () => {
    expect(criar({ dataInicio: "2026-10-05" }).proximaCobranca("2026-12-02")).toBe("2026-12-05");
    expect(criar({ dataInicio: "2026-10-01" }).proximaCobranca("2026-12-02")).toBe("2027-01-01");
  });
  it("mantém o dia 31 e ajusta ao último dia em meses curtos", () => {
    const a = criar({ dataInicio: "2026-01-31" });
    expect(a.proximaCobranca("2026-02-01")).toBe("2026-02-28");
    expect(a.proximaCobranca("2026-03-01")).toBe("2026-03-31");
    expect(a.proximaCobranca("2026-04-01")).toBe("2026-04-30");
  });
  it("trata 29/02 em ano bissexto", () => {
    expect(criar({ dataInicio: "2028-01-29" }).proximaCobranca("2028-02-01")).toBe("2028-02-29");
  });
  it("avança de ano em ano na assinatura anual", () => {
    const a = criar({ periodicidade: "anual", dataInicio: "2025-03-15", valorCentavos: 59900 });
    expect(a.proximaCobranca("2026-12-02")).toBe("2027-03-15");
    expect(a.proximaCobranca("2026-03-15")).toBe("2026-03-15");
  });
  it("calcula os dias até a cobrança", () => {
    expect(criar({ dataInicio: "2026-11-04" }).diasAteCobranca("2026-12-02")).toBe(2);
  });
});

describe("Assinatura — custos (US04)", () => {
  it("mensal: custo anual é 12 vezes o valor", () => {
    const a = criar({ valorCentavos: 5190 });
    expect(a.custoMensal()).toBe(5190);
    expect(a.custoAnual()).toBe(62280);
  });
  it("anual: custo mensal é o valor dividido por 12", () => {
    const a = criar({ periodicidade: "anual", valorCentavos: 12000 });
    expect(a.custoMensal()).toBe(1000);
    expect(a.custoAnual()).toBe(12000);
  });
});

describe("Assinatura — alerta de renovação (US05)", () => {
  it("alerta quando faltam 2 dias e a antecedência é 48 h", () => {
    expect(criar({ dataInicio: "2026-12-04" }).deveAlertar("2026-12-02")).toBe(true);
  });
  it("não alerta quando faltam 3 dias e a antecedência é 48 h", () => {
    expect(criar({ dataInicio: "2026-12-05" }).deveAlertar("2026-12-02")).toBe(false);
  });
  it("respeita antecedência de 7 dias", () => {
    expect(criar({ dataInicio: "2026-12-09", antecedenciaAlertaDias: 7 }).deveAlertar("2026-12-02")).toBe(true);
  });
  it("não alerta assinatura encerrada", () => {
    const a = criar({ dataInicio: "2026-12-03" });
    a.encerrarAcompanhamento("2026-12-02");
    expect(a.deveAlertar("2026-12-02")).toBe(false);
  });
  it("monta a mensagem com serviço, valor e pergunta", () => {
    const msg = criar({ dataInicio: "2026-12-04" }).mensagemDeAlerta("2026-12-02", "R$ 51,90");
    expect(msg).toBe("Netflix renova em 2 dias (R$ 51,90). Deseja manter ou cancelar?");
    expect(criar({ dataInicio: "2026-12-03" }).mensagemDeAlerta("2026-12-02", "R$ 51,90")).toContain("renova amanhã");
    expect(criar({ dataInicio: "2026-12-02" }).mensagemDeAlerta("2026-12-02", "R$ 51,90")).toContain("renova hoje");
  });
});

describe("Assinatura — validação (UC03 3a)", () => {
  it.each([
    [{ nome: " " }, "nome"],
    [{ valorCentavos: 0 }, "valor"],
    [{ valorCentavos: -100 }, "valor"],
    [{ dataInicio: "2026-02-30" }, "dataInicio"],
    [{ antecedenciaAlertaDias: 5 }, "antecedencia"],
    [{ periodicidade: "semanal" as never }, "periodicidade"],
    [{ categoriaId: "" }, "categoria"],
  ])("rejeita %o", (p, campo) => {
    try {
      criar(p);
      expect.unreachable();
    } catch (e) {
      expect(e).toBeInstanceOf(ErroDeValidacao);
      expect((e as ErroDeValidacao).campo).toBe(campo);
    }
  });
  it("remove espaços do nome", () => {
    expect(criar({ nome: "  Netflix  " }).nome).toBe("Netflix");
  });
});

describe("Assinatura — ciclo de vida (UC06, UC07, US06)", () => {
  it("edita e revalida, desfazendo se inválido", () => {
    const a = criar();
    a.editar({ valorCentavos: 5990 });
    expect(a.valorCentavos).toBe(5990);
    expect(() => a.editar({ valorCentavos: 0 })).toThrow(ErroDeValidacao);
    expect(a.valorCentavos).toBe(5990);
  });
  it("encerra acompanhamento e não permite editar depois", () => {
    const a = criar();
    a.encerrarAcompanhamento("2026-12-02");
    expect(a.situacao).toBe("encerrada");
    expect(a.encerradaEm).toBe("2026-12-02");
    expect(() => a.editar({ nome: "X" })).toThrow(ErroDeValidacao);
    expect(() => a.encerrarAcompanhamento("2026-12-02")).toThrow(ErroDeValidacao);
  });
  it("marca como cancelada", () => {
    const a = criar();
    a.marcarComoCancelada("2026-12-02");
    expect(a.situacao).toBe("cancelada");
    expect(() => a.marcarComoCancelada("2026-12-02")).toThrow(ErroDeValidacao);
  });
});
