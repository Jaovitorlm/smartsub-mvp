/**
 * Integração com biblioteca externa: extrai o texto de um PDF real de fatura com o pdf.js
 * (mesma biblioteca usada no navegador) e passa pelo LeitorDeFatura.
 */
import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { LeitorDeFatura } from "@/domain/LeitorDeFatura";
import { SERVICOS } from "@/infrastructure/catalogoInicial";

async function textoDoPdf(arquivo: string): Promise<string> {
  const pdfjs = await import("pdfjs-dist/legacy/build/pdf.mjs");
  const doc = await pdfjs.getDocument({ data: new Uint8Array(readFileSync(arquivo)), useSystemFonts: false }).promise;
  const pag = await doc.getPage(1);
  const { items } = await pag.getTextContent();
  const linhas = new Map<number, { x: number; s: string }[]>();
  for (const it of items as { str: string; transform: number[] }[]) {
    if (!it.str.trim()) continue;
    const y = Math.round(it.transform[5] / 3) * 3;
    linhas.set(y, [...(linhas.get(y) ?? []), { x: it.transform[4], s: it.str }]);
  }
  return [...linhas.entries()].sort((a, b) => b[0] - a[0]).map(([, p]) => p.sort((a, b) => a.x - b.x).map((q) => q.s).join(" ")).join("\n");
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
