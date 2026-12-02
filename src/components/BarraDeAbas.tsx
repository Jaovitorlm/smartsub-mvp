"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Icone } from "./icones";

const ABAS = [
  { href: "/", rotulo: "Início", icone: "home" },
  { href: "/calendario", rotulo: "Calendário", icone: "cal" },
  { href: "/adicionar", rotulo: "Adicionar", icone: "plus" },
  { href: "/relatorios", rotulo: "Relatórios", icone: "chart" },
  { href: "/perfil", rotulo: "Perfil", icone: "user" },
];

export function BarraDeAbas() {
  const path = usePathname();
  return (
    <nav className="tabbar" aria-label="Navegação principal">
      {ABAS.map((a) => {
        const ativa = a.href === "/" ? path === "/" : path.startsWith(a.href);
        if (a.icone === "plus")
          return (
            <Link key={a.href} href={a.href} className="tab add" aria-label="Adicionar assinatura">
              <span className="plus"><Icone nome="plus" tamanho={28} traco={2.2} /></span>
              {a.rotulo}
            </Link>
          );
        return (
          <Link key={a.href} href={a.href} className={`tab ${ativa ? "on" : ""}`} aria-current={ativa ? "page" : undefined}>
            <Icone nome={a.icone} tamanho={24} />
            {a.rotulo}
          </Link>
        );
      })}
    </nav>
  );
}
