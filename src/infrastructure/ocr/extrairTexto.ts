/**
 * Extração de texto da fatura NO NAVEGADOR (o arquivo não sai do aparelho — privacy by design, US03).
 * - PDF com texto: lê a camada de texto direto (rápido e exato).
 * - PDF escaneado ou foto (.png/.jpg): OCR com Tesseract (português).
 */
import { montarLinhas, type PedacoDeTexto } from "./linhasPdf";
import { traduzirErroDoPdf } from "./pdfProtegido";

export { PdfProtegido } from "./pdfProtegido";

export type Progresso = (etapa: string, fracao: number) => void;

const TIPOS_ACEITOS = ["application/pdf", "image/png", "image/jpeg", "image/webp", "image/heic"];
export const TAMANHO_MAXIMO = 15 * 1024 * 1024;

export function validarArquivo(f: File): string | null {
  if (!TIPOS_ACEITOS.includes(f.type) && !/\.(pdf|png|jpe?g|webp)$/i.test(f.name)) return "Envie uma imagem (.png, .jpg) ou um PDF.";
  if (f.size > TAMANHO_MAXIMO) return "Arquivo muito grande (máximo 15 MB).";
  return null;
}

async function carregarPdfjs() {
  const pdfjs = await import("pdfjs-dist");
  pdfjs.GlobalWorkerOptions.workerSrc = "/vendor/pdf.worker.min.mjs";
  return pdfjs;
}

async function ocrDeImagem(fonte: Blob | HTMLCanvasElement, progresso: Progresso, base = 0, peso = 1): Promise<string> {
  const { createWorker } = await import("tesseract.js");
  const worker = await createWorker("por", 1, {
    logger: (m: { status: string; progress: number }) => {
      if (m.status === "recognizing text") progresso("Lendo o texto da imagem…", base + m.progress * peso);
      else progresso("Preparando a leitura…", base + 0.05 * peso);
    },
  });
  try {
    const { data } = await worker.recognize(fonte);
    return data.text;
  } finally {
    await worker.terminate();
  }
}

/**
 * @param senha senha do PDF, se a fatura for protegida. Usada só aqui, no navegador.
 * @throws PdfProtegido quando o PDF pede senha ou a senha informada está errada.
 */
export async function extrairTextoDoArquivo(arquivo: File, progresso: Progresso, senha?: string): Promise<string> {
  const ehPdf = arquivo.type === "application/pdf" || /\.pdf$/i.test(arquivo.name);
  if (!ehPdf) return ocrDeImagem(arquivo, progresso);

  progresso("Abrindo o PDF…", 0.05);
  const pdfjs = await carregarPdfjs();
  const tarefa = pdfjs.getDocument({ data: new Uint8Array(await arquivo.arrayBuffer()), password: senha || undefined });
  let doc;
  try {
    doc = await tarefa.promise;
  } catch (e) {
    await tarefa.destroy().catch(() => {});
    throw traduzirErroDoPdf(e) ?? e;
  }
  const paginas = Math.min(doc.numPages, 15); // faturas com vários cartões passam de 6 páginas
  let texto = "";
  for (let i = 1; i <= paginas; i++) {
    const pag = await doc.getPage(i);
    const conteudo = await pag.getTextContent();
    texto += montarLinhas(conteudo.items as PedacoDeTexto[]) + "\n";
    progresso("Lendo o PDF…", 0.1 + (0.8 * i) / paginas);
  }
  if (texto.replace(/\s/g, "").length > 40) {
    await tarefa.destroy();
    return texto;
  }
  // PDF escaneado (sem camada de texto): renderiza as páginas e aplica OCR.
  let ocr = "";
  for (let i = 1; i <= paginas; i++) {
    const pag = await doc.getPage(i);
    const vp = pag.getViewport({ scale: 2 });
    const canvas = document.createElement("canvas");
    canvas.width = vp.width;
    canvas.height = vp.height;
    await pag.render({ canvas, viewport: vp }).promise;
    ocr += (await ocrDeImagem(canvas, progresso, (i - 1) / paginas, 1 / paginas)) + "\n";
  }
  await tarefa.destroy();
  return ocr;
}
