import type { Assinatura } from "./Assinatura";
import type { DataISO } from "./datas";
import type { Centavos } from "./dinheiro";

export type CriterioOrdenacao = "vencimento" | "valor" | "alfabetica";

export interface FatiaCategoria {
  categoriaId: string;
  totalMensal: Centavos;
  percentual: number;
}

export interface ResumoPainel {
  quantidadeAtivas: number;
  totalMensal: Centavos;
  totalAnual: Centavos;
  porCategoria: FatiaCategoria[];
  proximos7Dias: Centavos;
  economiaAnual: Centavos;
}

/** Regras do painel de gastos (US04 / UC08). Só cálculo: não acessa banco nem tela. */
export class CalculadoraDePainel {
  constructor(private readonly hoje: DataISO) {}

  resumir(todas: Assinatura[]): ResumoPainel {
    const ativas = todas.filter((a) => a.estaAtiva);
    const totalMensal = ativas.reduce((s, a) => s + a.custoMensalEm(this.hoje), 0);
    const totalAnual = ativas.reduce((s, a) => s + a.custoAnualEm(this.hoje), 0);
    return {
      quantidadeAtivas: ativas.length,
      totalMensal,
      totalAnual,
      porCategoria: this.porCategoria(ativas, totalMensal),
      proximos7Dias: ativas.filter((a) => a.diasAteCobranca(this.hoje) <= 7).reduce((s, a) => s + a.valorCentavos, 0),
      economiaAnual: todas.filter((a) => a.situacao === "cancelada").reduce((s, a) => s + a.custoAnual(), 0),
    };
  }

  private porCategoria(ativas: Assinatura[], total: Centavos): FatiaCategoria[] {
    const mapa = new Map<string, Centavos>();
    for (const a of ativas) mapa.set(a.categoriaId, (mapa.get(a.categoriaId) ?? 0) + a.custoMensalEm(this.hoje));
    return [...mapa.entries()]
      .map(([categoriaId, totalMensal]) => ({ categoriaId, totalMensal, percentual: total ? Math.round((totalMensal / total) * 100) : 0 }))
      .sort((x, y) => y.totalMensal - x.totalMensal);
  }

  /** Ordena a lista do painel (US04, critério 3). */
  ordenar(lista: Assinatura[], criterio: CriterioOrdenacao): Assinatura[] {
    const copia = [...lista];
    switch (criterio) {
      case "valor":
        return copia.sort((a, b) => b.custoMensal() - a.custoMensal() || a.nome.localeCompare(b.nome, "pt-BR"));
      case "alfabetica":
        return copia.sort((a, b) => a.nome.localeCompare(b.nome, "pt-BR"));
      case "vencimento":
      default:
        return copia.sort((a, b) => a.diasAteCobranca(this.hoje) - b.diasAteCobranca(this.hoje) || a.nome.localeCompare(b.nome, "pt-BR"));
    }
  }

  /** Assinaturas dentro da janela de aviso, da mais próxima para a mais distante. */
  alertasPendentes(lista: Assinatura[]): Assinatura[] {
    return this.ordenar(lista.filter((a) => a.deveAlertar(this.hoje)), "vencimento");
  }

  /** Cobranças previstas em um mês (para o calendário). */
  cobrancasNoMes(lista: Assinatura[], ano: number, mes: number): { data: DataISO; assinatura: Assinatura }[] {
    const inicioMes = `${ano}-${String(mes).padStart(2, "0")}-01`;
    const res: { data: DataISO; assinatura: Assinatura }[] = [];
    for (const a of lista.filter((x) => x.estaAtiva)) {
      const data = a.proximaCobranca(inicioMes);
      if (data.startsWith(inicioMes.slice(0, 7))) res.push({ data, assinatura: a });
    }
    return res.sort((x, y) => x.data.localeCompare(y.data));
  }
}
