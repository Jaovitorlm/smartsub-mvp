import Link from "next/link";
import type { CriterioOrdenacao } from "@/domain/Painel";
import { formatarBRL } from "@/domain/dinheiro";
import { Icone, Logo } from "@/components/icones";
import { Aviso } from "@/components/Aviso";
import { ItemAssinatura, Rosca, Tile } from "@/components/ui";
import { servicosDoUsuario } from "@/infrastructure/container";
import { agruparExtras, mapas, paraVM } from "@/lib/apresentacao";

const ORDENS: [CriterioOrdenacao, string][] = [["vencimento", "Vencimento"], ["valor", "Maior valor"], ["alfabetica", "A–Z"]];

/** UC08 / US04: painel de gastos recorrentes. */
export default async function Inicio({ searchParams }: { searchParams: Promise<{ ordem?: string; cat?: string; salvo?: string; encerrada?: string }> }) {
  const sp = await searchParams;
  const ordem = (ORDENS.find(([k]) => k === sp.ordem)?.[0] ?? "vencimento") as CriterioOrdenacao;
  const s = await servicosDoUsuario();
  const [perfil, painel, categorias, servicos] = await Promise.all([
    s.contaService.perfil(s.usuarioId),
    s.painelService.montar(s.usuarioId, ordem),
    s.catalogo.listarCategorias(),
    s.catalogo.listarServicos(),
  ]);
  const { cats, servs } = mapas(categorias, servicos);
  const nomes = new Map(painel.ativas.map((a) => [a.id, a.nome]));
  const vm = (a: (typeof painel.ativas)[number]) => paraVM(a, painel.hoje, cats, servs, nomes);
  const primeiro = (perfil.nome || "você").split(" ")[0];
  const n = painel.resumo.quantidadeAtivas;
  const urgente = painel.alertas[0] ? vm(painel.alertas[0]) : null;
  const filtro = sp.cat && painel.resumo.porCategoria.some((c) => c.categoriaId === sp.cat) ? sp.cat : undefined;
  // Com uma categoria selecionada, o card mostra o gasto dela (e quanto representa do total).
  const fatia = filtro ? painel.resumo.porCategoria.find((c) => c.categoriaId === filtro) : undefined;
  const gastoMensal = fatia ? fatia.totalMensal : painel.resumo.totalMensal;
  const gastoAnual = filtro ? painel.ativas.filter((a) => a.categoriaId === filtro).reduce((t, a) => t + a.custoAnualEm(painel.hoje), 0) : painel.resumo.totalAnual;
  const lista = agruparExtras(painel.ativas.filter((a) => !filtro || a.categoriaId === filtro)).map(vm);
  const qs = (o: Record<string, string | undefined>) => {
    const p = new URLSearchParams(Object.entries({ ordem, cat: filtro, ...o }).filter(([, v]) => v && !(v === "vencimento")) as [string, string][]);
    const t = p.toString();
    return t ? `/?${t}` : "/";
  };

  return (
    <>
      <Logo tamanho={42} />
      <div className="hello">
        <span className="avatar" aria-hidden="true">{primeiro[0]?.toUpperCase()}</span>
        <div className="t">
          <h1>Olá, {primeiro}</h1>
          <p>Você possui {n} assinatura{n === 1 ? "" : "s"} ativa{n === 1 ? "" : "s"}</p>
        </div>
        <Link className="iconbtn" href="/relatorios#avisos" aria-label={`Alertas de renovação: ${painel.alertas.length}`}>
          <Icone nome="bell" tamanho={24} />
          {painel.alertas.length > 0 && <span className="dot" />}
        </Link>
      </div>

      {sp.salvo && <Aviso>Assinatura salva.</Aviso>}
      {sp.encerrada && <Aviso>Acompanhamento encerrado.</Aviso>}

      {n === 0 ? (
        <div className="card empty" data-testid="painel-vazio">
          <b>Nenhuma assinatura cadastrada</b>
          <br />
          Leia uma fatura do cartão ou cadastre a primeira assinatura.
          <div className="row2" style={{ marginTop: 14 }}>
            <Link className="btn soft" href="/adicionar/fatura">Ler fatura</Link>
            <Link className="btn primary" href="/adicionar/manual">Cadastrar</Link>
          </div>
        </div>
      ) : (
        <div className="stack">
          {urgente && (
            <section className="card urgent" aria-label="Próxima renovação" data-testid="alerta-urgente">
              <div className="top">
                <Tile tile={urgente.tile} />
                <div className="t">
                  <h3>{urgente.nome}</h3>
                  <span className="when">{urgente.quando}</span>
                </div>
                <span className="price">{urgente.valor}</span>
              </div>
              <p>A cobrança cai em {urgente.proximaCurta}. Se não usa mais, dá tempo de cancelar antes.</p>
              <div className="row2">
                <Link className="btn ghost" href={`/assinaturas/${urgente.id}`}>Detalhes</Link>
                <Link className="btn primary" href={`/assinaturas/${urgente.id}#cancelar`}>Ver como cancelar</Link>
              </div>
            </section>
          )}

          <section className="card total" aria-label="Total gasto">
            <div>
              <div className="lbl">{fatia ? `Gasto com ${cats.get(fatia.categoriaId)?.nome ?? "a categoria"}` : "Total gasto por mês"}</div>
              <div className="val" data-testid="total-mensal">{formatarBRL(gastoMensal)} <small>/ mês</small></div>
              <div className="yr">
                {formatarBRL(gastoAnual)} por ano
                {fatia && <> · {fatia.percentual}% de {formatarBRL(painel.resumo.totalMensal)}</>}
              </div>
            </div>
            <Rosca
              selecionada={filtro}
              fatias={painel.resumo.porCategoria.map((c) => ({ id: c.categoriaId, nome: cats.get(c.categoriaId)?.nome ?? c.categoriaId, cor: cats.get(c.categoriaId)?.cor ?? "#ccc", valor: c.totalMensal, rotulo: formatarBRL(c.totalMensal) }))}
            />
            <ul className="legend">
              {painel.resumo.porCategoria.map((c) => (
                <li key={c.categoriaId}>
                  <Link className={filtro === c.categoriaId ? "on" : filtro ? "dim" : ""} href={filtro === c.categoriaId ? qs({ cat: undefined }) : qs({ cat: c.categoriaId })} aria-pressed={filtro === c.categoriaId}>
                    <i style={{ background: cats.get(c.categoriaId)?.cor }} />
                    {cats.get(c.categoriaId)?.nome}
                    <em>{c.percentual}%</em>
                  </Link>
                </li>
              ))}
            </ul>
          </section>
        </div>
      )}

      {n > 0 && (
        <>
          <div className="section-h">
            <h2>{filtro ? `${cats.get(filtro)?.nome}` : "Suas assinaturas"}</h2>
            {filtro ? <Link className="chip on" href={qs({ cat: undefined })}><Icone nome="x" tamanho={14} traco={2.5} /> Limpar</Link> : <small>toque na legenda para filtrar</small>}
          </div>
          <div className="chips" role="group" aria-label="Ordenar por" style={{ marginBottom: 10 }}>
            {ORDENS.map(([k, t]) => (
              <Link key={k} className={`chip ${ordem === k ? "on" : ""}`} href={qs({ ordem: k })} aria-pressed={ordem === k}>{t}</Link>
            ))}
          </div>
          <div className="stack" data-testid="lista-assinaturas">
            {lista.map((a) => <ItemAssinatura key={a.id} a={a} />)}
          </div>
        </>
      )}
    </>
  );
}
