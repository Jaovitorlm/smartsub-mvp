import { ErroDeValidacao } from "./erros";

/** Feedback enviado pelo botão flutuante: um problema encontrado ou uma sugestão, com a foto da tela (opcional). */
export type TipoFeedback = "problema" | "sugestao";

export const LIMITES_FEEDBACK = {
  textoMin: 3,
  textoMax: 1000,
  rotaMax: 200,
  /** Foto em data URL (JPEG reduzido no aparelho). ~900 mil caracteres ≈ 650 KB. */
  imagemMax: 900_000,
  contextoMax: 1500,
} as const;

export interface NovoFeedback {
  usuarioId: string;
  tipo: TipoFeedback;
  texto: string;
  /** Tela onde a pessoa estava ao tocar no botão (caminho + filtros), para localizar o problema. */
  rota: string;
  imagem: string | null;
  /** Dados técnicos coletados automaticamente: aparelho, tamanho da tela, modo acessível, versão. */
  contexto: Record<string, string>;
}

const IMAGEM = /^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/]+=*$/;

/** Valida e normaliza o que veio da tela. Lança ErroDeValidacao com a mensagem para o usuário. */
export function criarFeedback(usuarioId: string, e: { tipo?: unknown; texto?: unknown; rota?: unknown; imagem?: unknown; contexto?: unknown }): NovoFeedback {
  const tipo = e.tipo === "problema" || e.tipo === "sugestao" ? e.tipo : null;
  if (!tipo) throw new ErroDeValidacao("Escolha se é um problema ou uma sugestão.", "tipo");

  const texto = typeof e.texto === "string" ? e.texto.trim().replace(/\s+\n/g, "\n") : "";
  if (texto.length < LIMITES_FEEDBACK.textoMin) throw new ErroDeValidacao("Conte um pouco mais sobre o que aconteceu.", "texto");
  if (texto.length > LIMITES_FEEDBACK.textoMax) throw new ErroDeValidacao(`Use até ${LIMITES_FEEDBACK.textoMax} caracteres.`, "texto");

  const rotaBruta = typeof e.rota === "string" ? e.rota.trim() : "";
  const rota = rotaBruta.startsWith("/") ? rotaBruta.slice(0, LIMITES_FEEDBACK.rotaMax) : "/";

  let imagem: string | null = null;
  if (e.imagem !== null && e.imagem !== undefined && e.imagem !== "") {
    if (typeof e.imagem !== "string" || !IMAGEM.test(e.imagem)) throw new ErroDeValidacao("A foto da tela não pôde ser lida. Tente enviar sem ela.", "imagem");
    if (e.imagem.length > LIMITES_FEEDBACK.imagemMax) throw new ErroDeValidacao("A foto da tela ficou grande demais. Tente enviar sem ela.", "imagem");
    imagem = e.imagem;
  }

  // Só pares texto → texto curtos; o resto é descartado (nada de objetos arbitrários vindos do navegador).
  const contexto: Record<string, string> = {};
  if (e.contexto && typeof e.contexto === "object") {
    let total = 0;
    for (const [k, v] of Object.entries(e.contexto as Record<string, unknown>).slice(0, 12)) {
      if (typeof v !== "string" && typeof v !== "number" && typeof v !== "boolean") continue;
      const valor = String(v).slice(0, 300);
      total += k.length + valor.length;
      if (total > LIMITES_FEEDBACK.contextoMax) break;
      contexto[k.slice(0, 40)] = valor;
    }
  }

  return { usuarioId, tipo, texto, rota, imagem, contexto };
}
