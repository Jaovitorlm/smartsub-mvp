/**
 * Implementações em memória das portas. Usadas nos testes de integração dos serviços
 * (dublês de teste do tipo "fake"), sem depender de banco real.
 */
import type { NovoFeedback } from "@/domain/Feedback";
import type {
  GeradorDeId, InscricaoPush, MensagemPush, Notificador, Relogio, ReporteDeLink,
  RepositorioDeAssinaturas, RepositorioDeCatalogo, RepositorioDeInscricoesPush, RepositorioDeNotificacoes,
  RepositorioDeFeedbacks, RepositorioDeReportes, RepositorioDeUsuarios,
} from "@/application/portas";
import { Assinatura } from "@/domain/Assinatura";
import type { Categoria, Servico } from "@/domain/catalogo";
import type { Notificacao } from "@/domain/Notificacao";
import type { Preferencias, Usuario } from "@/domain/Usuario";
import { CATEGORIAS, SERVICOS } from "../catalogoInicial";

export class AssinaturasEmMemoria implements RepositorioDeAssinaturas {
  readonly dados = new Map<string, ReturnType<Assinatura["paraDados"]>>();
  async listarDoUsuario(u: string) { return [...this.dados.values()].filter((d) => d.usuarioId === u).map(Assinatura.restaurar); }
  async buscar(u: string, id: string) { const d = this.dados.get(id); return d && d.usuarioId === u ? Assinatura.restaurar(d) : null; }
  async salvar(a: Assinatura) { this.dados.set(a.id, a.paraDados()); }
  async salvarVarias(as: Assinatura[]) { as.forEach((a) => this.dados.set(a.id, a.paraDados())); }
  async listarAtivasDeTodos() { return [...this.dados.values()].filter((d) => d.situacao === "ativa").map(Assinatura.restaurar); }
}

export class CatalogoEmMemoria implements RepositorioDeCatalogo {
  readonly servicos = new Map<string, Servico>(SERVICOS.map((s) => [s.id, { ...s }]));
  constructor(private readonly categorias: Categoria[] = CATEGORIAS) {}
  async listarCategorias() { return this.categorias; }
  async listarServicos() { return [...this.servicos.values()]; }
  async buscarServico(id: string) { return this.servicos.get(id) ?? null; }
  async salvarServico(s: Servico) { this.servicos.set(s.id, s); }
  async removerServico(id: string) { this.servicos.delete(id); }
  async marcarLinkComProblema(id: string, v: boolean) { const s = this.servicos.get(id); if (s) s.linkComProblema = v; }
}

export class UsuariosEmMemoria implements RepositorioDeUsuarios {
  readonly dados = new Map<string, Usuario>();
  constructor(private readonly assinaturas?: AssinaturasEmMemoria) {}
  async buscar(id: string) { return this.dados.get(id) ?? null; }
  async atualizarPreferencias(id: string, p: Partial<Preferencias> & { onboardingConcluido?: boolean }) {
    const u = this.dados.get(id);
    if (u) this.dados.set(id, { ...u, ...Object.fromEntries(Object.entries(p).filter(([, v]) => v !== undefined)) });
  }
  async excluir(id: string) {
    this.dados.delete(id);
    if (this.assinaturas) for (const [k, v] of this.assinaturas.dados) if (v.usuarioId === id) this.assinaturas.dados.delete(k);
  }
}

export class NotificacoesEmMemoria implements RepositorioDeNotificacoes {
  readonly dados: Notificacao[] = [];
  constructor(private readonly assinaturas: AssinaturasEmMemoria) {}
  async existeParaCobranca(a: string, d: string) { return this.dados.some((n) => n.assinaturaId === a && n.dataCobranca === d); }
  async registrar(n: Notificacao) { this.dados.push(n); }
  async listarDoUsuario(u: string, limite = 20) {
    return this.dados
      .map((n) => ({ n, a: this.assinaturas.dados.get(n.assinaturaId) }))
      .filter((x) => x.a?.usuarioId === u)
      .slice(-limite)
      .map((x) => ({ ...x.n, nomeAssinatura: x.a!.nome }));
  }
}

export class ReportesEmMemoria implements RepositorioDeReportes {
  readonly dados: (ReporteDeLink & { id: string; criadoEm: string; resolvido: boolean })[] = [];
  async registrar(r: ReporteDeLink) { this.dados.push({ ...r, id: String(this.dados.length + 1), criadoEm: new Date().toISOString(), resolvido: false }); }
  async listarAbertos() { return this.dados.filter((r) => !r.resolvido).map((r) => ({ ...r, nomeServico: r.servicoId })); }
  async resolver(id: string) { const r = this.dados.find((x) => x.id === id); if (r) r.resolvido = true; }
}

export class FeedbacksEmMemoria implements RepositorioDeFeedbacks {
  readonly dados: (NovoFeedback & { id: string; criadoEm: string; resolvido: boolean })[] = [];
  async registrar(f: NovoFeedback) { this.dados.push({ ...f, id: String(this.dados.length + 1), criadoEm: new Date().toISOString(), resolvido: false }); }
  private resumo(f: (typeof this.dados)[number]) {
    return { id: f.id, usuarioId: f.usuarioId, tipo: f.tipo, texto: f.texto, rota: f.rota, contexto: f.contexto, criadoEm: f.criadoEm, nomeUsuario: f.usuarioId, comImagem: f.imagem !== null };
  }
  async listarAbertos() { return this.dados.filter((f) => !f.resolvido).map((f) => this.resumo(f)); }
  async buscar(id: string) { const f = this.dados.find((x) => x.id === id); return f ? { ...this.resumo(f), imagem: f.imagem, resolvido: f.resolvido } : null; }
  async resolver(id: string) { const f = this.dados.find((x) => x.id === id); if (f) f.resolvido = true; }
}

export class InscricoesEmMemoria implements RepositorioDeInscricoesPush {
  readonly dados: (InscricaoPush & { usuarioId: string })[] = [];
  async salvar(u: string, i: InscricaoPush) { if (!this.dados.some((d) => d.endpoint === i.endpoint)) this.dados.push({ ...i, usuarioId: u }); }
  async listarDoUsuario(u: string) { return this.dados.filter((d) => d.usuarioId === u); }
  async remover(endpoint: string) { const i = this.dados.findIndex((d) => d.endpoint === endpoint); if (i >= 0) this.dados.splice(i, 1); }
}

/** Notificador falso que registra o que "enviou" e permite simular respostas. */
export class NotificadorFalso implements Notificador {
  readonly enviadas: { endpoint: string; m: MensagemPush }[] = [];
  respostas = new Map<string, "ok" | "expirada" | "erro">();
  async enviar(i: InscricaoPush, m: MensagemPush) {
    const r = this.respostas.get(i.endpoint) ?? "ok";
    if (r === "ok") this.enviadas.push({ endpoint: i.endpoint, m });
    return r;
  }
}

export class IdsSequenciais implements GeradorDeId {
  private n = 0;
  novo() { this.n += 1; return `id-${this.n}`; }
}

export class RelogioFixo implements Relogio {
  constructor(public data: string) {}
  hoje() { return this.data; }
  agoraISO() { return `${this.data}T12:00:00.000Z`; }
}
