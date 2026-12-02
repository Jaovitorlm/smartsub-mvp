/**
 * Teste de sistema (ponta a ponta), caixa-preta: percorre o fluxo principal como um usuário real.
 * Casos de teste derivados dos casos de uso UC01, UC03, UC04/UC05, UC08, UC11/US06 e UC13.
 */
import { expect, test } from "@playwright/test";
import path from "node:path";

const email = `e2e-${Date.now()}@exemplo.com`;
const senha = "Teste1234";

test.describe.configure({ mode: "serial" });

test("UC01: criar conta exige consentimento e leva ao modo acessível", async ({ page }) => {
  await page.goto("/criar-conta");
  await page.getByLabel("Seu nome").fill("Henrique");
  await page.getByLabel("E-mail").fill(email);
  await page.getByLabel("Senha").fill(senha);
  await page.getByRole("button", { name: "Criar conta" }).click();
  await expect(page.locator("p[role=alert]")).toContainText("termos de uso");

  await page.getByRole("checkbox").check();
  await page.getByRole("button", { name: "Criar conta" }).click();
  await expect(page).toHaveURL(/boas-vindas/);
  await expect(page.getByText("Texto ampliado")).toBeVisible();
  await page.getByRole("button", { name: "Continuar" }).click();
  await expect(page).toHaveURL(/adicionar/);
});

test("fluxo completo: cadastro manual, fatura, painel, cancelamento e exclusão", async ({ page }) => {
  // UC02: entrar
  await page.goto("/entrar");
  await page.getByLabel("E-mail").fill(email);
  await page.getByLabel("Senha").fill(senha);
  await page.getByRole("button", { name: "Entrar" }).click();
  await expect(page.getByTestId("painel-vazio")).toBeVisible();

  // UC03: cadastro manual pelo catálogo
  await page.goto("/adicionar/manual");
  await page.getByRole("button", { name: "Netflix" }).click();
  await expect(page.getByLabel("Valor (R$)")).toHaveValue("51,90");
  await page.getByRole("button", { name: "Salvar assinatura" }).click();
  await expect(page).toHaveURL(/\?salvo=1/);
  await expect(page.getByTestId("total-mensal")).toContainText("R$ 51,90");

  // UC03 3b: duplicada pede confirmação
  await page.goto("/adicionar/manual");
  await page.getByRole("button", { name: "Netflix" }).click();
  await page.getByRole("button", { name: "Salvar assinatura" }).click();
  await expect(page.locator("p[role=alert]")).toContainText("Você já acompanha");
  await page.goto("/");

  // UC04/UC05: importar fatura (PDF com texto)
  // UC04 com PDF protegido por senha (como os do C6): pede a senha, recusa a errada e abre com a certa.
  await page.goto("/adicionar/fatura");
  await expect(page.getByTestId("dica-varias")).toContainText("Vários meses do mesmo cartão");
  await page.getByTestId("arquivo-fatura").setInputFiles(path.join(__dirname, "..", "fixtures", "fatura-exemplo-senha.pdf"));
  await expect(page.getByTestId("pedir-senha")).toBeVisible();
  await page.getByLabel("Senha do PDF").fill("00000");
  await page.getByRole("button", { name: "Abrir fatura" }).click();
  await expect(page.locator("p[role=alert]")).toContainText("Senha incorreta");
  await page.getByLabel("Senha do PDF").fill("12345");
  await page.getByRole("button", { name: "Abrir fatura" }).click();
  await expect(page.getByTestId("resumo-leitura")).toContainText("Já cadastradas: Netflix");
  const candidatos = page.getByTestId("candidato");
  await expect(candidatos).toHaveCount(5); // YouTube, Canva, Smart Fit, iCloud+, Spotify
  await expect(page.getByText("Compras avulsas ignoradas: 3")).toBeVisible();
  await page.getByRole("checkbox", { name: "Incluir Smart Fit" }).uncheck();
  await page.getByRole("button", { name: "Salvar 4 assinaturas" }).click();
  await expect(page).toHaveURL(/\?salvo=1/);

  // UC08: painel com total e ordenação
  await expect(page.getByTestId("item-assinatura")).toHaveCount(5);
  await expect(page.getByTestId("total-mensal")).toContainText("R$ 143,60"); // 51,90 + 26,90 + 35,00 + 5,90 + 23,90
  await page.getByRole("button", { name: "Maior valor" }).click();
  await expect(page.getByTestId("item-assinatura").first()).toContainText("Netflix");

  // Ao tocar numa categoria da legenda, o card mostra o gasto só dela
  await page.locator(".legend").getByRole("button", { name: /Música/ }).click();
  await expect(page).toHaveURL(/cat=musica/);
  await expect(page.getByText("Gasto com Música")).toBeVisible();
  await expect(page.getByTestId("total-mensal")).toContainText("R$ 50,80"); // YouTube 26,90 + Spotify 23,90
  await expect(page.getByTestId("item-assinatura")).toHaveCount(2);
  await page.getByRole("button", { name: "Limpar" }).click();
  await expect(page.getByTestId("total-mensal")).toContainText("R$ 143,60");

  // Botão flutuante de feedback: foto da tela, marcação com o dedo e envio
  await page.getByTestId("botao-feedback").click();
  const foto = page.getByTestId("foto-feedback");
  await expect(foto).toBeVisible();
  const caixa = (await foto.boundingBox())!;
  await page.mouse.move(caixa.x + 40, caixa.y + 40);
  await page.mouse.down();
  await page.mouse.move(caixa.x + 120, caixa.y + 90, { steps: 5 });
  await page.mouse.up();
  await expect(page.getByRole("button", { name: "Desfazer" })).toBeVisible();
  await page.getByRole("button", { name: "Tenho uma sugestão" }).click();
  await page.getByTestId("texto-feedback").fill("Teste automático: mostrar o gasto por cartão.");
  await page.getByRole("button", { name: "Enviar" }).click();
  await expect(page.getByText("Obrigado! Recebemos sua mensagem.")).toBeVisible();

  // UC11 / US06: como cancelar → confirmar cancelamento → economia
  await page.getByTestId("item-assinatura").filter({ hasText: "YouTube Premium" }).click();
  await expect(page.getByTestId("ir-para-cancelamento")).toHaveAttribute("href", "https://www.youtube.com/paid_memberships");
  await expect(page.getByText("O SmartSub não cancela por você")).toBeVisible();
  await page.getByTestId("ja-cancelei").click();
  await page.getByTestId("confirmar-cancelamento").click();
  await expect(page).toHaveURL(/relatorios/);
  await expect(page.getByTestId("economia-anual")).toContainText("R$ 322,80");

  // Serviços incluídos e período grátis: Meli+ (inclui Disney+) ainda no período grátis não soma no total.
  await page.goto("/adicionar/manual");
  await page.getByRole("button", { name: "Meli+", exact: true }).click();
  await expect(page.getByLabel("Inclui (opcional)")).toHaveValue("Disney+");
  await page.getByLabel("Valor (R$)").fill("19,00");
  await page.getByLabel("Próxima cobrança").fill("2099-01-10");
  await page.getByRole("checkbox", { name: /Estou no período grátis/ }).check();
  await page.getByRole("button", { name: "Salvar assinatura" }).click();
  await expect(page).toHaveURL(/\?salvo=1/);
  await expect(page.getByTestId("total-mensal")).toContainText("R$ 116,70"); // 143,60 - YouTube 26,90; Meli+ ainda grátis
  await page.getByTestId("item-assinatura").filter({ hasText: "Meli+" }).click();
  await expect(page.getByTestId("incluidos")).toContainText("Inclui Disney+");
  await expect(page.getByText(/grátis até/)).toBeVisible();

  // Extra ligado à principal: Canais Globo (mensal) é extra do Amazon Prime (anual).
  await page.goto("/adicionar/manual");
  await page.getByRole("button", { name: "Amazon Prime", exact: true }).click();
  await page.getByLabel("Valor (R$)").fill("166,80");
  await page.getByLabel("Cobrança", { exact: true }).selectOption("anual");
  await page.getByRole("button", { name: "Salvar assinatura" }).click();
  await expect(page).toHaveURL(/salvo=1/);
  await page.goto("/adicionar/manual");
  await page.getByRole("button", { name: "Canais Globo", exact: true }).click();
  await expect(page.getByLabel("É um extra de (opcional)")).toHaveText(/Amazon Prime/);
  await expect(page.getByLabel("É um extra de (opcional)").locator("option:checked")).toHaveText("Amazon Prime");
  await page.getByRole("button", { name: "Salvar assinatura" }).click();
  await expect(page).toHaveURL(/salvo=1/);
  await expect(page.getByTestId("item-assinatura").filter({ hasText: "Canais Globo" })).toContainText("extra do Amazon Prime");
  await page.getByTestId("item-assinatura").filter({ hasText: "Amazon Prime" }).first().click();
  await expect(page.getByTestId("extras")).toContainText("Canais Globo");
  await page.getByTestId("ja-cancelei").click();
  await expect(page.getByTestId("aviso-extras")).toContainText("Canais Globo");
  await page.getByTestId("confirmar-cancelamento").click();
  await expect(page.getByText(/junto com 1 extra que dependia dela/)).toBeVisible();

  // Onde mais procurar: lembrete de cartões (fica só no aparelho) e lojas oficiais
  await page.goto("/adicionar/onde-procurar");
  await expect(page.getByTestId("lugares").getByRole("listitem")).toHaveCount(7);
  await page.getByLabel("Apelido do cartão").fill("Cartão teste");
  await page.getByRole("button", { name: "Adicionar" }).click();
  await expect(page.getByRole("link", { name: "Ler a fatura que falta" })).toBeVisible();

  // UC13: excluir conta e dados (limpa o usuário de teste)
  await page.goto("/perfil");
  await page.getByRole("button", { name: "Excluir conta e dados" }).click();
  await page.getByLabel("Digite EXCLUIR para confirmar").fill("EXCLUIR");
  await page.getByRole("button", { name: "Excluir definitivamente" }).click();
  await expect(page).toHaveURL(/entrar\?excluida=1/);
});

test("rotas protegidas redirecionam para o login", async ({ page }) => {
  await page.goto("/relatorios");
  await expect(page).toHaveURL(/entrar\?proximo=%2Frelatorios/);
});
