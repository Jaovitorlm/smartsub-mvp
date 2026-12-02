/**
 * Roteiro do VÍDEO DE DEMONSTRAÇÃO do MVP (Entrega 02, item 2.1).
 * Roda o app de verdade (não é simulação) e grava em demo-video/. Uso: npm run video:demo
 * Uma legenda no topo explica cada etapa e cita a história de usuário atendida.
 */
import { expect, type Page, test } from "@playwright/test";
import path from "node:path";

const email = `demo-${Date.now()}@exemplo.com`;

async function legenda(page: Page, titulo: string, texto: string, ms = 2600) {
  await page.evaluate(([t, x]) => {
    let el = document.getElementById("legenda-demo");
    if (!el) {
      el = document.createElement("div");
      el.id = "legenda-demo";
      el.style.cssText = "position:fixed;left:10px;right:10px;bottom:96px;z-index:9999;background:rgba(29,43,44,.94);color:#fff;border-radius:16px;padding:12px 14px;font:600 14px/1.35 Nunito,system-ui,sans-serif;box-shadow:0 10px 30px rgba(0,0,0,.3);pointer-events:none";
      document.body.appendChild(el);
    }
    el.innerHTML = `<div style="color:#F2A068;font-size:11.5px;letter-spacing:.06em;text-transform:uppercase;margin-bottom:3px">${t}</div>${x}`;
  }, [titulo, texto]);
  await page.waitForTimeout(ms);
}
const semLegenda = (page: Page) => page.evaluate(() => document.getElementById("legenda-demo")?.remove());

test("vídeo de demonstração do SmartSub", async ({ page }) => {
  test.setTimeout(300_000);

  // Abertura
  await page.goto("/entrar");
  await legenda(page, "SmartSub · MVP", "Gestão de assinaturas: painel de gastos, leitura de fatura, aviso antes da renovação e atalho oficial para cancelar.", 4000);

  // US01 / UC01
  await page.goto("/criar-conta");
  await legenda(page, "US01 · Criar conta", "Só nome, e-mail e senha. Sem CPF, cartão ou senha de banco. O consentimento da LGPD é obrigatório.");
  await page.getByLabel("Seu nome").pressSequentially("Henrique", { delay: 60 });
  await page.getByLabel("E-mail").pressSequentially(email, { delay: 25 });
  await page.getByLabel("Senha").pressSequentially("Demo12345", { delay: 50 });
  await page.getByRole("checkbox").check();
  await semLegenda(page);
  await page.getByRole("button", { name: "Criar conta" }).click();
  await expect(page).toHaveURL(/boas-vindas/);
  await legenda(page, "US01 · Modo acessível", "Na primeira vez, o app oferece texto 25% maior e alto contraste, com prévia ao vivo.");
  await page.locator("label.setting").first().click();
  await page.waitForTimeout(1200);
  await page.locator("label.setting").first().click();
  await page.getByRole("button", { name: "Continuar" }).click();

  // US02 / UC03
  await expect(page).toHaveURL(/adicionar/);
  await legenda(page, "US02 · Cadastro guiado", "Duas formas de adicionar: ler a fatura do cartão ou cadastrar pelo catálogo.");
  await page.getByRole("link", { name: /Cadastrar manualmente/ }).click();
  await legenda(page, "US02 · Catálogo", "Escolhendo o serviço, o app já preenche logo, categoria e preço de referência.", 2000);
  await page.getByRole("button", { name: "Netflix" }).click();
  await page.waitForTimeout(1200);
  await semLegenda(page);
  await page.getByRole("button", { name: "Salvar assinatura" }).click();
  await expect(page.getByTestId("total-mensal")).toContainText("R$ 51,90");
  await page.waitForTimeout(1200);

  // US03 / UC04 / UC05
  await page.goto("/adicionar/fatura");
  await legenda(page, "US03 · Leitura de fatura", "O PDF ou a foto da fatura é lido no próprio aparelho. O arquivo não é enviado nem guardado.");
  await page.getByTestId("dica-varias").scrollIntoViewIfNeeded();
  await legenda(page, "US03 · Várias faturas de uma vez", "Até 6 faturas: vários meses do mesmo cartão (pega o que se repete e planos anuais) ou uma de cada cartão. PDFs com senha também abrem.", 3800);
  await page.getByTestId("arquivo-fatura").setInputFiles(path.join(__dirname, "..", "fixtures", "fatura-exemplo.pdf"));
  await expect(page.getByTestId("resumo-leitura")).toBeVisible();
  await legenda(page, "UC05 · Conferência", "Encontrou as assinaturas, ignorou compras avulsas (iFood, Uber, Mercado Livre) e avisou que a Netflix já estava cadastrada.", 3800);
  await page.getByTestId("candidato").filter({ hasText: "iCloud" }).scrollIntoViewIfNeeded();
  await legenda(page, "UC05 · Nada é salvo sem conferir", "“APPLE.COM/BILL” pode ser mais de um serviço: o app pede para o usuário confirmar.", 3200);
  await page.getByRole("checkbox", { name: "Incluir Smart Fit" }).uncheck();
  await semLegenda(page);
  await page.getByRole("button", { name: /Salvar 4 assinaturas/ }).click();
  await expect(page).toHaveURL(/\?salvo=1/);

  // US04 / UC08
  await legenda(page, "US04 · Painel de gastos", "Total por mês e por ano, gráfico por categoria e a próxima renovação em destaque.", 3600);
  await page.getByRole("button", { name: "Maior valor" }).click();
  await legenda(page, "US04 · Ordenação e filtro", "Ordena por vencimento, maior valor ou A–Z, e filtra tocando na categoria.", 2400);
  await page.locator(".legend button").first().click();
  await page.waitForTimeout(1500);
  await page.getByRole("link", { name: /Limpar/ }).click();

  // Planos com extras e serviços incluídos
  await page.goto("/adicionar/manual");
  await page.getByRole("button", { name: "Amazon Prime", exact: true }).click();
  await page.getByLabel("Valor (R$)").fill("166,80");
  await page.getByLabel("Cobrança", { exact: true }).selectOption("anual");
  await legenda(page, "Plano anual e incluídos", "Amazon Prime anual entra no total como 1/12 por mês. O Prime Video vem incluído, sem cobrança própria.", 3200);
  await semLegenda(page);
  await page.getByRole("button", { name: "Salvar assinatura" }).click();
  await expect(page).toHaveURL(/salvo=1/);
  await page.goto("/adicionar/manual");
  await page.getByRole("button", { name: "Canais Globo", exact: true }).click();
  await page.getByLabel("É um extra de (opcional)").scrollIntoViewIfNeeded();
  await legenda(page, "Extras cobrados à parte", "Canais Globo é cobrado todo mês pela Amazon e só funciona com o Prime: o app já sugere ligar os dois.", 3400);
  await semLegenda(page);
  await page.getByRole("button", { name: "Salvar assinatura" }).click();
  await expect(page).toHaveURL(/salvo=1/);
  await page.getByTestId("item-assinatura").filter({ hasText: "Amazon Prime" }).first().click();
  await page.getByTestId("extras").scrollIntoViewIfNeeded();
  await legenda(page, "Extras cobrados à parte", "No Prime aparecem os extras e o custo somado. Se cancelar o Prime, o app avisa que o canal sai junto.", 3400);
  await semLegenda(page);
  await page.goto("/");

  // US05 / UC10 + UC11 / US06 / US07
  await page.getByTestId("item-assinatura").filter({ hasText: "YouTube Premium" }).click();
  await legenda(page, "US05 · Aviso de renovação", "Cada assinatura avisa com a antecedência escolhida (48 h por padrão), também por notificação no celular.", 3200);
  await page.locator("#cancelar").scrollIntoViewIfNeeded();
  await legenda(page, "US06 · Atalho de cancelamento", "Link oficial do serviço e passo a passo. O SmartSub não cancela por você: leva direto ao lugar certo.", 3600);
  await legenda(page, "US07 · Contingência", "Se o link falhar, o usuário reporta e o passo a passo continua disponível. Os links são verificados todo dia.", 3000);
  await semLegenda(page);
  await page.getByTestId("ja-cancelei").click();
  await page.waitForTimeout(1500);
  await page.getByTestId("confirmar-cancelamento").click();
  await expect(page).toHaveURL(/relatorios/);
  await legenda(page, "Relatórios", "Cancelada pelo atalho do app, a assinatura vira economia anual registrada.", 3400);

  // Onde mais procurar
  await page.goto("/adicionar/onde-procurar");
  await legenda(page, "Onde mais procurar", "Lembrete dos cartões (só um apelido, salvo no aparelho) e links oficiais de Google Play, Apple, Amazon, Mercado Livre e PayPal.", 3600);
  await page.getByLabel("Apelido do cartão").pressSequentially("Cartão roxo", { delay: 50 });
  await page.getByRole("button", { name: "Adicionar" }).click();
  await page.waitForTimeout(1200);
  await page.getByTestId("lugares").scrollIntoViewIfNeeded();
  await page.waitForTimeout(1800);
  await semLegenda(page);

  // Calendário
  await page.goto("/calendario");
  await legenda(page, "Calendário", "Todas as cobranças do mês, dia a dia.", 2600);

  // UC09 / UC12 / UC13
  await page.goto("/perfil");
  await legenda(page, "Perfil e privacidade", "Antecedência do aviso, acessibilidade, notificações no celular e exclusão total dos dados (LGPD).", 3600);
  await page.getByRole("switch", { name: "Texto ampliado" }).click();
  await page.waitForTimeout(1600);
  await page.getByRole("switch", { name: "Texto ampliado" }).click();
  await page.waitForTimeout(800);

  // Limpeza da conta de demonstração
  await semLegenda(page);
  await page.getByRole("button", { name: "Excluir conta e dados" }).click();
  await page.getByLabel("Digite EXCLUIR para confirmar").pressSequentially("EXCLUIR", { delay: 80 });
  await page.getByRole("button", { name: "Excluir definitivamente" }).click();
  await expect(page).toHaveURL(/entrar\?excluida=1/);
  await legenda(page, "SmartSub", "Testado com 131 testes automatizados de unidade e integração e testes ponta a ponta, com CI/CD no GitHub Actions.", 3600);
});
