"use client";
import { useEffect, useRef, useState, useTransition } from "react";
import { cancelarPush, excluirConta, inscreverPush, salvarPreferencia } from "@/app/acoes";
import { Icone } from "@/components/icones";
import { OpcoesAntecedencia } from "@/components/OpcoesAntecedencia";

function Interruptor({ rotulo, dica, ligado, aoMudar }: { rotulo: string; dica: string; ligado: boolean; aoMudar: (v: boolean) => void }) {
  return (
    <div className="setting">
      <div className="t"><b>{rotulo}</b><span>{dica}</span></div>
      <button type="button" className="switch" role="switch" aria-checked={ligado} aria-label={rotulo} onClick={() => aoMudar(!ligado)} />
    </div>
  );
}

export function Preferencias(p: { nome: string; antecedencia: number; textoAmpliado: boolean; altoContraste: boolean }) {
  const [msg, setMsg] = useState<string | null>(null);
  const [grande, setGrande] = useState(p.textoAmpliado);
  const [contraste, setContraste] = useState(p.altoContraste);
  const [, iniciar] = useTransition();
  const salvar = (campo: Parameters<typeof salvarPreferencia>[0], valor: string | boolean | number) =>
    iniciar(async () => {
      const r = await salvarPreferencia(campo, valor);
      setMsg(r?.ok ?? r?.erro ?? null);
    });
  return (
    <div className="stack">
      <div className="field">
        <label htmlFor="p-nome">Seu nome</label>
        <input id="p-nome" defaultValue={p.nome} onBlur={(e) => e.target.value.trim() !== p.nome && salvar("nome", e.target.value)} autoComplete="given-name" />
      </div>
      <div className="setting">
        <div className="t"><b>Aviso antes da cobrança</b><span>Vale para as assinaturas que usam o padrão</span></div>
        <select defaultValue={String(p.antecedencia)} aria-label="Antecedência padrão do aviso" onChange={(e) => salvar("antecedenciaAlertaDias", Number(e.target.value))}>
          <OpcoesAntecedencia />
        </select>
      </div>
      <Interruptor rotulo="Texto ampliado" dica="Letras 25% maiores em todo o app" ligado={grande} aoMudar={(v) => { setGrande(v); salvar("textoAmpliado", v); }} />
      <Interruptor rotulo="Alto contraste" dica="Cores mais fortes e bordas visíveis" ligado={contraste} aoMudar={(v) => { setContraste(v); salvar("altoContraste", v); }} />
      {msg && <p className="ok-msg" role="status">{msg}</p>}
    </div>
  );
}

function base64ParaUint8(b64: string) {
  const pad = "=".repeat((4 - (b64.length % 4)) % 4);
  const raw = atob((b64 + pad).replace(/-/g, "+").replace(/_/g, "/"));
  return Uint8Array.from([...raw].map((c) => c.charCodeAt(0)));
}

/** Ativa as notificações push neste aparelho (US05). No iPhone exige o app instalado na tela de início. */
export function AtivarAvisos({ chavePublica }: { chavePublica: string }) {
  const [estado, setEstado] = useState<"carregando" | "indisponivel" | "ios-instalar" | "bloqueado" | "ativo" | "inativo">("carregando");
  const [msg, setMsg] = useState<string | null>(null);
  const [pendente, iniciar] = useTransition();

  useEffect(() => {
    (async () => {
      const ios = /iphone|ipad|ipod/i.test(navigator.userAgent);
      const instalado = window.matchMedia("(display-mode: standalone)").matches || (navigator as unknown as { standalone?: boolean }).standalone;
      if (!("serviceWorker" in navigator) || !("PushManager" in window) || !chavePublica) return setEstado(ios && !instalado ? "ios-instalar" : "indisponivel");
      if (Notification.permission === "denied") return setEstado("bloqueado");
      const reg = await navigator.serviceWorker.getRegistration();
      const sub = await reg?.pushManager.getSubscription();
      setEstado(sub ? "ativo" : "inativo");
    })().catch(() => setEstado("indisponivel"));
  }, [chavePublica]);

  const ativar = () =>
    iniciar(async () => {
      setMsg(null);
      const perm = await Notification.requestPermission();
      if (perm !== "granted") return setEstado("bloqueado");
      const reg = (await navigator.serviceWorker.getRegistration()) ?? (await navigator.serviceWorker.register("/sw.js"));
      await navigator.serviceWorker.ready;
      const sub = await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: base64ParaUint8(chavePublica) });
      const r = await inscreverPush(sub.toJSON());
      setMsg(r?.ok ?? r?.erro ?? null);
      if (r?.ok) setEstado("ativo");
    });

  const desativar = () =>
    iniciar(async () => {
      const reg = await navigator.serviceWorker.getRegistration();
      const sub = await reg?.pushManager.getSubscription();
      if (sub) {
        await cancelarPush(sub.endpoint);
        await sub.unsubscribe();
      }
      setEstado("inativo");
      setMsg("Avisos desativados neste aparelho.");
    });

  const textos: Record<typeof estado, string> = {
    carregando: "Verificando…",
    indisponivel: "Este navegador não recebe notificações. Os avisos continuam aparecendo dentro do app.",
    "ios-instalar": "No iPhone, toque em Compartilhar › Adicionar à Tela de Início e abra o SmartSub por lá para ativar os avisos.",
    bloqueado: "As notificações estão bloqueadas nas configurações do navegador. Os avisos continuam aparecendo dentro do app.",
    ativo: "Você recebe um aviso no celular antes de cada renovação.",
    inativo: "Receba um aviso no celular antes de cada renovação.",
  };
  return (
    <div className="setting" style={{ flexWrap: "wrap" }}>
      <span className="opt ic" style={{ width: 40, height: 40, borderRadius: 12, padding: 0 }}><Icone nome="bell" /></span>
      <div className="t"><b>Notificações {estado === "ativo" ? <span className="badge ok">ativas</span> : null}</b><span>{textos[estado]}</span></div>
      {estado === "inativo" && <button className="btn primary" onClick={ativar} disabled={pendente}>Ativar</button>}
      {estado === "ativo" && <button className="btn soft" onClick={desativar} disabled={pendente}>Desativar</button>}
      {msg && <p className="ok-msg" role="status" style={{ width: "100%", margin: 0 }}>{msg}</p>}
    </div>
  );
}

/** UC13: excluir conta e dados, com confirmação explícita. */
export function ExcluirConta() {
  const dialogo = useRef<HTMLDialogElement>(null);
  const [texto, setTexto] = useState("");
  const [erro, setErro] = useState<string | null>(null);
  const [pendente, iniciar] = useTransition();
  return (
    <>
      <button className="btn danger block" onClick={() => dialogo.current?.showModal()}><Icone nome="trash" tamanho={18} /> Excluir conta e dados</button>
      <dialog ref={dialogo} className="modal" aria-labelledby="dlg-exc-t">
        <h2 id="dlg-exc-t">Excluir sua conta?</h2>
        <p>Serão apagados sua conta, todas as assinaturas, avisos, preferências e aparelhos cadastrados. <b>Não dá para desfazer.</b></p>
        <div className="field" style={{ marginBottom: 12 }}>
          <label htmlFor="conf-exc">Digite EXCLUIR para confirmar</label>
          <input id="conf-exc" value={texto} onChange={(e) => setTexto(e.target.value)} autoComplete="off" />
        </div>
        {erro && <p className="err" role="alert">{erro}</p>}
        <div className="stack">
          <button className="btn danger block" disabled={texto !== "EXCLUIR" || pendente} onClick={() => iniciar(async () => { const r = await excluirConta(texto); if (r?.erro) setErro(r.erro); })}>
            Excluir definitivamente
          </button>
          <button className="btn soft block" onClick={() => dialogo.current?.close()}>Cancelar</button>
        </div>
      </dialog>
    </>
  );
}
