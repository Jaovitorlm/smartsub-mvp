/** Feedback pelo botão flutuante: validação, envio e leitura restrita ao administrador. */
import { beforeEach, describe, expect, it } from "vitest";
import { FeedbackService } from "@/application/FeedbackService";
import { criarFeedback, LIMITES_FEEDBACK } from "@/domain/Feedback";
import { ErroDePermissao, ErroDeValidacao } from "@/domain/erros";
import type { Usuario } from "@/domain/Usuario";
import { AssinaturasEmMemoria, FeedbacksEmMemoria, UsuariosEmMemoria } from "@/infrastructure/memory/repositoriosEmMemoria";

const usuario = (id: string, ehAdmin = false): Usuario => ({
  id, nome: id, email: `${id}@ufu.br`, antecedenciaAlertaDias: 2, textoAmpliado: false, altoContraste: false,
  onboardingConcluido: true, consentimentoEm: "2026-12-01", ehAdmin,
});
const FOTO = "data:image/jpeg;base64,/9j/4AAQSkZJRgABAQAAAQABAAD=";

describe("Feedback (bug/sugestão)", () => {
  let feedbacks: FeedbacksEmMemoria;
  let servico: FeedbackService;
  beforeEach(() => {
    feedbacks = new FeedbacksEmMemoria();
    const usuarios = new UsuariosEmMemoria(new AssinaturasEmMemoria());
    usuarios.dados.set("u1", usuario("u1"));
    usuarios.dados.set("adm", usuario("adm", true));
    servico = new FeedbackService(feedbacks, usuarios);
  });

  it("salva problema com foto, tela e contexto do aparelho", async () => {
    await servico.enviar("u1", { tipo: "problema", texto: "  O gráfico não filtra  ", rota: "/?cat=musica", imagem: FOTO, contexto: { tela: "390x844", textoAmpliado: "false" } });
    const [f] = await servico.listarAbertos("adm");
    expect(f).toMatchObject({ tipo: "problema", texto: "O gráfico não filtra", rota: "/?cat=musica", comImagem: true, contexto: { tela: "390x844" } });
    expect((await servico.detalhar("adm", f.id)).imagem).toBe(FOTO);
  });

  it("aceita sugestão sem foto", async () => {
    await servico.enviar("u1", { tipo: "sugestao", texto: "Mostrar gasto por cartão", rota: "/relatorios", imagem: null, contexto: {} });
    expect((await servico.listarAbertos("adm"))[0].comImagem).toBe(false);
  });

  it("recusa tipo, texto e foto inválidos com mensagem para o usuário", () => {
    expect(() => criarFeedback("u1", { tipo: "outro", texto: "abc" })).toThrow(ErroDeValidacao);
    expect(() => criarFeedback("u1", { tipo: "problema", texto: "a" })).toThrow("Conte um pouco mais");
    expect(() => criarFeedback("u1", { tipo: "problema", texto: "x".repeat(LIMITES_FEEDBACK.textoMax + 1) })).toThrow(ErroDeValidacao);
    expect(() => criarFeedback("u1", { tipo: "problema", texto: "texto ok", imagem: "javascript:alert(1)" })).toThrow("foto");
    expect(() => criarFeedback("u1", { tipo: "problema", texto: "texto ok", imagem: `data:image/jpeg;base64,${"A".repeat(LIMITES_FEEDBACK.imagemMax)}` })).toThrow("grande");
  });

  it("normaliza rota e descarta contexto que não é texto simples", () => {
    const f = criarFeedback("u1", { tipo: "sugestao", texto: "texto ok", rota: "https://evil.com", contexto: { tela: "390x844", obj: { a: 1 } as unknown as string } });
    expect(f.rota).toBe("/");
    expect(f.contexto).toEqual({ tela: "390x844" });
  });

  it("só o administrador lê e resolve", async () => {
    await servico.enviar("u1", { tipo: "problema", texto: "Erro ao salvar", rota: "/", imagem: null, contexto: {} });
    await expect(servico.listarAbertos("u1")).rejects.toThrow(ErroDePermissao);
    const [f] = await servico.listarAbertos("adm");
    await expect(servico.resolver("u1", f.id)).rejects.toThrow(ErroDePermissao);
    await servico.resolver("adm", f.id);
    expect(await servico.listarAbertos("adm")).toHaveLength(0);
  });
});
