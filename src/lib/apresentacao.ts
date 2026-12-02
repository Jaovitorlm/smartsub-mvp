/** Converte objetos de domínio em dados simples para as telas (view models). */
import type { Assinatura } from "@/domain/Assinatura";
import type { Categoria, Servico } from "@/domain/catalogo";
import { formatarCurta } from "@/domain/datas";
import { formatarBRL } from "@/domain/dinheiro";

export interface TileInfo {
  sigla: string;
  fundo: string;
  texto: string;
  logo?: string | null;
}

export interface AssinaturaVM {
  id: string;
  nome: string;
  subtitulo: string;
  valor: string;
  valorMensal: string;
  periodicidade: "mensal" | "anual";
  proxima: string;
  proximaCurta: string;
  dias: number;
  quando: string;
  emAlerta: boolean;
  categoria: Categoria;
  tile: TileInfo;
  gratuito: boolean;
  /** Nome da assinatura principal, quando esta é um extra (ex.: "Amazon Prime"). */
  extraDe: string | null;
}

const PALETA = ["#2B7F72", "#5B5FC7", "#C9692E", "#1E6FA8", "#8A4FA3", "#3F7D2F"];

export function tileDe(nome: string, servico?: Servico | null): TileInfo {
  if (servico) return { sigla: servico.sigla, fundo: servico.corFundo, texto: servico.corTexto, logo: servico.logo ?? null };
  const h = [...nome].reduce((a, c) => a + c.charCodeAt(0), 0);
  const palavras = nome.trim().split(/\s+/);
  const sigla = (palavras.length > 1 ? palavras[0][0] + palavras[1][0] : nome.slice(0, 2)).toUpperCase();
  return { sigla, fundo: PALETA[h % PALETA.length], texto: "#FFFFFF" };
}

export function quandoTexto(dias: number, proxima: string): string {
  if (dias === 0) return "Renova hoje";
  if (dias === 1) return "Renova amanhã";
  if (dias <= 7) return `Renova em ${dias} dias`;
  return `Renova ${formatarCurta(proxima)}`;
}

export function paraVM(a: Assinatura, hoje: string, categorias: Map<string, Categoria>, servicos: Map<string, Servico>, nomes?: Map<string, string>): AssinaturaVM {
  const s = a.servicoId ? servicos.get(a.servicoId) : null;
  const cat = categorias.get(a.categoriaId) ?? { id: a.categoriaId, nome: a.categoriaId, cor: "#C3CBC9" };
  const proxima = a.proximaCobranca(hoje);
  const dias = a.diasAteCobranca(hoje);
  const gratuito = a.emPeriodoGratuito(hoje);
  const extraDe = a.extraDe ? (nomes?.get(a.extraDe) ?? null) : null;
  return {
    id: a.id,
    nome: a.nome,
    // O nome do plano do catálogo ("Mensal", "Anual") não pode contradizer a periodicidade escolhida.
    subtitulo: [extraDe ? `extra do ${extraDe}` : /^(mensal|anual)$/i.test(s?.plano ?? "") ? null : s?.plano, extraDe ? null : cat.nome, a.periodicidade === "anual" ? "anual" : null, a.incluidos.length ? `inclui ${a.incluidos.join(", ")}` : null].filter(Boolean).join(" · "),
    valor: formatarBRL(a.valorCentavos),
    valorMensal: formatarBRL(a.custoMensal()),
    periodicidade: a.periodicidade,
    proxima,
    proximaCurta: formatarCurta(proxima),
    dias,
    quando: gratuito ? `grátis até ${formatarCurta(proxima)}` : quandoTexto(dias, proxima),
    gratuito,
    extraDe,
    emAlerta: a.deveAlertar(hoje),
    categoria: cat,
    tile: tileDe(a.nome, s),
  };
}

export function mapas(categorias: Categoria[], servicos: Servico[]) {
  return { cats: new Map(categorias.map((c) => [c.id, c])), servs: new Map(servicos.map((s) => [s.id, s])) };
}

/** Coloca cada extra logo abaixo da sua assinatura principal, mantendo a ordem escolhida para o resto. */
export function agruparExtras<T extends { id: string; extraDe: string | null }>(lista: T[]): T[] {
  const ids = new Set(lista.map((a) => a.id));
  const soltos = lista.filter((a) => !a.extraDe || !ids.has(a.extraDe));
  return soltos.flatMap((p) => [p, ...lista.filter((x) => x.extraDe === p.id)]);
}
