/** Abas principais, na ordem da barra inferior. "Adicionar" fica fora do arrastar: é só pelo botão. */
export const ABAS = [
  { href: "/", rotulo: "Início", icone: "home" },
  { href: "/calendario", rotulo: "Calendário", icone: "cal" },
  { href: "/adicionar", rotulo: "Adicionar", icone: "plus" },
  { href: "/relatorios", rotulo: "Relatórios", icone: "chart" },
  { href: "/perfil", rotulo: "Perfil", icone: "user" },
] as const;

/** Abas que se alcançam arrastando para o lado, em ordem. */
export const ABAS_ARRASTAVEIS = ["/", "/calendario", "/relatorios", "/perfil"] as const;

/** Posição da aba a que o caminho pertence (para saber o sentido da transição), ou -1 fora das abas. */
export function indiceDaAba(caminho: string): number {
  return ABAS.findIndex((a) => (a.href === "/" ? caminho === "/" : caminho === a.href || caminho.startsWith(`${a.href}/`)));
}

/** Aba vizinha ao arrastar: +1 = próxima (arrastou para a esquerda), -1 = anterior. Só vale nas telas raiz das abas. */
export function abaVizinha(caminho: string, sentido: 1 | -1): string | null {
  const i = ABAS_ARRASTAVEIS.indexOf(caminho as (typeof ABAS_ARRASTAVEIS)[number]);
  if (i < 0) return null;
  return ABAS_ARRASTAVEIS[i + sentido] ?? null;
}

/** Evento disparado quando uma navegação começa (toque na aba ou arrasto), para a barra reagir na hora. */
export const EVENTO_INDO = "smartsub:indo";
