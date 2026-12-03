"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { ABAS, EVENTO_INDO, indiceDaAba } from "@/lib/abas";
import { Icone, Logo } from "./icones";

export function BarraDeAbas() {
  const path = usePathname();
  // A tela nova depende do servidor; enquanto ela não chega, a aba tocada já fica marcada
  // e uma barra fina no topo mostra que o app está indo, para o toque não parecer ignorado.
  const [indo, setIndo] = useState<string | null>(null);
  const [vista, setVista] = useState(path);
  if (vista !== path) {
    // Chegou na tela nova: encerra o "indo" (ajuste de estado na renderização, sem efeito extra).
    setVista(path);
    setIndo(null);
  }
  useEffect(() => {
    const ouvir = (e: Event) => setIndo((e as CustomEvent<string>).detail);
    window.addEventListener(EVENTO_INDO, ouvir);
    return () => window.removeEventListener(EVENTO_INDO, ouvir);
  }, []);
  const atual = indiceDaAba(indo ?? path);

  return (
    <>
      {indo && indo !== path && <div className="carregando" role="progressbar" aria-label="Carregando" />}
      <nav className="tabbar" aria-label="Navegação principal">
        {/* Só aparece no computador, quando a barra vira menu lateral. */}
        <Link href="/" className="tabbar-marca" aria-label="SmartSub, início" tabIndex={-1}><Logo tamanho={34} /></Link>
        {ABAS.map((a, i) => {
          const ativa = i === atual;
          const tocar = () => a.href !== path && setIndo(a.href);
          if (a.icone === "plus")
            return (
              <Link key={a.href} href={a.href} onClick={tocar} className="tab add" aria-label="Adicionar assinatura">
                <span className="plus"><Icone nome="plus" tamanho={28} traco={2.2} /></span>
                {a.rotulo}
              </Link>
            );
          return (
            <Link key={a.href} href={a.href} onClick={tocar} className={`tab ${ativa ? "on" : ""}`} aria-current={ativa && !indo ? "page" : undefined}>
              <Icone nome={a.icone} tamanho={24} />
              {a.rotulo}
            </Link>
          );
        })}
      </nav>
    </>
  );
}
