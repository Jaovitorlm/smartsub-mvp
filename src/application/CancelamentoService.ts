import { PASSOS_GENERICOS, type Servico, ValidadorDeServico } from "@/domain/catalogo";
import { ErroDePermissao, ErroDeValidacao } from "@/domain/erros";
import type { Relogio, RepositorioDeAssinaturas, RepositorioDeCatalogo, RepositorioDeReportes, RepositorioDeUsuarios } from "./portas";

export interface InstrucoesDeCancelamento {
  servicoId: string | null;
  nomeServico: string;
  url: string | null;
  passos: string[];
  /** true quando não há link confiável: a tela mostra o tutorial primeiro (US07). */
  modoContingencia: boolean;
  atualizadoEm: string | null;
}

/** UC11 (consultar como cancelar), US07 (contingência e reporte) e UC14 (manter informações). */
export class CancelamentoService {
  constructor(
    private readonly catalogo: RepositorioDeCatalogo,
    private readonly assinaturas: RepositorioDeAssinaturas,
    private readonly reportes: RepositorioDeReportes,
    private readonly usuarios: RepositorioDeUsuarios,
    private readonly relogio: Relogio,
  ) {}

  async instrucoesPara(usuarioId: string, assinaturaId: string): Promise<InstrucoesDeCancelamento> {
    const a = await this.assinaturas.buscar(usuarioId, assinaturaId);
    if (!a) throw new ErroDeValidacao("Assinatura não encontrada.");
    const s = a.servicoId ? await this.catalogo.buscarServico(a.servicoId) : null;
    if (!s) {
      // UC11 2a: sem informação na base
      return { servicoId: null, nomeServico: a.nome, url: null, passos: PASSOS_GENERICOS, modoContingencia: true, atualizadoEm: null };
    }
    return {
      servicoId: s.id,
      nomeServico: s.nome,
      url: s.urlCancelamento,
      passos: s.passosCancelamento.length ? s.passosCancelamento : PASSOS_GENERICOS,
      modoContingencia: !s.urlCancelamento || s.linkComProblema,
      atualizadoEm: s.atualizadoEm,
    };
  }

  /** US07: "Reportar problema no link". */
  async reportarProblema(usuarioId: string, servicoId: string, descricao: string): Promise<void> {
    const texto = descricao.trim().slice(0, 500) || "Link de cancelamento não funcionou.";
    if (!(await this.catalogo.buscarServico(servicoId))) throw new ErroDeValidacao("Serviço não encontrado.");
    await this.reportes.registrar({ servicoId, usuarioId, descricao: texto });
  }

  // ---------- Administrador (UC14) ----------

  private async exigirAdmin(usuarioId: string) {
    const u = await this.usuarios.buscar(usuarioId);
    if (!u?.ehAdmin) throw new ErroDePermissao();
  }

  async listarReportesAbertos(adminId: string) {
    await this.exigirAdmin(adminId);
    return this.reportes.listarAbertos();
  }

  async salvarServico(adminId: string, s: Omit<Servico, "atualizadoEm" | "linkComProblema">): Promise<Servico> {
    await this.exigirAdmin(adminId);
    const servico: Servico = {
      ...s,
      nome: s.nome.trim(),
      passosCancelamento: s.passosCancelamento.map((p) => p.trim()).filter(Boolean),
      aliasesFatura: s.aliasesFatura.map((p) => p.trim()).filter(Boolean),
      urlCancelamento: s.urlCancelamento?.trim() || null,
      logo: s.logo?.trim() || null,
      linkComProblema: false,
      atualizadoEm: this.relogio.hoje(),
    };
    ValidadorDeServico.validar(servico);
    await this.catalogo.salvarServico(servico);
    return servico;
  }

  async removerServico(adminId: string, servicoId: string): Promise<void> {
    await this.exigirAdmin(adminId);
    await this.catalogo.removerServico(servicoId);
  }

  async resolverReporte(adminId: string, reporteId: string): Promise<void> {
    await this.exigirAdmin(adminId);
    await this.reportes.resolver(reporteId);
  }

  /**
   * US07: detecta links quebrados. Faz uma requisição a cada link oficial e marca os que retornam erro.
   * Roda junto com a rotina diária.
   */
  async verificarLinks(fetcher: (url: string) => Promise<number>): Promise<{ verificados: number; comProblema: string[] }> {
    const servicos = await this.catalogo.listarServicos();
    const comProblema: string[] = [];
    let verificados = 0;
    for (const s of servicos) {
      if (!s.urlCancelamento) continue;
      verificados++;
      let status = 0;
      try {
        status = await fetcher(s.urlCancelamento);
      } catch {
        status = 0;
      }
      // 401/403 são comuns em páginas de conta que exigem login: não indicam link quebrado.
      const quebrado = status === 0 || status === 404 || status === 410 || status >= 500;
      if (quebrado) comProblema.push(s.id);
      if (quebrado !== s.linkComProblema) await this.catalogo.marcarLinkComProblema(s.id, quebrado);
    }
    return { verificados, comProblema };
  }
}
