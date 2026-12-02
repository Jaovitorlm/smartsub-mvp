import type { Servico } from "./catalogo";
import { type DataISO, diasNoMes, paraISO } from "./datas";
import { type Centavos, interpretarValor } from "./dinheiro";

/**
 * Interpreta o TEXTO de uma fatura de cartão (vindo do OCR de uma foto ou da camada de texto de um PDF)
 * e separa o que parece assinatura do que é compra avulsa (US03 / UC04 passos 2 e 3).
 * Não faz OCR: recebe texto. Isso deixa a regra testável sem imagem.
 */

export interface Lancamento {
  linha: number;
  dia: number;
  mes: number | null;
  /** Ano, quando a fatura informa (ex.: "15 de jun. 2026"). Senão é inferido. */
  ano?: number | null;
  descricao: string;
  /** Sinal que a fatura colocou antes do valor ("-", "+" ou nenhum) e se veio marcado com C (crédito). */
  sinal?: "-" | "+" | "";
  marcadoCredito?: boolean;
  valorTexto: string;
  valorCentavos: Centavos | null;
  valorCorrigido: boolean;
}

export type AvisoCandidato = "conferir_valor" | "conferir_servico" | "conferir_data";
/**
 * Por que o item foi sugerido: está no catálogo; tem palavra de assinatura; é cobrança de loja de apps
 * (Google Play / Apple); repete em várias faturas com o mesmo valor; ou só "pode ser" (o usuário decide).
 */
export type MotivoCandidato = "catalogo" | "palavra" | "loja" | "recorrente" | "possivel";

export interface CandidatoAssinatura {
  chave: string;
  descricaoOriginal: string;
  servicoId: string | null;
  nome: string;
  categoriaId: string;
  valorCentavos: Centavos | null;
  valorTexto: string;
  dataCobranca: DataISO | null;
  avisos: AvisoCandidato[];
  motivo: MotivoCandidato;
  /** Em quantas faturas apareceu (quando o usuário envia várias). */
  ocorrencias: number;
}

export interface ResultadoLeitura {
  candidatos: CandidatoAssinatura[];
  /** "Pode ser assinatura?": compras com cara de cobrança recorrente. Vêm desmarcadas; o usuário decide. */
  possiveis: CandidatoAssinatura[];
  avulsos: Lancamento[];
  totalLancamentos: number;
  faturas: number;
}

type LancamentoDaFatura = Lancamento & { fatura: number; ordem: number };

const MESES: Record<string, number> = { JAN: 1, FEV: 2, MAR: 3, ABR: 4, MAI: 5, JUN: 6, JUL: 7, AGO: 8, SET: 9, OUT: 10, NOV: 11, DEZ: 12 };
// Valor no fim da linha, tolerando as trocas comuns do OCR (O por 0, l por 1).
// Aceita sinal antes ("- R$ 10,00", "+ R$ 10,00") e C/D depois ("10,00 C").
const RE_VALOR = /([-+]?)\s*((?:R\$\s*)?[\dOolIS]{1,3}(?:\.[\dOolIS]{3})*,[\dOolIS]{2})\s*([CD])?\s*$/;
const RE_DATA_NUM = /^\s*(\d{1,2})\s*[/.-]\s*(\d{1,2})(?:\s*[/.-]\s*\d{2,4})?\b/;
// "15 JUN", "15 de jun", "15 de jun. 2026", "15 de junho de 2026"
const RE_DATA_TXT = /^\s*(\d{1,2})\s*(?:de\s+)?(JAN|FEV|MAR|ABR|MAI|JUN|JUL|AGO|SET|OUT|NOV|DEZ)[A-ZÇ]*\.?(?:\s*(?:de\s+)?(\d{4})\b)?/i;
const IGNORAR = /\b(TOTAL|SUBTOTAL|SALDO|PAGAMENTO|PAGTO|CREDITO|ESTORNO|ENCARGOS|JUROS|IOF|MULTA|ANUIDADE|LIMITE|VENCIMENTO|FATURA ANTERIOR)\b/;
const PARCELA = /\b\d{1,2}\s*\/\s*\d{1,2}\s*$|PARC(?:ELA)?\s*\d/i;
// Dicas de cobrança recorrente. As descrições da fatura costumam vir cortadas (~22 letras), então aceitamos prefixos ("SUBSCR", "ASSINAT").
// Cobrança feita pela loja de apps: o serviço vem depois ("GOOGLE *Claude", "APPLE.COM/BILL").
const LOJA = /^(GOOGLE|APPLE COM BILL|APPLE COM|ITUNES COM)\b ?(.*)$/;
const NOME_LOJA: Record<string, string> = { GOOGLE: "Google Play", "APPLE COM BILL": "Apple", "APPLE COM": "Apple", "ITUNES COM": "Apple" };
// Prefixos de intermediários de pagamento que não fazem parte do nome do comerciante.
const PREFIXOS = /^((PAG|PG|MP|EBN|DL|DM|PAYPAL|IFD|EC|EBANX|PIX|HTM|SUMUP|SUM UP|STONE|CIELO)\s+)+/;
// Comércios que quase nunca são assinatura (não entram em "Pode ser assinatura?").
// (sem \b: na fatura as palavras às vezes vêm coladas, como "NOSSOMERCADINHO" ou "AUTOPOSTOGALVAO".)
const NAO_ASSINATURA = /UBER|99APP|99 APP|IFOOD|IFD|RAPPI|MERCADOLIVRE|MERCADO|MERCADINHO|SHOPEE|SHEIN|ALIEXPRESS|MAGALU|MAGAZINE|AMERICANAS|CARREFOUR|ATACAD|ASSAI|SUPERMERC|HORTIFRUTI|PADARIA|PANIFIC|ACOUGUE|POSTO|COMBUSTIV|SHELL|IPIRANGA|PETROBRAS|DROGARIA|FARMACIA|DROGASIL|RAIA|PAGUE MENOS|RESTAUR|\bREST\b|LANCHONETE|PIZZ|BURGER|\bBAR\b|CHOPERIA|CHURRA|\bCAFE|HOTEL|POUSADA|ESTACIONAMENTO|PEDAGIO|SEM PARAR|DECOLAR|LATAM|\bGOL\b|\bAZUL\b|CINEMA|INGRESSO|\bLOJA|COMERCIO|VARIEDADES|TREINAMENTO|\bLTDA\b/;
// Sinais de serviço digital/recorrente.
const DIGITAL = /\b(DL|EBN|DM|PAYPAL|EBANX|HELP|CLOUD|DIGITAL|STREAM[A-Z]*|TV|PLAY|MUSIC|PREMIUM|PRO|PLUS|APPS?|ONLINE|WEB|NET|COM|IO|AI|SAAS|SOFTWARE)\b/;
const MAX_POSSIVEIS = 8;

const DICAS_RECORRENCIA = /\b(ASSIN[A-Z]*|MENSALID[A-Z]*|MENSAL|PREMIUM|SUBSCR[A-Z]*|SUBS|RECORR[A-Z]*|CLUBE|PLANO|MEMBERSHIP)\b/;

export function normalizar(t: string): string {
  return t
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toUpperCase()
    .replace(/[^A-Z0-9]+/g, " ")
    .trim();
}

export class LeitorDeFatura {
  constructor(
    private readonly catalogo: Servico[],
    private readonly hoje: DataISO,
  ) {}

  /** Passo 1: quebra o texto em lançamentos (data, descrição, valor). */
  extrairLancamentos(texto: string): Lancamento[] {
    const res: Lancamento[] = [];
    texto.split(/\r?\n/).forEach((bruta, i) => {
      const linha = bruta.replace(/\s+/g, " ").trim();
      if (!linha) return;
      const mValor = RE_VALOR.exec(linha);
      if (!mValor) return;
      let dia: number, mes: number | null, resto: string, ano: number | null = null;
      const mNum = RE_DATA_NUM.exec(linha);
      const mTxt = RE_DATA_TXT.exec(linha);
      if (mNum) {
        dia = Number(mNum[1]);
        mes = Number(mNum[2]);
        resto = linha.slice(mNum[0].length);
      } else if (mTxt) {
        dia = Number(mTxt[1]);
        mes = MESES[mTxt[2].toUpperCase()] ?? null;
        ano = mTxt[3] ? Number(mTxt[3]) : null;
        resto = linha.slice(mTxt[0].length);
      } else {
        return;
      }
      if (dia < 1 || dia > 31 || (mes !== null && (mes < 1 || mes > 12))) return;
      const descricao = resto.slice(0, resto.length - (linha.length - mValor.index)).replace(/\s+[-–]\s*$/, "").replace(/\s+/g, " ").trim();
      if (!descricao) return;
      const sinal = (mValor[1] || "") as "-" | "+" | "";
      const valorTexto = mValor[2].replace(/\s/g, "").replace(/^R\$/i, "");
      const v = interpretarValor(valorTexto);
      res.push({
        linha: i + 1, dia, mes, ano, descricao, sinal, marcadoCredito: mValor[3]?.toUpperCase() === "C",
        valorTexto: sinal === "-" ? `-${valorTexto}` : valorTexto, valorCentavos: v?.centavos ?? null, valorCorrigido: v?.corrigido ?? false,
      });
    });
    return res;
  }

  /** Passo 2: identifica quais lançamentos parecem assinaturas (uma fatura). */
  ler(texto: string): ResultadoLeitura {
    return this.lerVarias([texto]);
  }

  /**
   * Lê várias faturas de uma vez (ex.: 3 a 6 meses do mesmo cartão, ou um mês de cada cartão).
   * Além do catálogo, encontra serviços desconhecidos que se repetem com o mesmo valor em faturas diferentes,
   * e pega planos anuais no mês em que caem.
   */
  lerVarias(textosRecebidos: string[]): ResultadoLeitura {
    // A mesma fatura enviada duas vezes não pode virar "recorrência".
    const textos = [...new Set(textosRecebidos.map((t) => t.trim()))];
    const candidatos = new Map<string, CandidatoAssinatura>();
    const avulsos: LancamentoDaFatura[] = [];
    const restantes: LancamentoDaFatura[] = [];
    let total = 0;

    textos.forEach((texto, fatura) => {
      const lancamentos = this.extrairLancamentos(texto);
      total += lancamentos.length;
      const ehCredito = this.regraDeCredito(lancamentos);
      lancamentos.forEach((l, ordem) => {
        const desc = normalizar(l.descricao);
        if (IGNORAR.test(desc) || ehCredito(l)) return;
        if (PARCELA.test(l.descricao)) {
          avulsos.push({ ...l, fatura, ordem });
          return;
        }
        const achado = this.identificarServico(desc);
        const loja = LOJA.exec(desc);
        const motivo: MotivoCandidato | null = achado ? "catalogo" : DICAS_RECORRENCIA.test(desc) ? "palavra" : loja ? "loja" : null;
        if (!motivo) {
          restantes.push({ ...l, fatura, ordem });
          return;
        }
        const chave = achado ? achado.servico.id : chaveDoComerciante(desc);
        const nome = achado ? achado.servico.nome : loja ? `${this.nomeLegivel(loja[2] || loja[1])} (${NOME_LOJA[loja[1]]})` : this.nomeLegivel(l.descricao);
        this.registrar(candidatos, chave, l, motivo, nome, achado);
      });
    });

    // Recorrência entre faturas: o mesmo comerciante, uma vez por fatura, com valor parecido (±10%).
    const usados = new Set<LancamentoDaFatura>();
    if (textos.length > 1) {
      for (const grupo of agrupar(restantes).values()) {
        const faturas = new Set(grupo.map((l) => l.fatura));
        const meses = new Set(grupo.map((l) => `${l.ano ?? ""}-${l.mes ?? ""}`));
        const desc = normalizar(grupo[0].descricao);
        // Uma vez por fatura, em meses diferentes, valor parecido, e não é comércio do dia a dia (iFood, Uber, mercado…).
        if (faturas.size < 2 || faturas.size !== grupo.length || meses.size !== grupo.length || !valoresParecidos(grupo)) continue;
        if (NAO_ASSINATURA.test(desc) || PARCELA.test(grupo[0].descricao)) continue;
        for (const l of grupo) {
          usados.add(l);
          this.registrar(candidatos, chaveDoComerciante(normalizar(l.descricao)), l, "recorrente", this.nomeLegivel(l.descricao), null);
        }
      }
    }

    // "Pode ser assinatura?": o resto, pontuado por sinais de serviço digital e preço típico de assinatura.
    const possiveis = new Map<string, CandidatoAssinatura>();
    const pontuados = [...agrupar(restantes.filter((l) => !usados.has(l))).values()]
      .filter((g) => new Set(g.map((l) => l.fatura)).size === g.length) // repetido na mesma fatura = compra comum
      .map((g) => ({ g, pontos: pontuar(g[g.length - 1]) }))
      .filter((x) => x.pontos >= 2)
      .sort((a, b) => b.pontos - a.pontos)
      .slice(0, MAX_POSSIVEIS);
    const escolhidos = new Set(pontuados.flatMap((x) => x.g));
    for (const { g } of pontuados) for (const l of g) this.registrar(possiveis, chaveDoComerciante(normalizar(l.descricao)), l, "possivel", this.nomeLegivel(l.descricao), null);
    for (const l of restantes) if (!usados.has(l) && !escolhidos.has(l)) avulsos.push(l);
    avulsos.sort((a, b) => a.fatura - b.fatura || a.ordem - b.ordem);

    return { candidatos: [...candidatos.values()], possiveis: [...possiveis.values()], avulsos: avulsos.map(semOrigem), totalLancamentos: total, faturas: textos.length };
  }

  /** Junta ocorrências do mesmo serviço; fica com a cobrança mais recente (é dela que saem as próximas). */
  private registrar(mapa: Map<string, CandidatoAssinatura>, chave: string, l: Lancamento, motivo: MotivoCandidato, nome: string, achado: { servico: Servico; ambiguo: boolean } | null) {
    const dataCobranca = this.inferirData(l.dia, l.mes, l.ano ?? null);
    const existente = mapa.get(chave);
    if (existente) {
      existente.ocorrencias += 1;
      if (dataCobranca && (!existente.dataCobranca || dataCobranca > existente.dataCobranca)) {
        Object.assign(existente, this.dadosDoLancamento(l, dataCobranca, achado));
      }
      return;
    }
    mapa.set(chave, {
      chave,
      servicoId: achado?.servico.id ?? null,
      nome,
      categoriaId: achado?.servico.categoriaId ?? "outros",
      ...this.dadosDoLancamento(l, dataCobranca, achado),
      motivo,
      ocorrencias: 1,
    });
  }

  private dadosDoLancamento(l: Lancamento, dataCobranca: DataISO | null, achado: { servico: Servico; ambiguo: boolean } | null) {
    const avisos: AvisoCandidato[] = [];
    if (l.valorCentavos === null || l.valorCorrigido) avisos.push("conferir_valor");
    if (!achado || achado.ambiguo) avisos.push("conferir_servico");
    if (!dataCobranca) avisos.push("conferir_data");
    return {
      descricaoOriginal: l.descricao,
      valorCentavos: l.valorCorrigido ? null : l.valorCentavos,
      valorTexto: l.valorTexto.replace(/^-/, ""),
      dataCobranca,
      avisos,
    };
  }

  /**
   * Cada banco usa uma convenção: na maioria, compras vêm sem sinal e créditos com "-";
   * em outros (ex.: Inter), TODA compra vem com "- R$" e pagamentos com "+ R$".
   * Como compras são sempre a maioria das linhas, a convenção da própria fatura decide.
   */
  private regraDeCredito(lancamentos: Lancamento[]): (l: Lancamento) => boolean {
    const negativos = lancamentos.filter((l) => l.sinal === "-").length;
    const comprasNegativas = negativos > lancamentos.length / 2;
    return (l) => l.marcadoCredito === true || (comprasNegativas ? l.sinal === "+" : l.sinal === "-");
  }

  /** Aliases que começam com "~" são ambíguos (ex.: APPLE.COM/BILL pode ser iCloud+, Apple Music...). */
  private identificarServico(desc: string): { servico: Servico; ambiguo: boolean } | null {
    let melhor: { servico: Servico; ambiguo: boolean; tamanho: number } | null = null;
    for (const s of this.catalogo) {
      for (const aliasBruto of [...s.aliasesFatura, s.nome]) {
        const ambiguo = aliasBruto.startsWith("~");
        const alias = normalizar(aliasBruto.replace(/^~/, ""));
        if (alias.length < 3) continue;
        const re = new RegExp(`(^| )${alias.replace(/ /g, " ?")}( |$)`);
        if (re.test(desc) || desc.replace(/ /g, "").includes(alias.replace(/ /g, ""))) {
          if (!melhor || alias.length > melhor.tamanho) melhor = { servico: s, ambiguo, tamanho: alias.length };
        }
      }
    }
    return melhor ? { servico: melhor.servico, ambiguo: melhor.ambiguo } : null;
  }

  /** Usa o ano da fatura quando vem escrito; senão é o atual, ou o anterior se o mês ainda não chegou. */
  private inferirData(dia: number, mes: number | null, anoInformado: number | null = null): DataISO | null {
    if (mes === null) return null;
    const [ah, mh] = this.hoje.split("-").map(Number);
    const ano = anoInformado && anoInformado > 2000 && anoInformado <= ah + 1 ? anoInformado : mes > mh ? ah - 1 : ah;
    if (dia > diasNoMes(ano, mes)) return null;
    return paraISO(ano, mes, dia);
  }

  private nomeLegivel(desc: string): string {
    const limpo = desc.replace(/^(PAG|PG|MP|EBN|DL|DM|PAYPAL|IFD|EBANX)\s*\*\s*/i, "").replace(/[*_]+/g, " ").replace(/\s+/g, " ").trim();
    return limpo
      .toLowerCase()
      .split(" ")
      .slice(0, 4)
      .map((w) => w.charAt(0).toUpperCase() + w.slice(1))
      .join(" ");
  }
}

/** Chave do comerciante: sem prefixos de intermediário, sem códigos com números, primeiras 3 palavras. */
export function chaveDoComerciante(descNormalizada: string): string {
  const palavras = descNormalizada.replace(PREFIXOS, "").split(" ").filter((w) => w && !/\d/.test(w));
  return palavras.slice(0, 3).join(" ") || descNormalizada;
}

function agrupar(ls: LancamentoDaFatura[]): Map<string, LancamentoDaFatura[]> {
  const m = new Map<string, LancamentoDaFatura[]>();
  for (const l of ls) {
    const k = chaveDoComerciante(normalizar(l.descricao));
    m.set(k, [...(m.get(k) ?? []), l]);
  }
  return m;
}

function valoresParecidos(g: Lancamento[]): boolean {
  const vs = g.map((l) => l.valorCentavos ?? 0).filter((v) => v > 0);
  return vs.length === g.length && Math.max(...vs) <= Math.min(...vs) * 1.1;
}

/**
 * Pontua a chance de ser assinatura. 2 ou mais pontos = sugerir.
 * Exige sinal de serviço digital (palavras como APP, PLAY, PREMIUM, ".COM") e preço de assinatura (até R$ 300).
 * Comércio do dia a dia e parcelas nunca entram.
 */
function pontuar(l: Lancamento): number {
  const desc = normalizar(l.descricao);
  const v = l.valorCentavos ?? 0;
  if (NAO_ASSINATURA.test(desc) || PARCELA.test(l.descricao) || v <= 0 || v > 300_00) return 0;
  if (!DIGITAL.test(desc) && !/\.COM\b/i.test(l.descricao)) return 0;
  let p = 2;
  if (v % 100 === 90 || v % 100 === 99) p += 1;
  return p;
}

function semOrigem({ fatura, ordem, ...l }: LancamentoDaFatura): Lancamento {
  void fatura;
  void ordem;
  return l;
}
