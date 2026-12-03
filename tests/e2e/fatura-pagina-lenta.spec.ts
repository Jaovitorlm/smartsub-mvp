/**
 * Regressão: fatura escolhida antes de a página terminar de carregar o JavaScript (celular lento)
 * não pode se perder. Atrasa os scripts em 3 s e envia o PDF protegido logo no início.
 */
import { expect, test } from "@playwright/test";
import path from "node:path";
test("UC04: fatura escolhida antes de a página carregar continua sendo lida", async ({ page }) => {
  test.setTimeout(120_000);
  await page.goto("/criar-conta");
  await page.getByLabel("Seu nome").fill("Teste");
  await page.getByLabel("E-mail").fill(`e2e-${Date.now()}@exemplo.com`);
  await page.getByLabel("Senha").fill("Demo12345");
  await page.getByRole("checkbox").check();
  await page.getByRole("button", { name: "Criar conta" }).click();
  await page.getByRole("button", { name: "Continuar" }).click();
  await expect(page).toHaveURL(/adicionar/); // cadastro concluído antes de seguir
  try {
    // Segura os scripts até 3 s a partir de agora (uma janela só, para o atraso não somar entre arquivos).
    const libera = Date.now() + 3000;
    await page.route("**/_next/static/**/*.js", async (r) => { await new Promise((ok) => setTimeout(ok, Math.max(0, libera - Date.now()))); await r.continue(); });
    // O HTML chega inteiro (domcontentloaded não espera scripts assíncronos); o JavaScript continua retido.
    await page.goto("/adicionar/fatura", { waitUntil: "domcontentloaded" });
    await page.getByTestId("arquivo-fatura").setInputFiles(path.join(__dirname, "..", "fixtures", "fatura-exemplo-senha.pdf"), { timeout: 15_000 });
    await expect(page.getByTestId("pedir-senha")).toBeVisible({ timeout: 30_000 });
  } finally {
    await page.unrouteAll({ behavior: "ignoreErrors" });
    await page.goto("/perfil");
    await page.getByRole("button", { name: "Excluir conta e dados" }).click();
    await page.getByLabel("Digite EXCLUIR para confirmar").fill("EXCLUIR");
    await page.getByRole("button", { name: "Excluir definitivamente" }).click();
    await expect(page).toHaveURL(/entrar\?excluida=1/);
  }
});
