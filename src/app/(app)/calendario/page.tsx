import type { Metadata } from "next";
import Link from "next/link";
import { CalculadoraDePainel } from "@/domain/Painel";
import { diasNoMes } from "@/domain/datas";
import { formatarBRL } from "@/domain/dinheiro";
import { Icone, Logo } from "@/components/icones";
import { ItemAssinatura } from "@/components/ui";
import { servicosDoUsuario } from "@/infrastructure/container";
import { mapas, paraVM } from "@/lib/apresentacao";

export const metadata: Metadata = { title: "Calendário" };
const NOMES_MES = ["janeiro", "fevereiro", "março", "abril", "maio", "junho", "julho", "agosto", "setembro", "outubro", "novembro", "dezembro"];

export default async function Calendario({ searchParams }: { searchParams: Promise<{ m?: string; d?: string }> }) {
  const sp = await searchParams;
  const s = await servicosDoUsuario();
  const [painel, categorias, servicos] = await Promise.all([s.painelService.montar(s.usuarioId), s.catalogo.listarCategorias(), s.catalogo.listarServicos()]);
  const { cats, servs } = mapas(categorias, servicos);
  const [ah, mh, dh] = painel.hoje.split("-").map(Number);
  const [ano, mes] = /^\d{4}-\d{2}$/.test(sp.m ?? "") ? sp.m!.split("-").map(Number) : [ah, mh];
  const ultimo = diasNoMes(ano, mes);
  const ehMesAtual = ano === ah && mes === mh;
  const diaSel = Math.min(Number(sp.d) || (ehMesAtual ? dh : 1), ultimo);

  const calc = new CalculadoraDePainel(painel.hoje);
  const cobrancas = calc.cobrancasNoMes(painel.ativas, ano, mes);
  const porDia = new Map<number, typeof cobrancas>();
  cobrancas.forEach((c) => {
    const d = Number(c.data.slice(8));
    porDia.set(d, [...(porDia.get(d) ?? []), c]);
  });
  const totalMes = cobrancas.reduce((t, c) => t + c.assinatura.valorCentavos, 0);
  const primeiroDiaSemana = new Date(Date.UTC(ano, mes - 1, 1)).getUTCDay();
  const mesStr = (a: number, m: number) => `${a}-${String(m).padStart(2, "0")}`;
  const ant = mes === 1 ? mesStr(ano - 1, 12) : mesStr(ano, mes - 1);
  const prox = mes === 12 ? mesStr(ano + 1, 1) : mesStr(ano, mes + 1);
  const doDia = (porDia.get(diaSel) ?? []).map((c) => paraVM(c.assinatura, painel.hoje, cats, servs));

  return (
    <>
      <Logo tamanho={34} />
      <div className="card">
        <div className="cal-h">
          <Link className="iconbtn" href={`/calendario?m=${ant}`} aria-label="Mês anterior"><Icone nome="back" /></Link>
          <h2>{NOMES_MES[mes - 1]} de {ano}</h2>
          <Link className="iconbtn" href={`/calendario?m=${prox}`} aria-label="Próximo mês"><Icone nome="next" /></Link>
        </div>
        <div className="cal">
          {["D", "S", "T", "Q", "Q", "S", "S"].map((d, i) => <span key={i} className="wd">{d}</span>)}
          {Array.from({ length: primeiroDiaSemana }, (_, i) => <span key={`v${i}`} />)}
          {Array.from({ length: ultimo }, (_, i) => i + 1).map((d) => {
            const lista = porDia.get(d) ?? [];
            return (
              <Link key={d} href={`/calendario?m=${mesStr(ano, mes)}&d=${d}`} className={`${ehMesAtual && d === dh ? "today" : ""} ${d === diaSel ? "sel" : ""}`} aria-label={`${d}: ${lista.length} cobrança(s)`} scroll={false}>
                {d}
                <span className="dots">{lista.slice(0, 3).map((c) => <i key={c.assinatura.id} style={{ background: cats.get(c.assinatura.categoriaId)?.cor }} />)}</span>
              </Link>
            );
          })}
        </div>
      </div>
      <div className="section-h"><h2>Dia {diaSel}</h2><small>{formatarBRL(totalMes)} no mês, em {cobrancas.length} cobrança{cobrancas.length === 1 ? "" : "s"}</small></div>
      <div className="stack">{doDia.length ? doDia.map((a) => <ItemAssinatura key={a.id} a={a} />) : <div className="card empty">Nenhuma cobrança neste dia.</div>}</div>
    </>
  );
}
