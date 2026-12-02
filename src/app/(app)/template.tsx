"use client";
import { usePathname } from "next/navigation";
import { useEffect } from "react";
import { indiceDaAba } from "@/lib/abas";

/**
 * Entrada suave a cada troca de tela (o template remonta a cada navegação).
 * Entre abas, a tela nova vem do lado para onde se foi; dentro de uma aba (ex.: detalhe), sobe de leve.
 * Mudanças só de filtro/ordem na mesma tela não animam.
 */
let anterior: string | null = null;

export default function Transicao({ children }: { children: React.ReactNode }) {
  const path = usePathname();
  let classe = "";
  if (anterior !== null && anterior !== path) {
    const de = indiceDaAba(anterior);
    const para = indiceDaAba(path);
    const trocouDeAba = de >= 0 && para >= 0 && de !== para;
    classe = trocouDeAba ? (para > de ? "entra-direita" : "entra-esquerda") : "entra-suave";
  }
  // Atualiza depois de montar: ler (e não escrever) durante a renderização mantém o resultado estável
  // mesmo quando o React renderiza duas vezes no modo estrito.
  useEffect(() => {
    anterior = path;
  }, [path]);
  return <div className={`transicao ${classe}`}>{children}</div>;
}
