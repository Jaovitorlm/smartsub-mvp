import { describe, expect, it } from "vitest";
import { Assinatura, type NovaAssinatura } from "@/domain/Assinatura";
import { ValidadorDeServico } from "@/domain/catalogo";
import { ErroDeValidacao } from "@/domain/erros";
import { CalculadoraDePainel } from "@/domain/Painel";
import { RegrasDeConta } from "@/domain/Usuario";

let n = 0;
const a = (p: Partial<NovaAssinatura>) =>
  Assinatura.criar(`a${++n}`, { usuarioId: "u1", servicoId: null, nome: "X", categoriaId: "outros", valorCentavos: 1000, periodicidade: "mensal", dataInicio: "2026-12-10", antecedenciaAlertaDias: 2, ...p });

describe("CalculadoraDePainel (US04 / UC08)", () => {
  const hoje = "2026-12-02";
  const calc = new CalculadoraDePainel(hoje);
  const netflix = a({ nome: "Netflix", categoriaId: "streaming", valorCentavos: 5190, dataInicio: "2026-12-05" });
  const spotify = a({ nome: "Spotify", categoriaId: "musica", valorCentavos: 2390, dataInicio: "2026-12-03" });
  const anual = a({ nome: "Antivírus", categoriaId: "produtividade", valorCentavos: 12000, periodicidade: "anual", dataInicio: "2027-03-01" });
  const disney = a({ nome: "Disney+", categoriaId: "streaming", valorCentavos: 4990, dataInicio: "2026-12-20" });
  const cancelada = a({ nome: "Globoplay", valorCentavos: 3990 });
  cancelada.marcarComoCancelada(hoje);

  const r = calc.resumir([netflix, spotify, anual, disney, cancelada]);

  it("soma o total mensal e anual só das ativas", () => {
    expect(r.quantidadeAtivas).toBe(4);
    expect(r.totalMensal).toBe(5190 + 2390 + 1000 + 4990);
    expect(r.totalAnual).toBe((5190 + 2390 + 4990) * 12 + 12000);
  });
  it("agrupa por categoria, da maior para a menor, com percentual", () => {
    expect(r.porCategoria[0]).toMatchObject({ categoriaId: "streaming", totalMensal: 10180 });
    expect(r.porCategoria.reduce((s, c) => s + c.totalMensal, 0)).toBe(r.totalMensal);
    expect(r.porCategoria[0].percentual).toBe(75);
  });
  it("soma as cobranças dos próximos 7 dias", () => {
    expect(r.proximos7Dias).toBe(5190 + 2390);
  });
  it("calcula a economia anual das canceladas pelo app", () => {
    expect(r.economiaAnual).toBe(3990 * 12);
  });
  it("ordena por vencimento, valor e ordem alfabética", () => {
    const l = [netflix, spotify, anual, disney];
    expect(calc.ordenar(l, "vencimento").map((x) => x.nome)).toEqual(["Spotify", "Netflix", "Disney+", "Antivírus"]);
    expect(calc.ordenar(l, "valor").map((x) => x.nome)).toEqual(["Netflix", "Disney+", "Spotify", "Antivírus"]);
    expect(calc.ordenar(l, "alfabetica").map((x) => x.nome)).toEqual(["Antivírus", "Disney+", "Netflix", "Spotify"]);
  });
  it("lista alertas pendentes", () => {
    expect(calc.alertasPendentes([netflix, spotify, disney]).map((x) => x.nome)).toEqual(["Spotify"]);
  });
  it("lista cobranças do mês para o calendário", () => {
    const dez = calc.cobrancasNoMes([netflix, spotify, anual, disney], 2026, 12);
    expect(dez.map((c) => [c.data, c.assinatura.nome])).toEqual([["2026-12-03", "Spotify"], ["2026-12-05", "Netflix"], ["2026-12-20", "Disney+"]]);
    expect(calc.cobrancasNoMes([anual], 2027, 3).map((c) => c.data)).toEqual(["2027-03-01"]);
  });
  it("painel vazio não divide por zero", () => {
    expect(calc.resumir([])).toMatchObject({ totalMensal: 0, porCategoria: [] });
  });
});

describe("RegrasDeConta (UC01)", () => {
  it("exige senha com 8+ caracteres, letras e números", () => {
    expect(() => RegrasDeConta.validarSenha("abc123")).toThrow(ErroDeValidacao);
    expect(() => RegrasDeConta.validarSenha("abcdefgh")).toThrow(ErroDeValidacao);
    expect(() => RegrasDeConta.validarSenha("abcdefg1")).not.toThrow();
  });
  it("exige e-mail válido e consentimento", () => {
    expect(() => RegrasDeConta.validarEmail("joao@")).toThrow(ErroDeValidacao);
    expect(() => RegrasDeConta.validarEmail("joao@ufu.br")).not.toThrow();
    expect(() => RegrasDeConta.exigirConsentimento(false)).toThrow(/termos/);
  });
  it("valida preferências", () => {
    expect(() => RegrasDeConta.validarPreferencias({ antecedenciaAlertaDias: 4 })).toThrow(ErroDeValidacao);
    expect(() => RegrasDeConta.validarPreferencias({ nome: "J" })).toThrow(ErroDeValidacao);
  });
});

describe("ValidadorDeServico (UC14)", () => {
  const ok = { nome: "Netflix", categoriaId: "streaming", urlCancelamento: "https://netflix.com/cancel", passosCancelamento: [] };
  it("aceita link https", () => expect(() => ValidadorDeServico.validar(ok)).not.toThrow());
  it("rejeita link inválido ou sem https", () => {
    expect(() => ValidadorDeServico.validar({ ...ok, urlCancelamento: "netflix" })).toThrow(/URL válida/);
    expect(() => ValidadorDeServico.validar({ ...ok, urlCancelamento: "http://netflix.com" })).toThrow(/https/);
  });
  it("exige link ou passos", () => {
    expect(() => ValidadorDeServico.validar({ ...ok, urlCancelamento: null })).toThrow(/pelo menos um passo/);
    expect(() => ValidadorDeServico.validar({ ...ok, urlCancelamento: null, passosCancelamento: ["Abra o app"] })).not.toThrow();
  });
});

describe("ValidadorDeServico: logo (uso referencial e privacidade)", () => {
  const base = { nome: "Netflix", categoriaId: "streaming", urlCancelamento: "https://www.netflix.com/cancelplan", passosCancelamento: [] };
  it("aceita logo servido pelo próprio app ou ausente", () => {
    expect(() => ValidadorDeServico.validar({ ...base, logo: "/logos/netflix.png" })).not.toThrow();
    expect(() => ValidadorDeServico.validar({ ...base, logo: null })).not.toThrow();
  });
  it("recusa imagem de outro domínio (vazaria o IP do usuário) e caminhos fora de /logos", () => {
    for (const logo of ["https://cdn.exemplo.com/n.png", "//cdn.exemplo.com/n.png", "/logos/../segredo.png", "/outra/n.png", "javascript:alert(1)"]) {
      expect(() => ValidadorDeServico.validar({ ...base, logo })).toThrow(/pasta \/logos/);
    }
  });
});
