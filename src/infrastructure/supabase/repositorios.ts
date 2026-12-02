/**
 * Repositórios Supabase (Postgres). Fazem só a tradução linha do banco ↔ objeto de domínio.
 * A autorização por usuário é garantida no banco (RLS); o filtro por usuario_id aqui é defesa em profundidade.
 */
import type { NovoFeedback } from "@/domain/Feedback";
import type { SupabaseClient } from "@supabase/supabase-js";
import type {
  InscricaoPush, ReporteDeLink, RepositorioDeAssinaturas, RepositorioDeCatalogo, RepositorioDeInscricoesPush,
  RepositorioDeFeedbacks, RepositorioDeNotificacoes, RepositorioDeReportes, RepositorioDeUsuarios, ResumoFeedback,
} from "@/application/portas";
import { Assinatura, type DadosAssinatura } from "@/domain/Assinatura";
import type { Categoria, Servico } from "@/domain/catalogo";
import type { Notificacao } from "@/domain/Notificacao";
import type { Preferencias, Usuario } from "@/domain/Usuario";

function ok<T>(r: { data: T; error: { message: string } | null }): T {
  if (r.error) throw new Error(`Erro no banco: ${r.error.message}`);
  return r.data;
}

type LinhaAssinatura = {
  id: string; usuario_id: string; servico_id: string | null; nome: string; categoria_id: string; valor: number;
  periodicidade: "mensal" | "anual"; data_inicio: string; antecedencia_alerta_dias: number;
  situacao: "ativa" | "cancelada" | "encerrada"; encerrada_em: string | null; criada_em: string;
  incluidos: string[] | null; periodo_gratuito: boolean | null; extra_de: string | null;
};
const paraAssinatura = (l: LinhaAssinatura) =>
  Assinatura.restaurar({
    id: l.id, usuarioId: l.usuario_id, servicoId: l.servico_id, nome: l.nome, categoriaId: l.categoria_id, valorCentavos: l.valor,
    periodicidade: l.periodicidade, dataInicio: l.data_inicio, antecedenciaAlertaDias: l.antecedencia_alerta_dias,
    situacao: l.situacao, encerradaEm: l.encerrada_em, criadaEm: l.criada_em,
    incluidos: l.incluidos ?? [], periodoGratuito: l.periodo_gratuito ?? false, extraDe: l.extra_de ?? null,
  });
const paraLinha = (d: DadosAssinatura) => ({
  id: d.id, usuario_id: d.usuarioId, servico_id: d.servicoId, nome: d.nome, categoria_id: d.categoriaId, valor: d.valorCentavos,
  periodicidade: d.periodicidade, data_inicio: d.dataInicio, antecedencia_alerta_dias: d.antecedenciaAlertaDias,
  situacao: d.situacao, encerrada_em: d.encerradaEm,
  incluidos: d.incluidos ?? [], periodo_gratuito: d.periodoGratuito ?? false, extra_de: d.extraDe ?? null,
});

export class SupabaseAssinaturas implements RepositorioDeAssinaturas {
  constructor(private readonly db: SupabaseClient) {}
  async listarDoUsuario(usuarioId: string) {
    return (ok(await this.db.from("assinaturas").select("*").eq("usuario_id", usuarioId)) as LinhaAssinatura[]).map(paraAssinatura);
  }
  async buscar(usuarioId: string, id: string) {
    if (!/^[0-9a-f-]{36}$/i.test(id)) return null;
    const l = ok(await this.db.from("assinaturas").select("*").eq("id", id).eq("usuario_id", usuarioId).maybeSingle()) as LinhaAssinatura | null;
    return l ? paraAssinatura(l) : null;
  }
  async salvar(a: Assinatura) {
    ok(await this.db.from("assinaturas").upsert(paraLinha(a.paraDados())));
  }
  async salvarVarias(as: Assinatura[]) {
    if (as.length) ok(await this.db.from("assinaturas").upsert(as.map((a) => paraLinha(a.paraDados()))));
  }
  async listarAtivasDeTodos() {
    return (ok(await this.db.from("assinaturas").select("*").eq("situacao", "ativa")) as LinhaAssinatura[]).map(paraAssinatura);
  }
}

type LinhaServico = {
  id: string; nome: string; categoria_id: string; preco_referencia: number | null; plano: string | null; url_cancelamento: string | null;
  passos_cancelamento: string[]; aliases_fatura: string[]; sigla: string; cor_fundo: string; cor_texto: string; logo: string | null; link_com_problema: boolean; atualizado_em: string | null;
};
const paraServico = (l: LinhaServico): Servico => ({
  id: l.id, nome: l.nome, categoriaId: l.categoria_id, precoReferenciaCentavos: l.preco_referencia, plano: l.plano, urlCancelamento: l.url_cancelamento,
  passosCancelamento: l.passos_cancelamento ?? [], aliasesFatura: l.aliases_fatura ?? [], sigla: l.sigla, corFundo: l.cor_fundo, corTexto: l.cor_texto, logo: l.logo,
  linkComProblema: l.link_com_problema, atualizadoEm: l.atualizado_em,
});

export class SupabaseCatalogo implements RepositorioDeCatalogo {
  constructor(private readonly db: SupabaseClient) {}
  async listarCategorias() {
    return ok(await this.db.from("categorias").select("id, nome, cor").order("nome")) as Categoria[];
  }
  async listarServicos() {
    return (ok(await this.db.from("servicos").select("*").order("nome")) as LinhaServico[]).map(paraServico);
  }
  async buscarServico(id: string) {
    const l = ok(await this.db.from("servicos").select("*").eq("id", id).maybeSingle()) as LinhaServico | null;
    return l ? paraServico(l) : null;
  }
  async salvarServico(s: Servico) {
    ok(await this.db.from("servicos").upsert({
      id: s.id, nome: s.nome, categoria_id: s.categoriaId, preco_referencia: s.precoReferenciaCentavos, plano: s.plano, url_cancelamento: s.urlCancelamento,
      passos_cancelamento: s.passosCancelamento, aliases_fatura: s.aliasesFatura, sigla: s.sigla, cor_fundo: s.corFundo, cor_texto: s.corTexto, logo: s.logo ?? null,
      link_com_problema: s.linkComProblema, atualizado_em: s.atualizadoEm,
    }));
  }
  async removerServico(id: string) {
    ok(await this.db.from("servicos").delete().eq("id", id));
  }
  async marcarLinkComProblema(id: string, v: boolean) {
    ok(await this.db.from("servicos").update({ link_com_problema: v }).eq("id", id));
  }
}

type LinhaPerfil = {
  id: string; nome: string; antecedencia_alerta_dias: number; texto_ampliado: boolean; alto_contraste: boolean;
  onboarding_concluido: boolean; consentimento_em: string | null; eh_admin: boolean;
};

export class SupabaseUsuarios implements RepositorioDeUsuarios {
  /** `admin` só é necessário para excluir a conta (UC13). */
  constructor(
    private readonly db: SupabaseClient,
    private readonly email: string,
    private readonly admin?: () => SupabaseClient,
  ) {}
  async buscar(id: string): Promise<Usuario | null> {
    const l = ok(await this.db.from("perfis").select("*").eq("id", id).maybeSingle()) as LinhaPerfil | null;
    if (!l) return null;
    return {
      id: l.id, nome: l.nome, email: this.email, antecedenciaAlertaDias: l.antecedencia_alerta_dias, textoAmpliado: l.texto_ampliado,
      altoContraste: l.alto_contraste, onboardingConcluido: l.onboarding_concluido, consentimentoEm: l.consentimento_em, ehAdmin: l.eh_admin,
    };
  }
  async atualizarPreferencias(id: string, p: Partial<Preferencias> & { onboardingConcluido?: boolean }) {
    const linha: Record<string, unknown> = {};
    if (p.nome !== undefined) linha.nome = p.nome;
    if (p.antecedenciaAlertaDias !== undefined) linha.antecedencia_alerta_dias = p.antecedenciaAlertaDias;
    if (p.textoAmpliado !== undefined) linha.texto_ampliado = p.textoAmpliado;
    if (p.altoContraste !== undefined) linha.alto_contraste = p.altoContraste;
    if (p.onboardingConcluido !== undefined) linha.onboarding_concluido = p.onboardingConcluido;
    ok(await this.db.from("perfis").update(linha).eq("id", id));
  }
  async excluir(id: string) {
    if (!this.admin) throw new Error("Exclusão de conta requer cliente administrativo.");
    // Apagar o usuário de autenticação remove perfil, assinaturas, notificações e dispositivos em cascata.
    const { error } = await this.admin().auth.admin.deleteUser(id);
    if (error) throw new Error(`Não foi possível excluir a conta: ${error.message}`);
  }
}

export class SupabaseNotificacoes implements RepositorioDeNotificacoes {
  constructor(private readonly db: SupabaseClient) {}
  async existeParaCobranca(assinaturaId: string, dataCobranca: string) {
    const r = ok(await this.db.from("notificacoes").select("id").eq("assinatura_id", assinaturaId).eq("data_cobranca", dataCobranca).limit(1));
    return (r as unknown[]).length > 0;
  }
  async registrar(n: Notificacao) {
    ok(await this.db.from("notificacoes").upsert(
      { assinatura_id: n.assinaturaId, mensagem: n.mensagem, data_cobranca: n.dataCobranca, enviada_em: n.enviadaEm, status: n.status },
      { onConflict: "assinatura_id,data_cobranca", ignoreDuplicates: true },
    ));
  }
  async listarDoUsuario(usuarioId: string, limite = 20) {
    const r = ok(await this.db
      .from("notificacoes")
      .select("id, assinatura_id, mensagem, data_cobranca, enviada_em, status, assinaturas!inner(nome, usuario_id)")
      .eq("assinaturas.usuario_id", usuarioId)
      .order("criada_em", { ascending: false })
      .limit(limite)) as unknown as { id: string; assinatura_id: string; mensagem: string; data_cobranca: string; enviada_em: string | null; status: Notificacao["status"]; assinaturas: { nome: string } }[];
    return r.map((l) => ({ id: l.id, assinaturaId: l.assinatura_id, mensagem: l.mensagem, dataCobranca: l.data_cobranca, enviadaEm: l.enviada_em, status: l.status, nomeAssinatura: l.assinaturas.nome }));
  }
}

export class SupabaseReportes implements RepositorioDeReportes {
  constructor(private readonly db: SupabaseClient) {}
  async registrar(r: ReporteDeLink) {
    ok(await this.db.from("reportes_link").insert({ servico_id: r.servicoId, usuario_id: r.usuarioId, descricao: r.descricao }));
  }
  async listarAbertos() {
    const r = ok(await this.db.from("reportes_link").select("id, servico_id, usuario_id, descricao, criado_em, servicos(nome)").eq("resolvido", false).order("criado_em", { ascending: false })) as unknown as
      { id: string; servico_id: string; usuario_id: string; descricao: string; criado_em: string; servicos: { nome: string } | null }[];
    return r.map((l) => ({ id: l.id, servicoId: l.servico_id, usuarioId: l.usuario_id, descricao: l.descricao, criadoEm: l.criado_em, nomeServico: l.servicos?.nome ?? l.servico_id }));
  }
  async resolver(id: string) {
    ok(await this.db.from("reportes_link").update({ resolvido: true }).eq("id", id));
  }
}

type LinhaFeedback = {
  id: string; usuario_id: string; tipo: NovoFeedback["tipo"]; texto: string; rota: string; com_imagem: boolean;
  contexto: Record<string, string> | null; criado_em: string; perfis: { nome: string } | null;
};
const COLUNAS_FEEDBACK = "id, usuario_id, tipo, texto, rota, com_imagem, contexto, criado_em, perfis(nome)";
const paraResumo = (l: LinhaFeedback): ResumoFeedback => ({
  id: l.id, usuarioId: l.usuario_id, tipo: l.tipo, texto: l.texto, rota: l.rota, comImagem: l.com_imagem,
  contexto: l.contexto ?? {}, criadoEm: l.criado_em, nomeUsuario: l.perfis?.nome || "(sem nome)",
});

export class SupabaseFeedbacks implements RepositorioDeFeedbacks {
  constructor(private readonly db: SupabaseClient) {}
  async registrar(f: NovoFeedback) {
    ok(await this.db.from("feedbacks").insert({ usuario_id: f.usuarioId, tipo: f.tipo, texto: f.texto, rota: f.rota, imagem: f.imagem, contexto: f.contexto }));
  }
  async listarAbertos() {
    const r = ok(await this.db.from("feedbacks").select(COLUNAS_FEEDBACK).eq("resolvido", false).order("criado_em", { ascending: false }).limit(100)) as unknown as LinhaFeedback[];
    return r.map(paraResumo);
  }
  async buscar(id: string) {
    const r = ok(await this.db.from("feedbacks").select(`${COLUNAS_FEEDBACK}, imagem, resolvido`).eq("id", id).maybeSingle()) as unknown as (LinhaFeedback & { imagem: string | null; resolvido: boolean }) | null;
    return r ? { ...paraResumo(r), imagem: r.imagem, resolvido: r.resolvido } : null;
  }
  async resolver(id: string) {
    ok(await this.db.from("feedbacks").update({ resolvido: true }).eq("id", id));
  }
}

export class SupabaseInscricoesPush implements RepositorioDeInscricoesPush {
  constructor(private readonly db: SupabaseClient) {}
  async salvar(usuarioId: string, i: InscricaoPush) {
    ok(await this.db.from("inscricoes_push").upsert({ endpoint: i.endpoint, usuario_id: usuarioId, p256dh: i.p256dh, auth: i.auth }));
  }
  async listarDoUsuario(usuarioId: string) {
    return ok(await this.db.from("inscricoes_push").select("endpoint, p256dh, auth").eq("usuario_id", usuarioId)) as InscricaoPush[];
  }
  async remover(endpoint: string) {
    ok(await this.db.from("inscricoes_push").delete().eq("endpoint", endpoint));
  }
}
