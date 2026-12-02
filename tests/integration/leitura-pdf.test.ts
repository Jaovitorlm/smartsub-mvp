/**
 * Integração com biblioteca externa: extrai o texto de um PDF real de fatura com o pdf.js
 * (mesma biblioteca usada no navegador) e passa pelo LeitorDeFatura.
 */
import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { LeitorDeFatura } from "@/domain/LeitorDeFatura";
import { SERVICOS } from "@/infrastructure/catalogoInicial";
import { montarLinhas, type PedacoDeTexto } from "@/infrastructure/ocr/linhasPdf";
import { traduzirErroDoPdf } from "@/infrastructure/ocr/pdfProtegido";

async function textoDoPdf(arquivo: string): Promise<string> {
  const pdfjs = await import("pdfjs-dist/legacy/build/pdf.mjs");
  const doc = await pdfjs.getDocument({ data: new Uint8Array(readFileSync(arquivo)), useSystemFonts: false }).promise;
  const pag = await doc.getPage(1);
  const { items } = await pag.getTextContent();
  return montarLinhas(items as PedacoDeTexto[]);
}

describe("Leitura do PDF de fatura de exemplo", () => {
  it("encontra as 6 assinaturas e ignora as 3 compras avulsas", async () => {
    const texto = await textoDoPdf(path.join(__dirname, "..", "fixtures", "fatura-exemplo.pdf"));
    expect(texto).toContain("02/11 NETFLIX.COM 51,90");
    const r = new LeitorDeFatura(SERVICOS, "2026-12-02").ler(texto);
    expect(r.candidatos.map((c) => c.servicoId)).toEqual(["netflix", "youtube", "canva", "smartfit", "icloud", "spotify"]);
    expect(r.avulsos).toHaveLength(3);
    expect(r.candidatos.find((c) => c.servicoId === "canva")?.valorCentavos).toBe(3500);
  });
});

describe("Fatura protegida por senha (C6, Itaú, Bradesco…)", () => {
  // Cópia da fatura de exemplo (dados fictícios) protegida com a senha 12345.
  const arquivo = path.join(__dirname, "..", "fixtures", "fatura-exemplo-senha.pdf");
  const abrir = async (senha?: string) => {
    const pdfjs = await import("pdfjs-dist/legacy/build/pdf.mjs");
    return pdfjs.getDocument({ data: new Uint8Array(readFileSync(arquivo)), password: senha }).promise;
  };
  const erroDe = (p: Promise<unknown>) => p.then(() => null, (e) => traduzirErroDoPdf(e));

  it("sem senha: o app identifica que precisa pedir a senha (não é 'imagem ruim')", async () => {
    expect((await erroDe(abrir()))?.motivo).toBe("precisa");
  });
  it("com senha errada: avisa que a senha está incorreta", async () => {
    expect((await erroDe(abrir("00000")))?.motivo).toBe("incorreta");
  });
  it("com a senha certa: abre e encontra as mesmas assinaturas", async () => {
    const doc = await abrir("12345");
    const { items } = await (await doc.getPage(1)).getTextContent();
    const r = new LeitorDeFatura(SERVICOS, "2026-12-02").ler(montarLinhas(items as PedacoDeTexto[]));
    expect(r.candidatos.map((c) => c.servicoId)).toEqual(["netflix", "youtube", "canva", "smartfit", "icloud", "spotify"]);
  });
  it("outros erros não são confundidos com senha", () => {
    expect(traduzirErroDoPdf(new Error("InvalidPDFException"))).toBeNull();
    expect(traduzirErroDoPdf(null)).toBeNull();
  });
});
