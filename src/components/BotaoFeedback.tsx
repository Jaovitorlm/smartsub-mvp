"use client";
import { usePathname, useSearchParams } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { enviarFeedback } from "@/app/acoes";
import { LIMITES_FEEDBACK, type TipoFeedback } from "@/domain/Feedback";
import { Icone } from "./icones";

type Traco = { x: number; y: number }[];
const LARGURA_FINAL = 720; // px da foto enviada: nítida o bastante e leve para o servidor

/**
 * Botão flutuante de feedback. Ao tocar, tira a foto da tela visível ANTES de abrir o formulário
 * (então a foto mostra exatamente onde a pessoa estava), guarda a rota e dados do aparelho, e deixa
 * a pessoa circular com o dedo onde está o problema ou onde entraria a melhoria.
 */
export function BotaoFeedback() {
  const path = usePathname();
  const busca = useSearchParams();
  const dialogo = useRef<HTMLDialogElement>(null);
  const tela = useRef<HTMLCanvasElement>(null);
  const foto = useRef<HTMLCanvasElement | null>(null);
  const tracos = useRef<Traco[]>([]);
  const [capturando, setCapturando] = useState(false);
  const [temFoto, setTemFoto] = useState(false);
  const [anexar, setAnexar] = useState(true);
  const [tipo, setTipo] = useState<TipoFeedback>("problema");
  const [texto, setTexto] = useState("");
  const [enviando, setEnviando] = useState(false);
  const [erro, setErro] = useState<string | null>(null);
  const [obrigado, setObrigado] = useState(false);
  const [nMarcas, setNMarcas] = useState(0);
  const rota = `${path}${busca.size ? `?${busca}` : ""}`;

  // Redesenha a foto + marcações no canvas visível.
  function desenhar() {
    const c = tela.current;
    const f = foto.current;
    if (!c || !f) return;
    c.width = f.width;
    c.height = f.height;
    const g = c.getContext("2d")!;
    g.drawImage(f, 0, 0);
    g.lineCap = "round";
    g.lineJoin = "round";
    g.strokeStyle = "#E8590C";
    g.lineWidth = Math.max(4, f.width / 90);
    for (const t of tracos.current) {
      g.beginPath();
      t.forEach((p, i) => (i ? g.lineTo(p.x, p.y) : g.moveTo(p.x, p.y)));
      g.stroke();
    }
  }
  useEffect(() => {
    if (temFoto && anexar) desenhar();
  });

  async function abrir() {
    setCapturando(true);
    setErro(null);
    tracos.current = [];
    setNMarcas(0);
    foto.current = null;
    try {
      const { toCanvas } = await import("html-to-image");
      const pr = Math.min(2, window.devicePixelRatio || 1);
      const corpo = document.body;
      // Captura a página e recorta só o trecho que estava na tela. A barra de abas e o próprio botão ficam de fora.
      const inteira = await toCanvas(corpo, {
        pixelRatio: pr,
        backgroundColor: getComputedStyle(corpo).backgroundColor || "#EFF3F2",
        filter: (n) => !(n instanceof HTMLElement && (n.dataset.semCaptura !== undefined || n.classList.contains("tabbar") || n.classList.contains("carregando"))),
      });
      const escala = inteira.width / corpo.scrollWidth;
      const y = Math.round(window.scrollY * escala);
      const h = Math.min(Math.round(window.innerHeight * escala), inteira.height - y);
      // Na largura, só até o fim da coluna do conteúdo: à direita é fundo vazio e deixaria a tela minúscula na foto.
      // No computador o menu lateral entra (é parte da tela); no celular a barra de abas fica de fora.
      const menu = document.querySelector<HTMLElement>(".tabbar");
      const comMenu = !!menu && window.matchMedia("(min-width: 1024px)").matches;
      const area = document.querySelector("main.screen")?.getBoundingClientRect();
      const x0 = area && !comMenu ? Math.max(0, Math.round((area.left + window.scrollX - 16) * escala)) : 0;
      const x1 = area ? Math.min(inteira.width, Math.round((area.right + window.scrollX + 16) * escala)) : inteira.width;
      const w = x1 - x0;
      const k = Math.min(1, LARGURA_FINAL / w);
      const recorte = document.createElement("canvas");
      recorte.width = Math.round(w * k);
      recorte.height = Math.round(h * k);
      const g = recorte.getContext("2d")!;
      g.drawImage(inteira, x0, y, w, h, 0, 0, recorte.width, recorte.height);
      if (comMenu) {
        // O menu é fixo na tela: capturado à parte e desenhado no canto, igual a onde a pessoa o vê.
        const m = await toCanvas(menu, { pixelRatio: pr, backgroundColor: getComputedStyle(menu).backgroundColor });
        g.drawImage(m, 0, 0, m.width * k, m.height * k);
      }
      foto.current = recorte;
      setTemFoto(true);
      setAnexar(true);
    } catch {
      setTemFoto(false); // sem foto o feedback ainda vai; o formulário avisa
    }
    setCapturando(false);
    dialogo.current?.showModal();
    // No computador o cursor já vai para o texto (sem o anel de foco no primeiro botão); no celular não, para o teclado não cobrir a foto.
    if (window.matchMedia("(pointer: fine)").matches) dialogo.current?.querySelector("textarea")?.focus();
  }

  // Desenho com o dedo (ou mouse) sobre a foto, em coordenadas da imagem.
  function ponto(e: React.PointerEvent<HTMLCanvasElement>) {
    const r = e.currentTarget.getBoundingClientRect();
    return { x: ((e.clientX - r.left) / r.width) * e.currentTarget.width, y: ((e.clientY - r.top) / r.height) * e.currentTarget.height };
  }
  const desenhando = useRef(false);
  function comecar(e: React.PointerEvent<HTMLCanvasElement>) {
    e.currentTarget.setPointerCapture(e.pointerId);
    desenhando.current = true;
    tracos.current.push([ponto(e)]);
    setNMarcas(tracos.current.length);
  }
  function mover(e: React.PointerEvent<HTMLCanvasElement>) {
    if (!desenhando.current) return;
    tracos.current.at(-1)!.push(ponto(e));
    desenhar();
  }

  async function enviar(e: React.FormEvent) {
    e.preventDefault();
    setEnviando(true);
    setErro(null);
    let imagem: string | null = null;
    if (temFoto && anexar && tela.current) {
      desenhar();
      imagem = tela.current.toDataURL("image/jpeg", 0.72);
      if (imagem.length > LIMITES_FEEDBACK.imagemMax) imagem = tela.current.toDataURL("image/jpeg", 0.45);
    }
    const shell = document.querySelector(".shell");
    const r = await enviarFeedback({
      tipo, texto, rota, imagem,
      contexto: {
        aparelho: navigator.userAgent,
        tela: `${window.innerWidth}x${window.innerHeight} @${window.devicePixelRatio}x`,
        textoAmpliado: String(!!shell?.classList.contains("ampliado")),
        altoContraste: String(!!shell?.classList.contains("contraste")),
        versao: process.env.NEXT_PUBLIC_VERSAO ?? "",
        marcacoes: String(tracos.current.length),
      },
    });
    setEnviando(false);
    if (r?.erro) return setErro(r.erro);
    dialogo.current?.close();
    setTexto("");
    setObrigado(true);
    setTimeout(() => setObrigado(false), 4000);
  }

  return (
    <>
      <button type="button" className="fab-feedback" onClick={abrir} disabled={capturando} aria-label="Reportar problema ou dar sugestão" data-sem-captura data-testid="botao-feedback">
        {capturando ? <span className="girando" aria-hidden="true" /> : <Icone nome="feedback" tamanho={24} />}
      </button>

      {obrigado && (
        <div className="toast" role="status" data-sem-captura>
          <Icone nome="check" tamanho={18} traco={2.5} /> Obrigado! Recebemos sua mensagem.
        </div>
      )}

      <dialog ref={dialogo} className="modal feedback" aria-labelledby="dlg-fb-t" data-sem-captura data-sem-arrasto>
        <form onSubmit={enviar}>
          <h2 id="dlg-fb-t">Ajude a melhorar o SmartSub</h2>
          <div className="segmentado" role="group" aria-label="Tipo">
            <button type="button" aria-pressed={tipo === "problema"} onClick={() => setTipo("problema")}>Algo deu errado</button>
            <button type="button" aria-pressed={tipo === "sugestao"} onClick={() => setTipo("sugestao")}>Tenho uma sugestão</button>
          </div>

          <label className="field">
            <span>{tipo === "problema" ? "O que aconteceu? O que você esperava?" : "O que poderia ser melhor?"}</span>
            <textarea value={texto} onChange={(e) => setTexto(e.target.value)} rows={4} maxLength={LIMITES_FEEDBACK.textoMax} required minLength={LIMITES_FEEDBACK.textoMin} data-testid="texto-feedback" />
          </label>

          {temFoto ? (
            <>
              <label className="field check">
                <input type="checkbox" checked={anexar} onChange={(e) => setAnexar(e.target.checked)} />
                <span>Anexar a foto desta tela</span>
              </label>
              {anexar && (
                <div className="foto-feedback">
                  <small>Circule com o <span className="so-toque">dedo</span><span className="so-clique">mouse</span> {tipo === "problema" ? "onde está o problema." : "onde entraria a melhoria."}</small>
                  <canvas ref={tela} onPointerDown={comecar} onPointerMove={mover} onPointerUp={() => (desenhando.current = false)} onPointerCancel={() => (desenhando.current = false)} aria-label="Foto da tela para marcar" data-testid="foto-feedback" />
                  {nMarcas > 0 && (
                    <div className="row2">
                      <button type="button" className="btn ghost sm" onClick={() => { tracos.current.pop(); setNMarcas(tracos.current.length); desenhar(); }}><Icone nome="undo" tamanho={16} /> Desfazer</button>
                      <button type="button" className="btn ghost sm" onClick={() => { tracos.current = []; setNMarcas(0); desenhar(); }}>Limpar marcações</button>
                    </div>
                  )}
                  <small className="muted">A foto mostra o que estava na sua tela. Só a equipe do SmartSub vê, e ela é apagada se você excluir a conta.</small>
                </div>
              )}
            </>
          ) : (
            <p>Não foi possível capturar a tela, mas sua mensagem vai com o endereço da página.</p>
          )}

          {erro && <p className="err" role="alert">{erro}</p>}
          <div className="row2">
            <button type="button" className="btn ghost" onClick={() => dialogo.current?.close()}>Cancelar</button>
            <button className="btn primary" disabled={enviando}>{enviando ? "Enviando…" : "Enviar"}</button>
          </div>
        </form>
      </dialog>
    </>
  );
}
