/**
 * Faturas protegidas por senha (comum em C6, Itaú, Bradesco, Santander…).
 * A senha é usada só no navegador para abrir o PDF: não vai para o servidor e não é guardada.
 */
export type MotivoSenha = "precisa" | "incorreta";

export class PdfProtegido extends Error {
  constructor(readonly motivo: MotivoSenha) {
    super(motivo === "incorreta" ? "Senha do PDF incorreta." : "O PDF está protegido por senha.");
    this.name = "PdfProtegido";
  }
}

/** Traduz o erro do pdf.js (PasswordException: 1 = precisa de senha, 2 = senha incorreta). */
export function traduzirErroDoPdf(e: unknown): PdfProtegido | null {
  const x = e as { name?: string; code?: number } | null;
  if (x?.name !== "PasswordException") return null;
  return new PdfProtegido(x.code === 2 ? "incorreta" : "precisa");
}
