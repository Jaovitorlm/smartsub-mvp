"use server";
/**
 * Server Actions: o "controller" da arquitetura. Recebem dados da tela, chamam o serviço da camada de aplicação
 * e devolvem o resultado. Nenhuma regra de negócio aqui.
 */
import { LIMITES } from "@/application/limites";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { lerIncluidos } from "@/domain/catalogo";
import { ErroDeValidacao, ErroDePermissao, ErroNaoEncontrado } from "@/domain/erros";
import { RegrasDeConta } from "@/domain/Usuario";
import { servicosDoUsuario } from "@/infrastructure/container";
import { clienteDoServidor } from "@/infrastructure/supabase/clientes";

export type Estado = { erro?: string; ok?: string; campo?: string } | null;

function tratar(e: unknown): Estado {
  if (e instanceof ErroDeValidacao) return { erro: e.message, campo: e.campo };
  if (e instanceof ErroNaoEncontrado || e instanceof ErroDePermissao) return { erro: e.message };
  console.error(e);
  return { erro: "Algo deu errado. Tente novamente em instantes." };
}
const txt = (f: FormData, k: string) => String(f.get(k) ?? "").trim();

// ---------- UC01 / UC02: conta ----------

export async function criarConta(_: Estado, f: FormData): Promise<Estado> {
  const nome = txt(f, "nome");
  const email = txt(f, "email").toLowerCase();
  const senha = String(f.get("senha") ?? "");
  try {
    if (nome.length < 2) throw new ErroDeValidacao("Informe seu nome.", "nome");
    RegrasDeConta.validarEmail(email);
    RegrasDeConta.validarSenha(senha);
    RegrasDeConta.exigirConsentimento(f.get("consentimento") === "on");
  } catch (e) {
    return tratar(e);
  }
  const db = await clienteDoServidor();
  const { data, error } = await db.auth.signUp({
    email,
    password: senha,
    options: { data: { nome, consentimento_em: new Date().toISOString() } },
  });
  if (error) {
    if (/registered|already/i.test(error.message)) return { erro: "Este e-mail já está cadastrado. Entre com sua senha ou use outro e-mail.", campo: "email" };
    if (/password/i.test(error.message)) return { erro: "A senha não atende aos requisitos de segurança.", campo: "senha" };
    return { erro: "Não foi possível criar a conta agora. Tente novamente." };
  }
  // Supabase devolve usuário sem identidades quando o e-mail já existe (proteção contra enumeração)
  if (data.user && data.user.identities?.length === 0) return { erro: "Este e-mail já está cadastrado. Entre com sua senha ou use outro e-mail.", campo: "email" };
  if (!data.session) return { ok: "Conta criada! Confirme pelo link enviado ao seu e-mail e depois entre." };
  redirect("/boas-vindas");
}

export async function entrar(_: Estado, f: FormData): Promise<Estado> {
  const db = await clienteDoServidor();
  const { error } = await db.auth.signInWithPassword({ email: txt(f, "email").toLowerCase(), password: String(f.get("senha") ?? "") });
  if (error) return { erro: "E-mail ou senha incorretos." };
  const destino = txt(f, "proximo");
  redirect(destino.startsWith("/") && !destino.startsWith("//") ? destino : "/");
}

export async function sair() {
  const db = await clienteDoServidor();
  await db.auth.signOut();
  redirect("/entrar");
}

// ---------- UC03: cadastro manual ----------

const esquemaAssinatura = z.object({
  servicoId: z.string().optional().transform((v) => v || null),
  nome: z.string(),
  categoriaId: z.string(),
  valor: z.string(),
  periodicidade: z.enum(["mensal", "anual"]),
  dataInicio: z.string(),
  antecedencia: z.coerce.number().int(),
  incluidos: z.string().optional(),
  periodoGratuito: z.string().optional(),
  extraDe: z.string().optional(),
});

export async function cadastrarAssinatura(_: Estado, f: FormData): Promise<Estado> {
  const s = await servicosDoUsuario();
  try {
    const d = esquemaAssinatura.parse(Object.fromEntries(f));
    const r = await s.assinaturaService.cadastrar(
      s.usuarioId,
      {
        servicoId: d.servicoId, nome: d.nome, categoriaId: d.categoriaId, valor: d.valor, periodicidade: d.periodicidade, dataInicio: d.dataInicio,
        antecedenciaAlertaDias: d.antecedencia, incluidos: lerIncluidos(d.incluidos), periodoGratuito: d.periodoGratuito === "on",
        extraDe: d.extraDe || null,
      },
      f.get("confirmarDuplicada") === "1",
    );
    if (!r.ok) return { erro: `Você já acompanha "${r.duplicada.nome}". Toque em salvar de novo para registrar mesmo assim.`, campo: "duplicada" };
  } catch (e) {
    if (e instanceof z.ZodError) return { erro: "Preencha todos os campos." };
    return tratar(e);
  }
  revalidatePath("/", "layout");
  redirect("/?salvo=1");
}

// ---------- UC04 / UC05: fatura ----------

/** Recebe só o TEXTO das faturas (o arquivo nunca sai do aparelho). Aceita uma ou várias. */
export async function lerFatura(textos: string | string[]) {
  const s = await servicosDoUsuario();
  try {
    const lista = (Array.isArray(textos) ? textos : [textos]).slice(0, LIMITES.faturasPorLeitura + 1).map((t) => String(t).slice(0, LIMITES.caracteresPorFatura));
    const r = await s.assinaturaService.lerFaturas(s.usuarioId, lista);
    return {
      ok: true as const,
      candidatos: r.candidatos,
      possiveis: r.possiveis,
      faturas: r.faturas,
      avulsos: r.avulsos.map((a) => `${String(a.dia).padStart(2, "0")}/${String(a.mes ?? "").padStart(2, "0")} ${a.descricao} ${a.valorTexto}`),
      jaCadastradas: r.jaCadastradas,
    };
  } catch (e) {
    return { ok: false as const, erro: tratar(e)?.erro ?? "Erro" };
  }
}

const esquemaItens = z.array(z.object({ servicoId: z.string().nullable(), nome: z.string(), categoriaId: z.string(), valor: z.string(), dataCobranca: z.string(), periodicidade: z.enum(["mensal", "anual"]).optional() })).max(50);

export async function importarFatura(itens: unknown): Promise<Estado> {
  const s = await servicosDoUsuario();
  try {
    const salvas = await s.assinaturaService.importarConferidas(s.usuarioId, esquemaItens.parse(itens));
    revalidatePath("/", "layout");
    return { ok: `${salvas.length} assinatura${salvas.length === 1 ? "" : "s"} salva${salvas.length === 1 ? "" : "s"}.` };
  } catch (e) {
    if (e instanceof z.ZodError) return { erro: "Dados inválidos." };
    return tratar(e);
  }
}

// ---------- UC06 / UC07 / US06 / US07 ----------

export async function editarAssinatura(_: Estado, f: FormData): Promise<Estado> {
  const s = await servicosDoUsuario();
  const id = txt(f, "id");
  try {
    await s.assinaturaService.editar(s.usuarioId, id, {
      nome: txt(f, "nome") || undefined,
      valor: txt(f, "valor") || undefined,
      dataInicio: txt(f, "dataInicio") || undefined,
      periodicidade: (txt(f, "periodicidade") || undefined) as "mensal" | "anual" | undefined,
      categoriaId: txt(f, "categoriaId") || undefined,
      antecedenciaAlertaDias: f.get("antecedencia") ? Number(f.get("antecedencia")) : undefined,
      incluidos: f.has("incluidos") ? lerIncluidos(txt(f, "incluidos")) : undefined,
      periodoGratuito: f.has("incluidos") ? f.get("periodoGratuito") === "on" : undefined,
      extraDe: f.has("extraDe") ? txt(f, "extraDe") || null : undefined,
    });
  } catch (e) {
    return tratar(e);
  }
  revalidatePath("/", "layout");
  return { ok: "Alterações salvas." };
}

export async function encerrarAcompanhamento(id: string) {
  const s = await servicosDoUsuario();
  await s.assinaturaService.encerrarAcompanhamento(s.usuarioId, id);
  revalidatePath("/", "layout");
  redirect("/?encerrada=1");
}

export async function confirmarCancelamento(id: string) {
  const s = await servicosDoUsuario();
  const extras = await s.assinaturaService.confirmarCancelamento(s.usuarioId, id);
  revalidatePath("/", "layout");
  redirect(`/relatorios?cancelada=1${extras.length ? `&extras=${extras.length}` : ""}`);
}

export async function reportarLink(servicoId: string, descricao: string): Promise<Estado> {
  const s = await servicosDoUsuario();
  try {
    await s.cancelamentoService.reportarProblema(s.usuarioId, servicoId, descricao);
    return { ok: "Obrigado! Vamos verificar o link." };
  } catch (e) {
    return tratar(e);
  }
}

// ---------- US01 / UC09 / UC12 / UC13: preferências e conta ----------

export async function concluirOnboarding(f: FormData) {
  const s = await servicosDoUsuario();
  await s.contaService.concluirOnboarding(s.usuarioId, { textoAmpliado: f.get("textoAmpliado") === "on", altoContraste: f.get("altoContraste") === "on" });
  revalidatePath("/", "layout");
  redirect("/adicionar");
}

export async function salvarPreferencia(campo: "nome" | "textoAmpliado" | "altoContraste" | "antecedenciaAlertaDias", valor: string | boolean | number): Promise<Estado> {
  const s = await servicosDoUsuario();
  try {
    if (campo === "antecedenciaAlertaDias") {
      const n = await s.contaService.alterarAntecedenciaPadrao(s.usuarioId, Number(valor));
      revalidatePath("/", "layout");
      return { ok: n ? `Antecedência aplicada a ${n} assinatura${n === 1 ? "" : "s"}.` : "Preferência salva." };
    }
    await s.contaService.atualizarPreferencias(s.usuarioId, { [campo]: valor });
  } catch (e) {
    return tratar(e);
  }
  revalidatePath("/", "layout");
  return { ok: "Preferência salva." };
}

export async function excluirConta(confirmacao: string): Promise<Estado> {
  if (confirmacao !== "EXCLUIR") return { erro: 'Digite EXCLUIR para confirmar.' };
  const s = await servicosDoUsuario();
  try {
    await s.contaService.excluirConta(s.usuarioId);
  } catch (e) {
    return tratar(e);
  }
  await s.db.auth.signOut();
  redirect("/entrar?excluida=1");
}

// ---------- Push ----------

const esquemaPush = z.object({ endpoint: z.string().url(), keys: z.object({ p256dh: z.string().min(10), auth: z.string().min(4) }) });

export async function inscreverPush(inscricao: unknown): Promise<Estado> {
  const s = await servicosDoUsuario();
  const p = esquemaPush.safeParse(inscricao);
  if (!p.success) return { erro: "Inscrição inválida." };
  await s.inscricoes.salvar(s.usuarioId, { endpoint: p.data.endpoint, p256dh: p.data.keys.p256dh, auth: p.data.keys.auth });
  return { ok: "Avisos ativados neste aparelho." };
}

export async function cancelarPush(endpoint: string): Promise<Estado> {
  const s = await servicosDoUsuario();
  await s.inscricoes.remover(endpoint);
  return { ok: "Avisos desativados neste aparelho." };
}

// ---------- UC14: administrador ----------

export async function salvarServicoAdmin(_: Estado, f: FormData): Promise<Estado> {
  const s = await servicosDoUsuario();
  try {
    const id = txt(f, "id") || txt(f, "nome").toLowerCase().normalize("NFD").replace(/[^a-z0-9]+/g, "");
    if (!id) throw new ErroDeValidacao("Informe o nome do serviço.", "nome");
    const preco = txt(f, "preco");
    await s.cancelamentoService.salvarServico(s.usuarioId, {
      id,
      nome: txt(f, "nome"),
      categoriaId: txt(f, "categoriaId"),
      precoReferenciaCentavos: preco ? Math.round(Number(preco.replace(/\./g, "").replace(",", ".")) * 100) || null : null,
      plano: txt(f, "plano") || null,
      urlCancelamento: txt(f, "url") || null,
      passosCancelamento: txt(f, "passos").split("\n"),
      aliasesFatura: txt(f, "aliases").split("\n"),
      sigla: txt(f, "sigla") || txt(f, "nome").slice(0, 2).toUpperCase(),
      corFundo: txt(f, "corFundo") || "#E3F0ED",
      corTexto: txt(f, "corTexto") || "#1F5F56",
      logo: txt(f, "logo") || null,
    });
  } catch (e) {
    return tratar(e);
  }
  revalidatePath("/admin");
  return { ok: "Serviço salvo." };
}

export async function resolverReporteAdmin(id: string) {
  const s = await servicosDoUsuario();
  await s.cancelamentoService.resolverReporte(s.usuarioId, id);
  revalidatePath("/admin");
}

// ---------- Feedback: bug ou sugestão pelo botão flutuante ----------

export async function enviarFeedback(dados: { tipo: string; texto: string; rota: string; imagem: string | null; contexto: Record<string, string> }): Promise<Estado> {
  const s = await servicosDoUsuario();
  try {
    await s.feedbackService.enviar(s.usuarioId, dados);
    revalidatePath("/admin/feedbacks");
    return { ok: "Obrigado! Recebemos sua mensagem." };
  } catch (e) {
    return tratar(e);
  }
}

export async function resolverFeedbackAdmin(id: string) {
  const s = await servicosDoUsuario();
  await s.feedbackService.resolver(s.usuarioId, id);
  revalidatePath("/admin/feedbacks");
  redirect("/admin/feedbacks");
}
