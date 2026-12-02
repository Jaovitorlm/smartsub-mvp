/**
 * Testes de integração: serviços da camada de aplicação + regras de domínio + repositórios (fakes em memória).
 * Cada bloco segue o fluxo de um caso de uso da Entrega 1.
 */
import { beforeEach, describe, expect, it } from "vitest";
import { AlertaService } from "@/application/AlertaService";
import { AssinaturaService, type EntradaAssinatura } from "@/application/AssinaturaService";
import { CancelamentoService } from "@/application/CancelamentoService";
import { ContaService } from "@/application/ContaService";
import { PainelService } from "@/application/PainelService";
import { ErroDePermissao, ErroDeValidacao } from "@/domain/erros";
import type { Usuario } from "@/domain/Usuario";
import {
  AssinaturasEmMemoria, CatalogoEmMemoria, IdsSequenciais, InscricoesEmMemoria, NotificacoesEmMemoria,
  NotificadorFalso, RelogioFixo, ReportesEmMemoria, UsuariosEmMemoria,
} from "@/infrastructure/memory/repositoriosEmMemoria";

const usuario = (id: string, p: Partial<Usuario> = {}): Usuario => ({
  id, nome: "Henrique", email: `${id}@ufu.br`, antecedenciaAlertaDias: 2, textoAmpliado: false, altoContraste: false,
  onboardingConcluido: true, consentimentoEm: "2026-12-01", ehAdmin: false, ...p,
});

function montar() {
  const relogio = new RelogioFixo("2026-12-02");
  const ids = new IdsSequenciais();
  const assinaturas = new AssinaturasEmMemoria();
  const catalogo = new CatalogoEmMemoria();
  const usuarios = new UsuariosEmMemoria(assinaturas);
  const notificacoes = new NotificacoesEmMemoria(assinaturas);
  const inscricoes = new InscricoesEmMemoria();
  const notificador = new NotificadorFalso();
  const reportes = new ReportesEmMemoria();
  usuarios.dados.set("u1", usuario("u1"));
  usuarios.dados.set("u2", usuario("u2", { nome: "Murilo" }));
  usuarios.dados.set("adm", usuario("adm", { ehAdmin: true }));
  return {
    relogio, assinaturas, catalogo, usuarios, notificacoes, inscricoes, notificador, reportes,
    assinaturaService: new AssinaturaService(assinaturas, catalogo, ids, relogio),
    painelService: new PainelService(assinaturas, relogio),
    alertaService: new AlertaService(assinaturas, notificacoes, inscricoes, notificador, ids, relogio),
    cancelamentoService: new CancelamentoService(catalogo, assinaturas, reportes, usuarios, relogio),
    contaService: new ContaService(usuarios, assinaturas),
  };
}

const netflix: EntradaAssinatura = { servicoId: "netflix", nome: "Netflix", categoriaId: "streaming", valor: "51,90", periodicidade: "mensal", dataInicio: "2026-12-04" };

describe("UC03 — cadastrar assinatura manualmente", () => {
  let c: ReturnType<typeof montar>;
  beforeEach(() => (c = montar()));

  it("registra e atualiza o total do painel", async () => {
    const r = await c.assinaturaService.cadastrar("u1", netflix);
    expect(r.ok).toBe(true);
    const painel = await c.painelService.montar("u1");
    expect(painel.resumo.totalMensal).toBe(5190);
    expect(painel.ativas.map((a) => a.nome)).toEqual(["Netflix"]);
  });
  it("3a: rejeita valor inválido", async () => {
    await expect(c.assinaturaService.cadastrar("u1", { ...netflix, valor: "abc" })).rejects.toThrow(ErroDeValidacao);
  });
  it("3b: avisa quando o serviço já está cadastrado e só duplica com confirmação", async () => {
    await c.assinaturaService.cadastrar("u1", netflix);
    const r = await c.assinaturaService.cadastrar("u1", netflix);
    expect(r.ok).toBe(false);
    expect((await c.painelService.montar("u1")).ativas).toHaveLength(1);
    const r2 = await c.assinaturaService.cadastrar("u1", netflix, true);
    expect(r2.ok).toBe(true);
    expect((await c.painelService.montar("u1")).ativas).toHaveLength(2);
  });
  it("cadastra assinatura personalizada (fora do catálogo)", async () => {
    const r = await c.assinaturaService.cadastrar("u1", { servicoId: null, nome: "Academia do bairro", categoriaId: "saude", valor: "89,90", periodicidade: "mensal", dataInicio: "2026-12-10" });
    expect(r.ok && r.assinatura.servicoId).toBe(null);
  });
  it("rejeita serviço inexistente no catálogo", async () => {
    await expect(c.assinaturaService.cadastrar("u1", { ...netflix, servicoId: "nao-existe" })).rejects.toThrow(/catálogo/);
  });
  it("isola os dados entre usuários", async () => {
    await c.assinaturaService.cadastrar("u1", netflix);
    expect((await c.painelService.montar("u2")).ativas).toHaveLength(0);
  });
});

describe("UC04/UC05 — importar assinaturas por fatura", () => {
  let c: ReturnType<typeof montar>;
  beforeEach(() => (c = montar()));
  const texto = "02/11 NETFLIX.COM 51,90\n05/11 GOOGLE *YouTubePremium 26,90\n08/11 CANVA* PRO 35,0O\n07/11 UBER *TRIP 17,25";

  it("lê a fatura e separa assinaturas de compras avulsas", async () => {
    const r = await c.assinaturaService.lerFatura("u1", texto);
    expect(r.candidatos.map((x) => x.nome)).toEqual(["Netflix", "YouTube Premium", "Canva Pro"]);
    expect(r.avulsos).toHaveLength(1);
  });
  it("não sugere o que já está cadastrado", async () => {
    await c.assinaturaService.cadastrar("u1", netflix);
    const r = await c.assinaturaService.lerFatura("u1", texto);
    expect(r.jaCadastradas).toEqual(["Netflix"]);
    expect(r.candidatos.map((x) => x.servicoId)).toEqual(["youtube", "canva"]);
  });
  it("2a: texto ilegível gera erro com orientação", async () => {
    await expect(c.assinaturaService.lerFatura("u1", "   ")).rejects.toThrow(/cadastre manualmente/);
  });
  it("salva só o que o usuário conferiu (tudo ou nada)", async () => {
    const r = await c.assinaturaService.lerFatura("u1", texto);
    const [yt, canva] = r.candidatos.filter((x) => x.servicoId !== "netflix");
    await expect(
      c.assinaturaService.importarConferidas("u1", [
        { ...yt, valor: "26,90", dataCobranca: yt.dataCobranca! },
        { ...canva, valor: "35,0O", dataCobranca: canva.dataCobranca! },
      ]),
    ).rejects.toThrow(/Confira o valor/);
    expect(c.assinaturas.dados.size).toBe(0);

    const salvas = await c.assinaturaService.importarConferidas("u1", [
      { ...yt, valor: "26,90", dataCobranca: yt.dataCobranca! },
      { ...canva, valor: "35,00", dataCobranca: canva.dataCobranca! },
    ]);
    expect(salvas.map((s) => s.nome)).toEqual(["YouTube Premium", "Canva Pro"]);
    expect(salvas[1].proximaCobranca("2026-12-02")).toBe("2026-12-08");
  });
  it("5a: descartar tudo não salva nada", async () => {
    await expect(c.assinaturaService.importarConferidas("u1", [])).rejects.toThrow(/pelo menos uma/);
  });
});

describe("UC06/UC07/US06 — editar, encerrar e confirmar cancelamento", () => {
  it("edita, encerra e registra economia", async () => {
    const c = montar();
    const r = await c.assinaturaService.cadastrar("u1", netflix);
    if (!r.ok) throw new Error();
    await c.assinaturaService.editar("u1", r.assinatura.id, { valor: "59,90" });
    expect((await c.painelService.montar("u1")).resumo.totalMensal).toBe(5990);

    await c.assinaturaService.confirmarCancelamento("u1", r.assinatura.id);
    const p = await c.painelService.montar("u1");
    expect(p.resumo.totalMensal).toBe(0);
    expect(p.resumo.economiaAnual).toBe(5990 * 12);
    expect(p.canceladas).toHaveLength(1);
  });
  it("outro usuário não consegue editar", async () => {
    const c = montar();
    const r = await c.assinaturaService.cadastrar("u1", netflix);
    if (!r.ok) throw new Error();
    await expect(c.assinaturaService.editar("u2", r.assinatura.id, { valor: "1,00" })).rejects.toThrow(/não encontrada/);
  });
  it("encerrar acompanhamento retira do total sem contar como economia", async () => {
    const c = montar();
    const r = await c.assinaturaService.cadastrar("u1", netflix);
    if (!r.ok) throw new Error();
    await c.assinaturaService.encerrarAcompanhamento("u1", r.assinatura.id);
    const p = await c.painelService.montar("u1");
    expect(p.resumo).toMatchObject({ totalMensal: 0, economiaAnual: 0 });
  });
});

describe("US05/UC10 — rotina de alertas de renovação", () => {
  let c: ReturnType<typeof montar>;
  beforeEach(async () => {
    c = montar();
    await c.assinaturaService.cadastrar("u1", netflix); // vence em 2 dias → alerta
    await c.assinaturaService.cadastrar("u1", { ...netflix, servicoId: "spotify", nome: "Spotify", valor: "23,90", dataInicio: "2026-12-20" }); // longe
    await c.inscricoes.salvar("u1", { endpoint: "https://push/1", p256dh: "k", auth: "a" });
  });

  it("envia um push com serviço, valor e link para o detalhe", async () => {
    const r = await c.alertaService.verificarRenovacoes();
    expect(r).toMatchObject({ verificadas: 2, geradas: 1, enviadas: 1 });
    expect(c.notificador.enviadas[0].m.corpo).toBe("Netflix renova em 2 dias (R$ 51,90). Deseja manter ou cancelar?");
    expect(c.notificador.enviadas[0].m.url).toMatch(/^\/assinaturas\//);
  });
  it("é idempotente: rodar de novo no mesmo dia não duplica", async () => {
    await c.alertaService.verificarRenovacoes();
    const r = await c.alertaService.verificarRenovacoes();
    expect(r.geradas).toBe(0);
    expect(c.notificador.enviadas).toHaveLength(1);
  });
  it("registra o aviso mesmo sem dispositivo (aparece dentro do app)", async () => {
    await c.inscricoes.remover("https://push/1");
    const r = await c.alertaService.verificarRenovacoes();
    expect(r.semDispositivo).toBe(1);
    expect((await c.notificacoes.listarDoUsuario("u1"))[0]).toMatchObject({ status: "sem_dispositivo", nomeAssinatura: "Netflix" });
  });
  it("remove inscrições expiradas", async () => {
    c.notificador.respostas.set("https://push/1", "expirada");
    const r = await c.alertaService.verificarRenovacoes();
    expect(r.falhas).toBe(1);
    expect(await c.inscricoes.listarDoUsuario("u1")).toHaveLength(0);
  });
  it("UC09: mudar a antecedência padrão passa a valer para as assinaturas", async () => {
    const atualizadas = await c.contaService.alterarAntecedenciaPadrao("u1", 7);
    expect(atualizadas).toBe(2);
    c.relogio.data = "2026-12-13";
    const r = await c.alertaService.verificarRenovacoes();
    expect(r.geradas).toBe(1); // Spotify (dia 20) entra na janela de 7 dias
  });
});

describe("UC11/US07/UC14 — cancelamento e manutenção das informações", () => {
  let c: ReturnType<typeof montar>;
  beforeEach(() => (c = montar()));

  it("UC11: mostra link oficial e passos do serviço", async () => {
    const r = await c.assinaturaService.cadastrar("u1", netflix);
    if (!r.ok) throw new Error();
    const i = await c.cancelamentoService.instrucoesPara("u1", r.assinatura.id);
    expect(i).toMatchObject({ url: "https://www.netflix.com/cancelplan", modoContingencia: false });
    expect(i.passos).toHaveLength(3);
  });
  it("UC11 2a: serviço fora da base mostra passos genéricos", async () => {
    const r = await c.assinaturaService.cadastrar("u1", { ...netflix, servicoId: null, nome: "Academia" });
    if (!r.ok) throw new Error();
    const i = await c.cancelamentoService.instrucoesPara("u1", r.assinatura.id);
    expect(i).toMatchObject({ url: null, modoContingencia: true });
  });
  it("US07: link quebrado vira modo contingência e o usuário pode reportar", async () => {
    const r = await c.assinaturaService.cadastrar("u1", netflix);
    if (!r.ok) throw new Error();
    const v = await c.cancelamentoService.verificarLinks(async (url) => (url.includes("netflix") ? 404 : 200));
    expect(v.comProblema).toEqual(["netflix"]);
    expect((await c.cancelamentoService.instrucoesPara("u1", r.assinatura.id)).modoContingencia).toBe(true);
    await c.cancelamentoService.reportarProblema("u1", "netflix", "Abre página de erro");
    expect(await c.cancelamentoService.listarReportesAbertos("adm")).toHaveLength(1);
  });
  it("US07: 403 (página que exige login) não é considerado link quebrado", async () => {
    const v = await c.cancelamentoService.verificarLinks(async () => 403);
    expect(v.comProblema).toHaveLength(0);
  });
  it("UC14: só administrador mantém o catálogo; salvar registra a data", async () => {
    const s = (await c.catalogo.buscarServico("netflix"))!;
    await expect(c.cancelamentoService.salvarServico("u1", s)).rejects.toThrow(ErroDePermissao);
    const salvo = await c.cancelamentoService.salvarServico("adm", { ...s, urlCancelamento: "https://www.netflix.com/account" });
    expect(salvo).toMatchObject({ atualizadoEm: "2026-12-02", linkComProblema: false });
    await expect(c.cancelamentoService.salvarServico("adm", { ...s, urlCancelamento: "ftp://x" })).rejects.toThrow(ErroDeValidacao);
  });
});

describe("UC12/UC13 — preferências e exclusão de conta", () => {
  it("salva preferências de acessibilidade", async () => {
    const c = montar();
    await c.contaService.concluirOnboarding("u1", { textoAmpliado: true, altoContraste: true });
    expect(await c.contaService.perfil("u1")).toMatchObject({ textoAmpliado: true, altoContraste: true, onboardingConcluido: true });
  });
  it("exclui conta e todas as assinaturas", async () => {
    const c = montar();
    await c.assinaturaService.cadastrar("u1", netflix);
    await c.contaService.excluirConta("u1");
    expect(c.usuarios.dados.has("u1")).toBe(false);
    expect(c.assinaturas.dados.size).toBe(0);
  });
});

describe("Extras ligados a uma assinatura principal (ex.: Canais Globo → Amazon Prime)", () => {
  let c: ReturnType<typeof montar>;
  beforeEach(() => (c = montar()));
  const prime: EntradaAssinatura = { servicoId: "prime", nome: "Amazon Prime", categoriaId: "streaming", valor: "166,80", periodicidade: "anual", dataInicio: "2026-12-04" };
  const globo: EntradaAssinatura = { servicoId: "canaisglobo", nome: "Canais Globo", categoriaId: "streaming", valor: "29,90", periodicidade: "mensal", dataInicio: "2027-01-01" };
  const cadastrar = async (e: EntradaAssinatura) => {
    const r = await c.assinaturaService.cadastrar("u1", e);
    if (!r.ok) throw new Error("duplicada");
    return r.assinatura;
  };

  it("cadastra o extra ligado à principal; cada um com sua periodicidade e seu custo", async () => {
    const p = await cadastrar(prime);
    const g = await cadastrar({ ...globo, extraDe: p.id });
    expect(g.extraDe).toBe(p.id);
    expect(await c.assinaturaService.listarExtras("u1", p.id)).toHaveLength(1);
    const painel = await c.painelService.montar("u1");
    expect(painel.resumo.totalMensal).toBe(1390 + 2990); // Prime anual ÷ 12 + Globo mensal
  });

  it("cancelar a principal cancela os extras junto e tudo vira economia", async () => {
    const p = await cadastrar(prime);
    await cadastrar({ ...globo, extraDe: p.id });
    expect(await c.assinaturaService.confirmarCancelamento("u1", p.id)).toEqual(["Canais Globo"]);
    const painel = await c.painelService.montar("u1");
    expect(painel.ativas).toHaveLength(0);
    expect(painel.resumo.economiaAnual).toBe(16680 + 2990 * 12);
  });

  it("parar de acompanhar a principal mantém o extra, agora independente", async () => {
    const p = await cadastrar(prime);
    const g = await cadastrar({ ...globo, extraDe: p.id });
    await c.assinaturaService.encerrarAcompanhamento("u1", p.id);
    const depois = await c.assinaturaService.obter("u1", g.id);
    expect(depois.estaAtiva).toBe(true);
    expect(depois.extraDe).toBeNull();
  });

  it("só um nível: extra de extra, principal com extras e principal de outro usuário são recusados", async () => {
    const p = await cadastrar(prime);
    const g = await cadastrar({ ...globo, extraDe: p.id });
    await expect(cadastrar({ ...netflix, extraDe: g.id })).rejects.toThrow("já é um extra");
    const n = await cadastrar(netflix);
    await expect(c.assinaturaService.editar("u1", p.id, { extraDe: n.id })).rejects.toThrow("tem extras");
    await expect(c.assinaturaService.cadastrar("u2", { ...globo, extraDe: p.id })).rejects.toThrow("não encontrada");
  });

  it("editar pode ligar e desligar o extra", async () => {
    const p = await cadastrar(prime);
    const g = await cadastrar(globo);
    expect((await c.assinaturaService.editar("u1", g.id, { extraDe: p.id })).extraDe).toBe(p.id);
    expect((await c.assinaturaService.editar("u1", g.id, { extraDe: null })).extraDe).toBeNull();
  });
});
