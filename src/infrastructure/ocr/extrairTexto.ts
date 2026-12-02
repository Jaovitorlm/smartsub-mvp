/**
 * Extração de texto da fatura NO NAVEGADOR (o arquivo não sai do aparelho — privacy by design, US03).
 * - PDF com texto: lê a camada de texto direto (rápido e exato).
 * - PDF escaneado ou foto (.png/.jpg): OCR com Tesseract (português).
 */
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

/** Agrupa os pedaços de texto do PDF em linhas, pela posição vertical. */
function montarLinhas(itens: { str: string; transform: number[] }[]): string {
  const linhas = new Map<number, { x: number; s: string }[]>();
  for (const it of itens) {
    if (!it.str.trim()) continue;
    const y = Math.round(it.transform[5] / 3) * 3; // tolerância de 3 pt
    const x = it.transform[4];
    linhas.set(y, [...(linhas.get(y) ?? []), { x, s: it.str }]);
  }
  return [...linhas.entries()]
    .sort((a, b) => b[0] - a[0])
    .map(([, partes]) => partes.sort((a, b) => a.x - b.x).map((p) => p.s.trim()).join(" "))
    .join("\n");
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

export async function extrairTextoDoArquivo(arquivo: File, progresso: Progresso): Promise<string> {
  const ehPdf = arquivo.type === "application/pdf" || /\.pdf$/i.test(arquivo.name);
  if (!ehPdf) return ocrDeImagem(arquivo, progresso);

  progresso("Abrindo o PDF…", 0.05);
  const pdfjs = await carregarPdfjs();
  const tarefa = pdfjs.getDocument({ data: new Uint8Array(await arquivo.arrayBuffer()) });
  const doc = await tarefa.promise;
  const paginas = Math.min(doc.numPages, 6);
  let texto = "";
  for (let i = 1; i <= paginas; i++) {
    const pag = await doc.getPage(i);
    const conteudo = await pag.getTextContent();
    texto += montarLinhas(conteudo.items as { str: string; transform: number[] }[]) + "\n";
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
