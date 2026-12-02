import { describe, expect, it } from "vitest";
import { LeitorDeFatura } from "@/domain/LeitorDeFatura";
import { SERVICOS } from "@/infrastructure/catalogoInicial";

const leitor = new LeitorDeFatura(SERVICOS, "2026-12-02");

// Mesma fatura de exemplo do protótipo, como sairia do OCR.
const FATURA = `
BANCO EXEMPLO - FATURA DO CARTAO
Final 4821   Fechamento 03/12
02/11 NETFLIX.COM 51,90
04/11 IFOOD *SABOR DA TERRA 58,40
05/11 GOOGLE *YouTubePremium 26,90
07/11 UBER *TRIP HELP.UBER 17,25
08/11 CANVA* 04231-PRO 35,0O
12/11 PAG*SMARTFIT UBERLANDIA 159,90
15/11 MERCADOLIVRE*3PRODUTOS 89,90
18/11 APPLE.COM/BILL 5,90
20/11 MAGAZINE LUIZA 02/10 120,00
25/11 PAGAMENTO RECEBIDO -445,15
TOTAL 445,15
`;

describe("LeitorDeFatura.extrairLancamentos", () => {
  it("extrai data, descrição e valor de cada linha de lançamento", () => {
    const l = leitor.extrairLancamentos(FATURA);
    expect(l.find((x) => x.descricao === "NETFLIX.COM")).toMatchObject({ dia: 2, mes: 11, valorCentavos: 5190 });
    expect(l.find((x) => x.descricao.startsWith("PAG*SMARTFIT"))).toMatchObject({ dia: 12, valorCentavos: 15990 });
  });
  it("aceita data por extenso (02 NOV)", () => {
    const [l] = leitor.extrairLancamentos("02 NOV SPOTIFY P1234 R$ 23,90");
    expect(l).toMatchObject({ dia: 2, mes: 11, descricao: "SPOTIFY P1234", valorCentavos: 2390 });
  });
  it("ignora linhas sem data ou sem valor", () => {
    expect(leitor.extrairLancamentos("Fechamento 03/12\nTOTAL DA FATURA")).toHaveLength(0);
  });
});

describe("LeitorDeFatura.ler (US03)", () => {
  const r = leitor.ler(FATURA);
  const porServico = (id: string) => r.candidatos.find((c) => c.servicoId === id);

  it("identifica as assinaturas do catálogo", () => {
    expect(r.candidatos.map((c) => c.servicoId)).toEqual(["netflix", "youtube", "canva", "smartfit", "icloud"]);
  });
  it("ignora compras avulsas e parceladas", () => {
    const avulsas = r.avulsos.map((a) => a.descricao);
    expect(avulsas).toEqual(expect.arrayContaining(["IFOOD *SABOR DA TERRA", "UBER *TRIP HELP.UBER", "MERCADOLIVRE*3PRODUTOS", "MAGAZINE LUIZA 02/10"]));
  });
  it("ignora pagamento e total", () => {
    expect(r.candidatos.some((c) => /PAGAMENTO|TOTAL/.test(c.descricaoOriginal))).toBe(false);
  });
  it("pede conferência do valor quando o OCR precisou corrigir (35,0O)", () => {
    expect(porServico("canva")).toMatchObject({ valorCentavos: null, avisos: ["conferir_valor"] });
  });
  it("pede conferência do serviço quando a descrição é ambígua (APPLE.COM/BILL)", () => {
    expect(porServico("icloud")?.avisos).toContain("conferir_servico");
  });
  it("infere a data completa da cobrança", () => {
    expect(porServico("netflix")?.dataCobranca).toBe("2026-11-02");
  });
  it("mês posterior ao atual é do ano anterior", () => {
    const [c] = new LeitorDeFatura(SERVICOS, "2026-01-10").ler("28/12 NETFLIX.COM 51,90").candidatos;
    expect(c.dataCobranca).toBe("2025-12-28");
  });
  it("sugere como assinatura lançamento desconhecido com palavra de recorrência", () => {
    const [c] = leitor.ler("10/11 ACADEMIA BOA FORMA MENSALIDADE 99,90").candidatos;
    expect(c).toMatchObject({ servicoId: null, categoriaId: "outros", valorCentavos: 9990, avisos: ["conferir_servico"] });
    expect(c.nome).toBe("Academia Boa Forma Mensalidade");
  });
  it("não duplica a mesma assinatura que aparece duas vezes", () => {
    expect(leitor.ler("02/11 NETFLIX.COM 51,90\n03/11 NETFLIX.COM 51,90").candidatos).toHaveLength(1);
  });
});
