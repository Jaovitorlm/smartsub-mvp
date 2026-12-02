import { describe, expect, it } from "vitest";
import { LeitorDeFatura } from "@/domain/LeitorDeFatura";
import { SERVICOS } from "@/infrastructure/catalogoInicial";
import { montarLinhas } from "@/infrastructure/ocr/linhasPdf";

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

describe("Formato Inter: compras com '- R$', pagamento com '+ R$', data '15 de jun. 2026'", () => {
  // Linhas fictícias no formato da fatura do Banco Inter (sem dados reais).
  const TEXTO = [
    "12 de jun. 2026 PAGAMENTO ON LINE - + R$ 1.234,56",
    "15 de jun. 2026 APP *LOJAEXEMPLO - R$ 399,90",
    "24 de jun. 2026 BAR EXEMPLO - R$ 41,00",
    "11 de abr. 2026 VIAGENS EXEMPLO LTDA (Parcela 03 de 06) - R$ 1.606,42",
    "29 de jun. 2026 OPENAI *CHATGPT SUBSCR - R$ 99,90",
    "30 de jun. 2026 IOF INTERNACIONAL - R$ 3,50",
    "11 de jun. 2026 TOTALPASS - R$ 89,90",
    "06 de jun. 2026 DL*UberRides - R$ 9,96",
    "20 de jun. 2026 STREAMEXEMPLO ASSINAT - R$ 19,90",
  ].join("\n");
  const r = new LeitorDeFatura(SERVICOS, "2026-12-02").ler(TEXTO);

  it("entende que o '-' é a compra (convenção da própria fatura) e encontra as assinaturas", () => {
    expect(r.candidatos.map((c) => c.servicoId ?? c.nome)).toEqual(["chatgpt", "totalpass", "Streamexemplo Assinat"]);
    expect(r.candidatos[0]).toMatchObject({ valorCentavos: 9990, valorTexto: "99,90", dataCobranca: "2026-06-29" });
  });
  it("usa o ano escrito na fatura e não deixa '. 2026' na descrição", () => {
    expect(r.candidatos[1].dataCobranca).toBe("2026-06-11");
    expect(r.candidatos[1].descricaoOriginal).toBe("TOTALPASS");
  });
  it("ignora o pagamento (+) e o IOF; parcelas e compras viram avulsos", () => {
    expect(r.totalLancamentos).toBe(9);
    expect(r.avulsos.map((a) => a.descricao)).toEqual(["APP *LOJAEXEMPLO", "BAR EXEMPLO", "VIAGENS EXEMPLO LTDA (Parcela 03 de 06)", "DL*UberRides"]);
  });
  it("na convenção comum (compras sem sinal), o '-' continua sendo crédito/estorno", () => {
    const comum = new LeitorDeFatura(SERVICOS, "2026-12-02").ler("02/11 NETFLIX.COM 51,90\n05/11 SPOTIFY 23,90\n06/11 LOJA 10,00\n07/11 NETFLIX.COM -51,90");
    expect(comum.candidatos.map((c) => c.servicoId)).toEqual(["netflix", "spotify"]);
  });
  it("marca 'C' no fim como crédito", () => {
    const c = new LeitorDeFatura(SERVICOS, "2026-12-02").ler("02/11 NETFLIX.COM 51,90 C\n05/11 SPOTIFY 23,90\n06/11 LOJA 10,00");
    expect(c.candidatos.map((x) => x.servicoId)).toEqual(["spotify"]);
  });
});

describe("montarLinhas (PDF): não quebra palavras divididas pelo kerning", () => {
  it("cola pedaços sem vão e separa os que têm espaço", () => {
    const p = (str: string, x: number, width: number, y = 700) => ({ str, transform: [10, 0, 0, 10, x, y], width });
    const linhas = montarLinhas([p("12 de jun. 2026", 50, 70), p("P", 130, 6), p("AGAMENTO ON LINE", 136, 80), p("+ R$ 10,00", 400, 40), p("TOTALP", 130, 35, 680), p("ASS", 165, 18, 680), p("- R$ 89,90", 400, 40, 680)]);
    expect(linhas).toBe("12 de jun. 2026 PAGAMENTO ON LINE + R$ 10,00\nTOTALPASS - R$ 89,90");
  });
});
