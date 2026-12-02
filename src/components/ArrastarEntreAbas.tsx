"use client";
import { usePathname, useRouter } from "next/navigation";
import { useEffect } from "react";
import { abaVizinha, ABAS_ARRASTAVEIS, EVENTO_INDO } from "@/lib/abas";

const MINIMO_PX = 70; // arrasto mais curto que isso é toque ou rolagem
const MAXIMO_MS = 700; // arrasto lento demais costuma ser leitura/seleção
const BORDA_PX = 24; // começar colado na borda é o gesto de "voltar" do sistema

/** Nas telas raiz das abas (Início, Calendário, Relatórios, Perfil), arrastar para o lado troca de aba. */
export function ArrastarEntreAbas() {
  const path = usePathname();
  const router = useRouter();

  useEffect(() => {
    if (!(ABAS_ARRASTAVEIS as readonly string[]).includes(path)) return;
    // Deixa as abas vizinhas pré-carregadas para o arrasto responder rápido.
    for (const s of [1, -1] as const) {
      const v = abaVizinha(path, s);
      if (v) router.prefetch(v);
    }

    let ini: { x: number; y: number; t: number } | null = null;
    const comecar = (e: TouchEvent) => {
      const t = e.touches[0];
      const alvo = e.target as Element | null;
      if (e.touches.length !== 1 || !t || t.clientX < BORDA_PX || t.clientX > window.innerWidth - BORDA_PX) return void (ini = null);
      // Campos, controles deslizantes e áreas marcadas mantêm o gesto para si.
      if (alvo?.closest("input, textarea, select, [contenteditable], [data-sem-arrasto], dialog")) return void (ini = null);
      ini = { x: t.clientX, y: t.clientY, t: Date.now() };
    };
    const terminar = (e: TouchEvent) => {
      const t = e.changedTouches[0];
      if (!ini || !t) return;
      const dx = t.clientX - ini.x;
      const dy = t.clientY - ini.y;
      const rapido = Date.now() - ini.t < MAXIMO_MS;
      ini = null;
      if (!rapido || Math.abs(dx) < MINIMO_PX || Math.abs(dx) < Math.abs(dy) * 1.8) return;
      if (window.getSelection()?.toString()) return;
      const destino = abaVizinha(path, dx < 0 ? 1 : -1);
      if (!destino) return;
      window.dispatchEvent(new CustomEvent(EVENTO_INDO, { detail: destino }));
      router.push(destino);
    };
    document.addEventListener("touchstart", comecar, { passive: true });
    document.addEventListener("touchend", terminar, { passive: true });
    return () => {
      document.removeEventListener("touchstart", comecar);
      document.removeEventListener("touchend", terminar);
    };
  }, [path, router]);

  return null;
}
