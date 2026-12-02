/**
 * Monta as linhas de texto de uma página de PDF a partir dos pedaços que o pdf.js devolve.
 * Função pura (sem navegador): usada no app e nos testes de integração.
 */
export interface PedacoDeTexto {
  str: string;
  transform: number[];
  width?: number;
}

export function montarLinhas(itens: PedacoDeTexto[]): string {
  const linhas = new Map<number, PedacoDeTexto[]>();
  for (const it of itens) {
    if (!it.str.trim()) continue;
    const y = Math.round(it.transform[5] / 3) * 3; // tolerância de 3 pt
    linhas.set(y, [...(linhas.get(y) ?? []), it]);
  }
  return [...linhas.entries()]
    .sort((a, b) => b[0] - a[0])
    .map(([, partes]) => {
      partes.sort((a, b) => a.transform[4] - b.transform[4]);
      let out = "";
      let fimAnterior: number | null = null;
      for (const p of partes) {
        const x = p.transform[4];
        const tamFonte = Math.abs(p.transform[0]) || 10;
        // Alguns PDFs quebram uma palavra em pedaços por causa do kerning ("P" + "AGAMENTO").
        // Só separa com espaço quando há um vão de verdade entre um pedaço e o próximo.
        const colado = fimAnterior !== null && p.width !== undefined && x - fimAnterior < tamFonte * 0.15;
        out += (out && !colado ? " " : "") + p.str;
        fimAnterior = p.width !== undefined ? x + p.width : null;
      }
      return out.replace(/\s+/g, " ").trim();
    })
    .join("\n");
}
