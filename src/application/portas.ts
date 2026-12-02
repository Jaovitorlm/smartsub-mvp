/**
 * Portas (interfaces) que a camada de aplicação usa. As implementações ficam em src/infrastructure:
 * Supabase em produção e versões em memória nos testes (inversão de dependência).
 */
import type { Assinatura } from "@/domain/Assinatura";
import type { Categoria, Servico } from "@/domain/catalogo";
import type { NovoFeedback } from "@/domain/Feedback";
import type { Notificacao } from "@/domain/Notificacao";
import type { Preferencias, Usuario } from "@/domain/Usuario";

export interface RepositorioDeAssinaturas {
  listarDoUsuario(usuarioId: string): Promise<Assinatura[]>;
  buscar(usuarioId: string, id: string): Promise<Assinatura | null>;
  salvar(assinatura: Assinatura): Promise<void>;
  salvarVarias(assinaturas: Assinatura[]): Promise<void>;
  /** Para a rotina de alertas (roda com privilégio de sistema, para todos os usuários). */
  listarAtivasDeTodos(): Promise<Assinatura[]>;
}

export interface RepositorioDeCatalogo {
  listarCategorias(): Promise<Categoria[]>;
  listarServicos(): Promise<Servico[]>;
  buscarServico(id: string): Promise<Servico | null>;
  salvarServico(servico: Servico): Promise<void>;
  removerServico(id: string): Promise<void>;
  marcarLinkComProblema(id: string, comProblema: boolean): Promise<void>;
}

export interface RepositorioDeUsuarios {
  buscar(id: string): Promise<Usuario | null>;
  atualizarPreferencias(id: string, p: Partial<Preferencias> & { onboardingConcluido?: boolean }): Promise<void>;
  excluir(id: string): Promise<void>;
}

export interface RepositorioDeNotificacoes {
  existeParaCobranca(assinaturaId: string, dataCobranca: string): Promise<boolean>;
  registrar(n: Notificacao): Promise<void>;
  listarDoUsuario(usuarioId: string, limite?: number): Promise<(Notificacao & { nomeAssinatura: string })[]>;
}

export interface ReporteDeLink {
  servicoId: string;
  usuarioId: string;
  descricao: string;
}
export interface RepositorioDeReportes {
  registrar(r: ReporteDeLink): Promise<void>;
  listarAbertos(): Promise<(ReporteDeLink & { id: string; criadoEm: string; nomeServico: string })[]>;
  resolver(id: string): Promise<void>;
}

/** Feedback salvo, como o administrador vê na lista (sem a foto, que pode ser grande). */
export interface ResumoFeedback extends Omit<NovoFeedback, "imagem"> {
  id: string;
  criadoEm: string;
  nomeUsuario: string;
  comImagem: boolean;
}
export interface RepositorioDeFeedbacks {
  registrar(f: NovoFeedback): Promise<void>;
  listarAbertos(): Promise<ResumoFeedback[]>;
  buscar(id: string): Promise<(ResumoFeedback & { imagem: string | null; resolvido: boolean }) | null>;
  resolver(id: string): Promise<void>;
}

export interface InscricaoPush {
  endpoint: string;
  p256dh: string;
  auth: string;
}
export interface RepositorioDeInscricoesPush {
  salvar(usuarioId: string, i: InscricaoPush): Promise<void>;
  listarDoUsuario(usuarioId: string): Promise<InscricaoPush[]>;
  remover(endpoint: string): Promise<void>;
}

export interface MensagemPush {
  titulo: string;
  corpo: string;
  url: string;
  tag: string;
}
/** Envia a notificação para um dispositivo. Devolve "expirada" quando o navegador cancelou a inscrição. */
export interface Notificador {
  enviar(i: InscricaoPush, m: MensagemPush): Promise<"ok" | "expirada" | "erro">;
}

export interface GeradorDeId {
  novo(): string;
}

export interface Relogio {
  hoje(): string;
  agoraISO(): string;
}
