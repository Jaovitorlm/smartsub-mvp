"use client";
import { useState } from "react";

/** Prévia ao vivo das opções de acessibilidade. */
export function PreviaAcessivel() {
  const [grande, setGrande] = useState(false);
  const [contraste, setContraste] = useState(false);
  return (
    <>
      <label className="setting">
        <span className="t"><b>Texto ampliado</b><span>Letras 25% maiores em todo o app</span></span>
        <input type="checkbox" name="textoAmpliado" className="sr-only" checked={grande} onChange={(e) => setGrande(e.target.checked)} />
        <span className="switch" aria-hidden="true" data-on={grande} />
      </label>
      <label className="setting">
        <span className="t"><b>Alto contraste</b><span>Cores mais fortes e bordas visíveis</span></span>
        <input type="checkbox" name="altoContraste" className="sr-only" checked={contraste} onChange={(e) => setContraste(e.target.checked)} />
        <span className="switch" aria-hidden="true" data-on={contraste} />
      </label>
      <div className={`${grande ? "ampliado" : ""} ${contraste ? "contraste" : ""}`} style={{ background: "var(--bg)", borderRadius: 18, padding: 10 }} aria-label="Prévia">
        <div className="item">
          <span className="tile com-logo" aria-hidden="true">{/* eslint-disable-next-line @next/next/no-img-element */}<img src="/logos/netflix.png" alt="" width={48} height={48} /></span>
          <span className="name">Netflix<small>Padrão · Streaming</small></span>
          <span className="r"><b>R$ 51,90</b><span className="soon">Renova em 2 dias</span></span>
        </div>
      </div>
    </>
  );
}
