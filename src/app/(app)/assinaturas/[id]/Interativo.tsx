"use client";
import { useFormulario } from "@/components/useFormulario";
import { useEffect, useRef, useState, useTransition } from "react";
import { confirmarCancelamento, editarAssinatura, encerrarAcompanhamento, reportarLink } from "@/app/acoes";
import type { InstrucoesDeCancelamento } from "@/application/CancelamentoService";
import { Icone } from "@/components/icones";
import { OpcoesAntecedencia } from "@/components/OpcoesAntecedencia";
import type { Categoria } from "@/domain/catalogo";

/**
 * US06 + US07 + UC11: mostra o link oficial (que abre o app do serviço, se instalado, ou o navegador),
 * avisa que o cancelamento é feito no provedor e, ao voltar, pergunta se deu certo.
 * Sem link confiável, mostra primeiro o passo a passo (contingência) e permite reportar o problema.
 */
export function CartaoCancelamento({ assinaturaId, nome, instrucoes, extras = [] }: { assinaturaId: string; nome: string; instrucoes: InstrucoesDeCancelamento; extras?: string[] }) {
  const dialogo = useRef<HTMLDialogElement>(null);
  const [abriuLink, setAbriuLink] = useState(false);
  const [reportando, setReportando] = useState(false);
  const [msgReporte, setMsgReporte] = useState<string | null>(null);
  const [pendente, iniciar] = useTransition();

  // Quando o usuário volta do site do serviço para o app, pergunta se o cancelamento foi concluído.
  useEffect(() => {
    if (!abriuLink) return;
    const aoVoltar = () => {
      if (document.visibilityState === "visible") dialogo.current?.showModal();
    };
    document.addEventListener("visibilitychange", aoVoltar);
    return () => document.removeEventListener("visibilitychange", aoVoltar);
  }, [abriuLink]);

  const contingencia = instrucoes.modoContingencia;
  return (
    <div className="card cancel" data-testid="cartao-cancelamento">
      {contingencia && instrucoes.url && (
        <p className="notice" role="status">O link oficial deste serviço pode estar com problema. Siga o passo a passo abaixo.</p>
      )}
      <h2><Icone nome={contingencia ? "flag" : "ext"} tamanho={18} /> {contingencia ? "Passo a passo para cancelar" : `Cancelar ${instrucoes.nomeServico}`}</h2>
      <ol>{instrucoes.passos.map((p, i) => <li key={i}>{p}</li>)}</ol>

      {instrucoes.url && (
        <a
          className={`btn ${contingencia ? "soft" : "primary"} block`}
          href={instrucoes.url}
          target="_blank"
          rel="noopener noreferrer"
          onClick={() => setAbriuLink(true)}
          data-testid="ir-para-cancelamento"
        >
          Ir para cancelamento <Icone nome="ext" tamanho={16} />
        </a>
      )}
      <p className="src">O SmartSub não cancela por você: a confirmação final é feita no site ou app oficial do serviço.</p>

      <div className="row2" style={{ marginTop: 10 }}>
        <button type="button" className="btn warn" onClick={() => dialogo.current?.showModal()} data-testid="ja-cancelei">
          <Icone nome="check" tamanho={18} /> Já cancelei
        </button>
        {instrucoes.servicoId ? (
          <button type="button" className="btn soft" onClick={() => setReportando((v) => !v)} aria-expanded={reportando}>
            <Icone nome="flag" tamanho={18} /> Link com problema
          </button>
        ) : <span />}
      </div>

      {reportando && instrucoes.servicoId && (
        <form
          className="stack"
          style={{ marginTop: 10 }}
          onSubmit={(e) => {
            e.preventDefault();
            const descricao = String(new FormData(e.currentTarget).get("descricao") ?? "");
            iniciar(async () => {
              const r = await reportarLink(instrucoes.servicoId!, descricao);
              setMsgReporte(r?.ok ?? r?.erro ?? null);
              if (r?.ok) setReportando(false);
            });
          }}
        >
          <div className="field">
            <label htmlFor="descricao">O que aconteceu? (opcional)</label>
            <textarea id="descricao" name="descricao" maxLength={500} placeholder="Ex.: a página abre com erro" />
          </div>
          <button className="btn soft block" disabled={pendente}>Reportar problema no link</button>
        </form>
      )}
      {msgReporte && <p className="ok-msg" role="status">{msgReporte}</p>}

      <dialog ref={dialogo} className="modal" aria-labelledby="dlg-cancel-t">
        <h2 id="dlg-cancel-t">Conseguiu cancelar {nome}?</h2>
        <p>Se sim, a assinatura sai do seu total e o valor passa a contar como economia nos relatórios.</p>
        {extras.length > 0 && (
          <p className="notice" data-testid="aviso-extras">
            Sem {nome}, {extras.length === 1 ? "o extra" : "os extras"} <b>{extras.join(", ")}</b> {extras.length === 1 ? "para" : "param"} de funcionar e {extras.length === 1 ? "sai" : "saem"} junto.
            Confira no site se {extras.length === 1 ? "ele foi cancelado" : "eles foram cancelados"} também.
          </p>
        )}
        <div className="stack">
          <button className="btn primary block" disabled={pendente} onClick={() => iniciar(() => confirmarCancelamento(assinaturaId))} data-testid="confirmar-cancelamento">
            Sim, cancelei
          </button>
          <button className="btn soft block" onClick={() => dialogo.current?.close()}>Ainda não</button>
        </div>
      </dialog>
    </div>
  );
}

/** UC06: editar assinatura. */
export function FormEdicao(p: { id: string; valor: string; dataInicio: string; periodicidade: string; categoriaId: string; antecedencia: number; incluidos: string[]; periodoGratuito: boolean; extraDe: string | null; principais: { id: string; nome: string }[]; categorias: Categoria[] }) {
  const [estado, acao, pendente] = useFormulario(editarAssinatura);
  return (
    <form onSubmit={acao} className="fields" noValidate>
      <input type="hidden" name="id" value={p.id} />
      <div className="field">
        <label htmlFor="e-valor">Valor (R$)</label>
        <input id="e-valor" name="valor" inputMode="decimal" defaultValue={p.valor} aria-invalid={estado?.campo === "valor"} />
      </div>
      <div className="field">
        <label htmlFor="e-data">Próxima cobrança</label>
        <input id="e-data" name="dataInicio" type="date" defaultValue={p.dataInicio} />
      </div>
      <div className="field">
        <label htmlFor="e-per">Cobrança</label>
        <select id="e-per" name="periodicidade" defaultValue={p.periodicidade}>
          <option value="mensal">Mensal</option>
          <option value="anual">Anual</option>
        </select>
      </div>
      <div className="field">
        <label htmlFor="e-cat">Categoria</label>
        <select id="e-cat" name="categoriaId" defaultValue={p.categoriaId}>
          {p.categorias.map((c) => <option key={c.id} value={c.id}>{c.nome}</option>)}
        </select>
      </div>
      <div className="field full">
        <label htmlFor="e-alerta">Avisar</label>
        <select id="e-alerta" name="antecedencia" defaultValue={String(p.antecedencia)}><OpcoesAntecedencia /></select>
      </div>
      <div className="field full">
        <label htmlFor="e-inc">Inclui (opcional)</label>
        <input id="e-inc" name="incluidos" defaultValue={p.incluidos.join(", ")} placeholder="Ex.: Disney+, Prime Video" maxLength={200} aria-describedby="e-inc-d" aria-invalid={estado?.campo === "incluidos"} />
        <span id="e-inc-d" className="hint muted">Serviços que vêm junto neste plano, sem cobrança própria. Separe por vírgula.</span>
      </div>
      {p.principais.length > 0 && (
        <div className="field full">
          <label htmlFor="e-extra">É um extra de (opcional)</label>
          <select id="e-extra" name="extraDe" defaultValue={p.extraDe ?? ""} aria-describedby="e-extra-d">
            <option value="">Não, é uma assinatura independente</option>
            {p.principais.map((x) => <option key={x.id} value={x.id}>{x.nome}</option>)}
          </select>
          <span id="e-extra-d" className="hint muted">Para extras cobrados à parte que só funcionam com outra assinatura, como canais do Prime Video.</span>
        </div>
      )}
      <label className="field full check">
        <input type="checkbox" name="periodoGratuito" defaultChecked={p.periodoGratuito} />
        <span>Estou no período grátis <small>A data acima é a primeira cobrança. Até lá, não entra no total do mês.</small></span>
      </label>

      <div className="full stack">
        {estado?.erro && <p className="err" role="alert">{estado.erro}</p>}
        {estado?.ok && <p className="ok-msg" role="status">{estado.ok}</p>}
        <button className="btn soft block" disabled={pendente}><Icone nome="pencil" tamanho={18} /> Salvar alterações</button>
      </div>
    </form>
  );
}

/** UC07: encerrar acompanhamento, com confirmação. */
export function AcoesAssinatura({ id, nome, extras = [] }: { id: string; nome: string; extras?: string[] }) {
  const dialogo = useRef<HTMLDialogElement>(null);
  const [pendente, iniciar] = useTransition();
  return (
    <div className="stack" style={{ marginTop: 14 }}>
      <button className="btn danger block" onClick={() => dialogo.current?.showModal()}>Parar de acompanhar no app</button>
      <dialog ref={dialogo} className="modal" aria-labelledby="dlg-enc-t">
        <h2 id="dlg-enc-t">Parar de acompanhar {nome}?</h2>
        <p>Ela sai do painel, do total e dos avisos. Isso <b>não cancela</b> a assinatura no serviço.</p>
        {extras.length > 0 && <p className="muted">{extras.join(", ")} {extras.length === 1 ? "continua" : "continuam"} no painel, como assinatura independente.</p>}
        <div className="stack">
          <button className="btn danger block" disabled={pendente} onClick={() => iniciar(() => encerrarAcompanhamento(id))}>Sim, parar de acompanhar</button>
          <button className="btn soft block" onClick={() => dialogo.current?.close()}>Voltar</button>
        </div>
      </dialog>
    </div>
  );
}
