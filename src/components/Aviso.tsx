"use client";
import { useEffect, useState } from "react";
import { Icone } from "./icones";

/** Mensagem rápida de confirmação que some sozinha. */
export function Aviso({ children }: { children: React.ReactNode }) {
  const [visivel, setVisivel] = useState(true);
  useEffect(() => {
    const t = setTimeout(() => setVisivel(false), 3500);
    return () => clearTimeout(t);
  }, []);
  if (!visivel) return null;
  return (
    <div className="toast" role="status">
      <span style={{ color: "#9FE0D2" }}><Icone nome="check" tamanho={18} traco={2.5} /></span>
      <span>{children}</span>
    </div>
  );
}
