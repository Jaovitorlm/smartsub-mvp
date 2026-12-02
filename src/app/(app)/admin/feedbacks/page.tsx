import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { resolverFeedbackAdmin } from "@/app/acoes";
import { Topo } from "@/components/ui";
import { servicosDoUsuario } from "@/infrastructure/container";

export const metadata: Metadata = { title: "Feedbacks" };

const quando = (iso: string) => new Date(iso).toLocaleString("pt-BR", { timeZone: "America/Sao_Paulo", day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" });
const ROTULO = { problema: "Problema", sugestao: "Sugestão" } as const;

/** Tickets de bug/sugestão enviados pelo botão flutuante (só administradores). */
export default async function Feedbacks({ searchParams }: { searchParams: Promise<{ f?: string }> }) {
  const sp = await searchParams;
  const s = await servicosDoUsuario();
  const perfil = await s.contaService.perfil(s.usuarioId);
  if (!perfil.ehAdmin) redirect("/");

  if (sp.f) {
    const f = await s.feedbackService.detalhar(s.usuarioId, sp.f).catch(() => null);
    if (!f) redirect("/admin/feedbacks");
    return (
      <>
        <Topo titulo={ROTULO[f.tipo]} voltar="/admin/feedbacks" />
        <div className="stack">
          <div className="card">
            <span className={`badge ${f.tipo === "problema" ? "" : "ok"}`}>{ROTULO[f.tipo]}</span>{" "}
            <small className="muted">{f.nomeUsuario} · {quando(f.criadoEm)}</small>
            <p style={{ margin: "10px 0", whiteSpace: "pre-wrap" }}>{f.texto}</p>
            <small className="muted">Tela: <code>{f.rota}</code></small>
          </div>
          {/* eslint-disable-next-line @next/next/no-img-element -- imagem em data URL vinda do banco; o otimizador não se aplica */}
          {f.imagem ? <img className="admin-foto" src={f.imagem} alt={`Foto da tela ${f.rota} enviada com o feedback`} /> : <div className="card empty">Enviado sem foto da tela.</div>}
          <div className="card contexto">
            {Object.entries(f.contexto).map(([k, v]) => (
              <span key={k} style={{ display: "contents" }}><b>{k}</b><span>{v}</span></span>
            ))}
          </div>
          {!f.resolvido && (
            <form action={resolverFeedbackAdmin.bind(null, f.id)}>
              <button className="btn primary block">Marcar como resolvido</button>
            </form>
          )}
        </div>
      </>
    );
  }

  const lista = await s.feedbackService.listarAbertos(s.usuarioId);
  return (
    <>
      <Topo titulo="Feedbacks" voltar="/perfil" />
      <div className="section-h"><h2>Em aberto</h2><small>{lista.length}</small></div>
      <div className="stack">
        {lista.length ? lista.map((f) => (
          <Link className="card" key={f.id} href={`/admin/feedbacks?f=${f.id}`} style={{ textDecoration: "none", color: "inherit" }} data-testid="feedback-admin">
            <span className={`badge ${f.tipo === "problema" ? "" : "ok"}`}>{ROTULO[f.tipo]}</span>{" "}
            <small className="muted">{f.nomeUsuario} · {quando(f.criadoEm)}{f.comImagem ? " · com foto" : ""}</small>
            <p style={{ margin: "8px 0 4px", display: "-webkit-box", WebkitLineClamp: 3, WebkitBoxOrient: "vertical", overflow: "hidden" }}>{f.texto}</p>
            <small className="muted"><code>{f.rota}</code></small>
          </Link>
        )) : <div className="card empty">Nenhum feedback em aberto.</div>}
      </div>
    </>
  );
}
