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
}

export interface ResultadoLeitura {
  candidatos: CandidatoAssinatura[];
  avulsos: Lancamento[];
  totalLancamentos: number;
}

const MESES: Record<string, number> = { JAN: 1, FEV: 2, MAR: 3, ABR: 4, MAI: 5, JUN: 6, JUL: 7, AGO: 8, SET: 9, OUT: 10, NOV: 11, DEZ: 12 };
// Valor no fim da linha, tolerando as trocas comuns do OCR (O por 0, l por 1).
// Aceita sinal antes ("- R$ 10,00", "+ R$ 10,00") e C/D depois ("10,00 C").
const RE_VALOR = /([-+]?)\s*((?:R\$\s*)?[\dOolIS]{1,3}(?:\.[\dOolIS]{3})*,[\dOolIS]{2})\s*([CD])?\s*$/;
const RE_DATA_NUM = /^\s*(\d{1,2})\s*[/.-]\s*(\d{1,2})(?:\s*[/.-]\s*\d{2,4})?\b/;
// "15 JUN", "15 de jun", "15 de jun. 2026", "15 de junho de 2026"
const RE_DATA_TXT = /^\s*(\d{1,2})\s*(?:de\s+)?(JAN|FEV|MAR|ABR|MAI|JUN|JUL|AGO|SET|OUT|NOV|DEZ)[A-ZÇ]*\.?(?:\s*(?:de\s+)?(\d{4})\b)?/i;
const IGNORAR = /\b(TOTAL|SUBTOTAL|SALDO|PAGAMENTO|PAGTO|CREDITO|ESTORNO|ENCARGOS|JUROS|IOF|MULTA|ANUIDADE|LIMITE|VENCIMENTO|FATURA ANTERIOR)\b/;
const PARCELA = /\b\d{1,2}\s*\/\s*\d{1,2}\s*$|PARC(?:ELA)?\s*\d/;
// Dicas de cobrança recorrente. As descrições da fatura costumam vir cortadas (~22 letras), então aceitamos prefixos ("SUBSCR", "ASSINAT").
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

  /** Passo 2: identifica quais lançamentos parecem assinaturas. */
  ler(texto: string): ResultadoLeitura {
    const lancamentos = this.extrairLancamentos(texto);
    const candidatos: CandidatoAssinatura[] = [];
    const avulsos: Lancamento[] = [];
    const vistos = new Set<string>();
    const ehCredito = this.regraDeCredito(lancamentos);

    for (const l of lancamentos) {
      const desc = normalizar(l.descricao);
      if (IGNORAR.test(desc) || ehCredito(l)) continue;
      if (PARCELA.test(l.descricao)) {
        avulsos.push(l);
        continue;
      }
      const achado = this.identificarServico(desc);
      if (!achado && !DICAS_RECORRENCIA.test(desc)) {
        avulsos.push(l);
        continue;
      }
      const chave = achado ? achado.servico.id : desc;
      if (vistos.has(chave)) continue; // a mesma assinatura duas vezes na fatura conta uma vez
      vistos.add(chave);

      const avisos: AvisoCandidato[] = [];
      if (l.valorCentavos === null || l.valorCorrigido) avisos.push("conferir_valor");
      if (!achado || achado.ambiguo) avisos.push("conferir_servico");
      const dataCobranca = this.inferirData(l.dia, l.mes, l.ano ?? null);
      if (!dataCobranca) avisos.push("conferir_data");

      candidatos.push({
        chave,
        descricaoOriginal: l.descricao,
        servicoId: achado?.servico.id ?? null,
        nome: achado ? achado.servico.nome : this.nomeLegivel(l.descricao),
        categoriaId: achado?.servico.categoriaId ?? "outros",
        valorCentavos: l.valorCorrigido ? null : l.valorCentavos,
        valorTexto: l.valorTexto.replace(/^-/, ""),
        dataCobranca,
        avisos,
      });
    }
    return { candidatos, avulsos, totalLancamentos: lancamentos.length };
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
    const limpo = desc.replace(/^(PAG|PG|MP|EBN|DL|PAYPAL|IFD)\s*\*\s*/i, "").replace(/[*_]+/g, " ").replace(/\s+/g, " ").trim();
    return limpo
      .toLowerCase()
      .split(" ")
      .slice(0, 4)
      .map((w) => w.charAt(0).toUpperCase() + w.slice(1))
      .join(" ");
  }
}
