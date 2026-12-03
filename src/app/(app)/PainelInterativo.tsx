"use client";
import { useState } from "react";
import type { CriterioOrdenacao } from "@/domain/Painel";
import { formatarBRL } from "@/domain/dinheiro";
import { Icone } from "@/components/icones";
import { ItemAssinatura, Rosca } from "@/components/ui";
import { agruparExtras, type AssinaturaVM } from "@/lib/apresentacao";

export interface CategoriaDoPainel { id: string; nome: string; cor: string; mensal: number; anual: number; percentual: number }
export interface ItemDoPainel { vm: AssinaturaVM; categoriaId: string; principalId: string | null }

const ORDENS: [CriterioOrdenacao, string][] = [["vencimento", "Vencimento"], ["valor", "Maior valor"], ["alfabetica", "A–Z"]];

/**
 * Total, gráfico por categoria e lista do painel. Filtrar e ordenar acontecem no aparelho, sem ir ao servidor:
 * a resposta é imediata e a troca é animada. O endereço é atualizado para o filtro sobreviver a recarregar/voltar.
 */
export function PainelInterativo({ children, totalMensal, totalAnual, categorias, itens, ordens, inicial }: {
  children?: React.ReactNode;
  totalMensal: number;
  totalAnual: number;
  categorias: CategoriaDoPainel[];
  itens: ItemDoPainel[];
  ordens: Record<CriterioOrdenacao, string[]>;
  inicial: { filtro?: string; ordem: CriterioOrdenacao };
}) {
  const [filtro, setFiltro] = useState(inicial.filtro);
  const [ordem, setOrdem] = useState(inicial.ordem);

  function mudar(novoFiltro: string | undefined, novaOrdem: CriterioOrdenacao) {
    setFiltro(novoFiltro);
    setOrdem(novaOrdem);
    const p = new URLSearchParams();
    if (novaOrdem !== "vencimento") p.set("ordem", novaOrdem);
    if (novoFiltro) p.set("cat", novoFiltro);
    window.history.replaceState(null, "", p.size ? `/?${p}` : "/");
  }
  const alternar = (id: string) => mudar(filtro === id ? undefined : id, ordem);

  const cat = categorias.find((c) => c.id === filtro);
  const porId = new Map(itens.map((i) => [i.vm.id, i]));
  const ordenados = ordens[ordem].map((id) => porId.get(id)!).filter((i) => i && (!filtro || i.categoriaId === filtro));
  const lista = agruparExtras(ordenados.map((i) => ({ ...i, id: i.vm.id, extraDe: i.principalId }))).map((i) => i.vm);

  return (
    // No celular as duas colunas empilham (igual antes); no computador ficam lado a lado (globals.css).
    <div className="painel-colunas">
      <div className="stack col-resumo">
        {children}
        <section className="card total" aria-label="Total gasto">
          <div key={filtro ?? "todos"} className="aparece">
            <div className="lbl">{cat ? `Gasto com ${cat.nome}` : "Total gasto por mês"}</div>
            <div className="val" data-testid="total-mensal">{formatarBRL(cat ? cat.mensal : totalMensal)} <small>/ mês</small></div>
            <div className="yr">
              {formatarBRL(cat ? cat.anual : totalAnual)} por ano
              {cat && <> · {cat.percentual}% do total</>}
            </div>
          </div>
          <Rosca selecionada={filtro} aoSelecionar={alternar} fatias={categorias.map((c) => ({ id: c.id, nome: c.nome, cor: c.cor, valor: c.mensal, rotulo: formatarBRL(c.mensal) }))} />
          <ul className="legend">
            {categorias.map((c) => (
              <li key={c.id}>
                <button type="button" className={filtro === c.id ? "on" : filtro ? "dim" : ""} onClick={() => alternar(c.id)} aria-pressed={filtro === c.id}>
                  <i style={{ background: c.cor }} />
                  {c.nome}
                  <em>{c.percentual}%</em>
                </button>
              </li>
            ))}
          </ul>
        </section>
      </div>

      <div className="col-lista">
      <div className="section-h">
        <h2>{cat ? cat.nome : "Suas assinaturas"}</h2>
        {cat ? (
          <button type="button" className="chip on" onClick={() => mudar(undefined, ordem)}><Icone nome="x" tamanho={14} traco={2.5} /> Limpar</button>
        ) : (
          <small><span className="so-toque">toque</span><span className="so-clique">clique</span> na legenda para filtrar</small>
        )}
      </div>
      <div className="chips" role="group" aria-label="Ordenar por" style={{ marginBottom: 10 }}>
        {ORDENS.map(([k, t]) => (
          <button type="button" key={k} className={`chip ${ordem === k ? "on" : ""}`} onClick={() => mudar(filtro, k)} aria-pressed={ordem === k}>{t}</button>
        ))}
      </div>
      <div key={`${filtro ?? ""}-${ordem}`} className="stack lista-anim" data-testid="lista-assinaturas">
        {lista.map((a, i) => (
          <div key={a.id} style={{ animationDelay: `${Math.min(i, 8) * 35}ms` }}>
            <ItemAssinatura a={a} />
          </div>
        ))}
      </div>
      </div>
    </div>
  );
}
