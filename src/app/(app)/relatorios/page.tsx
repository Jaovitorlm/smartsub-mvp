import type { Metadata } from "next";
import Link from "next/link";
import { formatarBR } from "@/domain/datas";
import { formatarBRL } from "@/domain/dinheiro";
import { Logo } from "@/components/icones";
import { Aviso } from "@/components/Aviso";
import { Tile } from "@/components/ui";
import { servicosDoUsuario } from "@/infrastructure/container";
import { mapas, paraVM, tileDe } from "@/lib/apresentacao";

export const metadata: Metadata = { title: "Relatórios" };

const STATUS: Record<string, string> = { enviada: "enviado ao celular", sem_dispositivo: "no app", falhou: "falhou no envio", pendente: "pendente" };

export default async function Relatorios({ searchParams }: { searchParams: Promise<{ cancelada?: string; extras?: string }> }) {
  const sp = await searchParams;
  const s = await servicosDoUsuario();
  const [painel, categorias, servicos, avisos] = await Promise.all([
    s.painelService.montar(s.usuarioId),
    s.catalogo.listarCategorias(),
    s.catalogo.listarServicos(),
    s.notificacoes.listarDoUsuario(s.usuarioId, 10),
  ]);
  const { cats, servs } = mapas(categorias, servicos);
  const r = painel.resumo;
  const max = r.porCategoria[0]?.totalMensal || 1;
  const top = [...painel.ativas].sort((a, b) => b.custoAnual() - a.custoAnual()).slice(0, 3);

  return (
    <>
      <Logo tamanho={34} />
      {sp.cancelada && <Aviso>Cancelamento registrado{Number(sp.extras) > 0 ? `, junto com ${Number(sp.extras) === 1 ? "1 extra que dependia dela" : `${Number(sp.extras)} extras que dependiam dela`}` : ""}. Boa economia!</Aviso>}
      <div className="kpis">
        <div className="card kpi hl"><small>Por mês</small><b>{formatarBRL(r.totalMensal)}</b></div>
        <div className="card kpi"><small>Por ano</small><b>{formatarBRL(r.totalAnual)}</b></div>
        <div className="card kpi"><small>Próximos 7 dias</small><b>{formatarBRL(r.proximos7Dias)}</b></div>
        <div className="card kpi hl"><small>Economia por ano</small><b data-testid="economia-anual">{formatarBRL(r.economiaAnual)}</b></div>
      </div>

      <div className="section-h"><h2>Gasto por categoria</h2><small>mensal</small></div>
      <div className="card bars">
        {r.porCategoria.length ? r.porCategoria.map((c) => (
          <div className="bar" key={c.categoriaId}>
            <div className="l"><b>{cats.get(c.categoriaId)?.nome}</b><span>{formatarBRL(c.totalMensal)}</span></div>
            <div className="track"><i style={{ width: `${(c.totalMensal / max) * 100}%`, background: cats.get(c.categoriaId)?.cor }} /></div>
          </div>
        )) : <div className="empty">Sem assinaturas ainda.</div>}
      </div>

      {top.length > 0 && (
        <>
          <div className="section-h"><h2>As mais caras</h2><small>em um ano</small></div>
          <div className="stack">
            {top.map((a) => {
              const vm = paraVM(a, painel.hoje, cats, servs);
              return (
                <Link className="item" key={a.id} href={`/assinaturas/${a.id}`}>
                  <Tile tile={vm.tile} />
                  <span className="name">{a.nome}<small>{vm.valorMensal} por mês</small></span>
                  <span className="r"><b>{formatarBRL(a.custoAnual())}</b><span>por ano</span></span>
                </Link>
              );
            })}
          </div>
        </>
      )}

      <div className="section-h"><h2>Canceladas com o SmartSub</h2><small>{painel.canceladas.length}</small></div>
      <div className="stack">
        {painel.canceladas.length ? painel.canceladas.map((c) => (
          <div className="item" key={c.id}>
            <Tile tile={tileDe(c.nome, c.servicoId ? servs.get(c.servicoId) : null)} />
            <span className="name">{c.nome}<small>Cancelada em {c.encerradaEm ? formatarBR(c.encerradaEm) : "—"}</small></span>
            <span className="r"><b>{formatarBRL(c.custoAnual())}</b><span>a menos por ano</span></span>
          </div>
        )) : <div className="card empty">Quando você cancelar algo pelo atalho do app, a economia aparece aqui.</div>}
      </div>

      <div className="section-h" id="avisos"><h2>Avisos de renovação</h2><small>últimos 10</small></div>
      <div className="stack">
        {painel.alertas.map((a) => {
          const vm = paraVM(a, painel.hoje, cats, servs);
          return (
            <Link className="item" key={`p-${a.id}`} href={`/assinaturas/${a.id}`}>
              <Tile tile={vm.tile} tamanho="sm" />
              <span className="name">{a.nome}<small>{vm.quando} · {vm.valor}</small></span>
              <span className="badge">agora</span>
            </Link>
          );
        })}
        {avisos.map((n) => (
          <div className="item" key={n.id}>
            <span className="name" style={{ whiteSpace: "normal" }}>{n.mensagem}<small>Cobrança de {formatarBR(n.dataCobranca)} · {STATUS[n.status]}</small></span>
          </div>
        ))}
        {!avisos.length && !painel.alertas.length && <div className="card empty">Nenhum aviso por enquanto.</div>}
      </div>
    </>
  );
}
