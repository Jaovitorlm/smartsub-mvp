import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { resolverReporteAdmin } from "@/app/acoes";
import { formatarBR } from "@/domain/datas";
import { centavosParaCampo } from "@/domain/dinheiro";
import { Tile, Topo } from "@/components/ui";
import { servicosDoUsuario } from "@/infrastructure/container";
import { tileDe } from "@/lib/apresentacao";
import { FormServico } from "./FormServico";

export const metadata: Metadata = { title: "Administração" };

/** UC14: manter informações de cancelamento (ator: Administrador). */
export default async function Admin({ searchParams }: { searchParams: Promise<{ s?: string }> }) {
  const sp = await searchParams;
  const s = await servicosDoUsuario();
  const perfil = await s.contaService.perfil(s.usuarioId);
  if (!perfil.ehAdmin) redirect("/");
  const [servicos, categorias, reportes] = await Promise.all([s.catalogo.listarServicos(), s.catalogo.listarCategorias(), s.cancelamentoService.listarReportesAbertos(s.usuarioId)]);
  const sel = sp.s === "novo" ? null : servicos.find((x) => x.id === sp.s);

  if (sp.s)
    return (
      <>
        <Topo titulo={sel ? sel.nome : "Novo serviço"} voltar="/admin" />
        <FormServico
          categorias={categorias}
          inicial={sel ? {
            logo: sel.logo ?? "", id: sel.id, nome: sel.nome, categoriaId: sel.categoriaId, preco: sel.precoReferenciaCentavos ? centavosParaCampo(sel.precoReferenciaCentavos) : "",
            plano: sel.plano ?? "", url: sel.urlCancelamento ?? "", passos: sel.passosCancelamento.join("\n"), aliases: sel.aliasesFatura.join("\n"),
            sigla: sel.sigla, corFundo: sel.corFundo, corTexto: sel.corTexto,
          } : null}
        />
      </>
    );

  return (
    <>
      <Topo titulo="Informações de cancelamento" voltar="/perfil" />
      <div className="section-h"><h2>Links reportados</h2><small>{reportes.length} em aberto</small></div>
      <div className="stack">
        {reportes.length ? reportes.map((r) => (
          <div className="card" key={r.id}>
            <b>{r.nomeServico}</b> <small className="muted">· {formatarBR(r.criadoEm.slice(0, 10))}</small>
            <p style={{ margin: "6px 0 10px" }}>{r.descricao}</p>
            <div className="row2">
              <a className="btn soft" href={`/admin?s=${r.servicoId}`}>Corrigir link</a>
              <form action={resolverReporteAdmin.bind(null, r.id)}><button className="btn ghost block">Marcar resolvido</button></form>
            </div>
          </div>
        )) : <div className="card empty">Nenhum link reportado.</div>}
      </div>
      <div className="section-h"><h2>Serviços</h2><a className="chip" href="/admin?s=novo">+ Novo</a></div>
      <div className="stack">
        {servicos.map((x) => (
          <a className="item" key={x.id} href={`/admin?s=${x.id}`}>
            <Tile tile={tileDe(x.nome, x)} tamanho="sm" />
            <span className="name">{x.nome}<small>{x.urlCancelamento ?? "sem link"}</small></span>
            <span className="r">{x.linkComProblema ? <span className="badge">link com problema</span> : <span className="badge ok">ok</span>}</span>
          </a>
        ))}
      </div>
    </>
  );
}
