import type { Assinatura } from "@/domain/Assinatura";
import { CalculadoraDePainel, type CriterioOrdenacao, type ResumoPainel } from "@/domain/Painel";
import type { Relogio, RepositorioDeAssinaturas } from "./portas";

export interface VisaoPainel {
  hoje: string;
  resumo: ResumoPainel;
  ativas: Assinatura[];
  alertas: Assinatura[];
  canceladas: Assinatura[];
}

/** UC08: visualizar painel de gastos recorrentes. */
export class PainelService {
  constructor(
    private readonly assinaturas: RepositorioDeAssinaturas,
    private readonly relogio: Relogio,
  ) {}

  async montar(usuarioId: string, ordem: CriterioOrdenacao = "vencimento"): Promise<VisaoPainel> {
    const hoje = this.relogio.hoje();
    const calc = new CalculadoraDePainel(hoje);
    const todas = await this.assinaturas.listarDoUsuario(usuarioId);
    const ativas = todas.filter((a) => a.estaAtiva);
    return {
      hoje,
      resumo: calc.resumir(todas),
      ativas: calc.ordenar(ativas, ordem),
      alertas: calc.alertasPendentes(ativas),
      canceladas: todas.filter((a) => a.situacao === "cancelada").sort((a, b) => (b.encerradaEm ?? "").localeCompare(a.encerradaEm ?? "")),
    };
  }
}
