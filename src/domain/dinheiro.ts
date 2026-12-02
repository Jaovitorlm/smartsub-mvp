/** Valores monetários em reais. Guardamos em centavos (inteiros) para não acumular erro de ponto flutuante. */
export type Centavos = number;

export function reaisParaCentavos(reais: number): Centavos {
  return Math.round(reais * 100);
}

export function centavosParaReais(c: Centavos): number {
  return c / 100;
}

/**
 * Converte texto digitado ou lido por OCR ("51,90", "R$ 1.234,56", "35,0O") em centavos.
 * Corrige as trocas mais comuns do OCR (O→0, l/I→1, S→5) apenas dentro do número.
 * Devolve null se o texto não for um valor válido.
 */
export function interpretarValor(texto: string): { centavos: Centavos; corrigido: boolean } | null {
  let t = String(texto ?? "").trim().replace(/^R\$\s*/i, "").replace(/\s/g, "");
  if (!t) return null;
  const original = t;
  t = t.replace(/[Oo]/g, "0").replace(/[lI|]/g, "1").replace(/S/g, "5");
  const corrigido = t !== original;
  let normalizado: string;
  if (/^\d{1,3}(\.\d{3})*,\d{1,2}$/.test(t) || /^\d+,\d{1,2}$/.test(t)) {
    normalizado = t.replace(/\./g, "").replace(",", ".");
  } else if (/^\d+(\.\d{1,2})?$/.test(t)) {
    normalizado = t;
  } else {
    return null;
  }
  const valor = Number(normalizado);
  if (!Number.isFinite(valor)) return null;
  return { centavos: Math.round(valor * 100), corrigido };
}

const fmt = new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" });
export function formatarBRL(c: Centavos): string {
  return fmt.format(c / 100).replace(/ /g, " ");
}

/** "51,90" para preencher campos de formulário. */
export function centavosParaCampo(c: Centavos): string {
  return (c / 100).toFixed(2).replace(".", ",");
}
