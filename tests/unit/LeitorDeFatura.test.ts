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
    expect(r.possiveis).toHaveLength(0);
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

describe("Lojas de apps e várias faturas", () => {
  const leitor = new LeitorDeFatura(SERVICOS, "2026-12-02");

  it("reconhece cobrança pela Google Play e pela Apple e mostra o serviço e a loja", () => {
    const r = leitor.ler("28/11 GOOGLE *Claude 110,00\n05/11 APPLE.COM/BILL 14,90\n06/11 GOOGLE *Jogoexemplo 9,90\n07/11 PADARIA EXEMPLO 12,00");
    // Claude está no catálogo: reconhecido mesmo cobrado pela Google Play.
    expect(r.candidatos[0]).toMatchObject({ servicoId: "claude", valorCentavos: 11000, dataCobranca: "2026-11-28" });
    // APPLE.COM/BILL é ambíguo (pode ser qualquer app): sugere iCloud+ e pede para conferir.
    expect(r.candidatos[1]).toMatchObject({ servicoId: "icloud" });
    expect(r.candidatos[1].avisos).toContain("conferir_servico");
    // App fora do catálogo cobrado pela loja: mostra o nome e a loja.
    expect(r.candidatos[2]).toMatchObject({ nome: "Jogoexemplo (Google Play)", motivo: "loja", servicoId: null });
  });

  it("acha serviço fora do catálogo que se repete com o mesmo valor em faturas diferentes", () => {
    const r = leitor.lerVarias([
      "10/09 SERVICOEXEMPLO BR 29,90\n11/09 PADARIA EXEMPLO 12,00",
      "10/10 SERVICOEXEMPLO BR 29,90\n15/10 PADARIA EXEMPLO 8,50",
      "10/11 SERVICOEXEMPLO BR 29,90",
    ]);
    const c = r.candidatos.find((x) => x.motivo === "recorrente");
    expect(c).toMatchObject({ ocorrencias: 3, valorCentavos: 2990, dataCobranca: "2026-11-10" });
    expect(r.faturas).toBe(3);
  });

  it("a mesma fatura enviada duas vezes não vira recorrência", () => {
    const f = "10/11 SERVICOEXEMPLO BR 29,90\n11/11 IFOOD *RESTAURANTE 58,40";
    const r = leitor.lerVarias([f, f]);
    expect(r.faturas).toBe(1);
    expect(r.candidatos.filter((x) => x.motivo === "recorrente")).toHaveLength(0);
  });

  it("iFood, Uber e Mercado Livre todo mês não são assinatura", () => {
    const r = leitor.lerVarias(["11/10 IFOOD *SABOR 58,40\n07/10 UBER *TRIP 17,25\n15/10 MERCADOLIVRE*PRODUTOS 89,90", "11/11 IFOOD *SABOR 58,40\n07/11 UBER *TRIP 17,25\n15/11 MERCADOLIVRE*PRODUTOS 89,90"]);
    expect(r.candidatos).toHaveLength(0);
  });

  it("valores muito diferentes entre meses não contam como recorrência", () => {
    const r = leitor.lerVarias(["10/09 OFICINA EXEMPLO 120,00", "10/10 OFICINA EXEMPLO 480,00"]);
    expect(r.candidatos.filter((x) => x.motivo === "recorrente")).toHaveLength(0);
  });

  it("junta o mesmo serviço do catálogo em várias faturas e fica com a cobrança mais recente", () => {
    const r = leitor.lerVarias(["02/10 NETFLIX.COM 51,90", "02/11 NETFLIX.COM 55,90"]);
    expect(r.candidatos).toHaveLength(1);
    expect(r.candidatos[0]).toMatchObject({ ocorrencias: 2, valorCentavos: 5590, dataCobranca: "2026-11-02" });
  });

  it("reconhece Meli+ e Canais Globo", () => {
    const r = leitor.ler("12/11 MERCADOLIVRE MELI+ 19,00\n01/11 AMAZON CHANNELS GLOBO 29,90");
    expect(r.candidatos.map((c) => c.servicoId)).toEqual(["melimais", "canaisglobo"]);
  });

  it("pega o plano anual no mês em que ele aparece", () => {
    const r = leitor.lerVarias(["02/10 PADARIA EXEMPLO 12,00", "04/11 AMAZON PRIME 166,80"]);
    expect(r.candidatos.map((c) => c.servicoId)).toContain("prime");
  });

  it("serviço digital desconhecido vai para 'Pode ser assinatura?', não para as assinaturas", () => {
    const r = leitor.ler("05/11 EXEMPLOFLIX PLAY 24,90\n06/11 PADARIA EXEMPLO 12,00");
    expect(r.candidatos).toHaveLength(0);
    expect(r.possiveis.map((p) => [p.descricaoOriginal, p.motivo])).toEqual([["EXEMPLOFLIX PLAY", "possivel"]]);
  });

  it("não sugere compra cara, parcela nem comércio com palavras coladas", () => {
    const r = leitor.ler("01/11 APP *LOJAEXEMPLO 399,90\n02/11 NOSSOMERCADINHO 8,99\n03/11 AUTOPOSTOEXEMPLO6 50,00\n04/11 MP *CURSOEXEMPLO APP (Parcela 01 de 11) 36,90");
    expect(r.possiveis).toHaveLength(0);
  });

  it("não sugere mercado, transporte e restaurante como 'Pode ser assinatura?'", () => {
    const r = leitor.ler("01/11 UBER TRIP 19,90\n02/11 SUPERMERCADO EXEMPLO 99,90\n03/11 RESTAURANTE EXEMPLO 49,90");
    expect(r.possiveis).toHaveLength(0);
  });
});
