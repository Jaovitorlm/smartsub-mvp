"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useRef, useState, useTransition } from "react";
import { importarFatura, lerFatura } from "@/app/acoes";
import { Icone } from "@/components/icones";
import { Privacidade, Tile } from "@/components/ui";
import type { Categoria } from "@/domain/catalogo";
import type { CandidatoAssinatura } from "@/domain/LeitorDeFatura";
import { centavosParaCampo } from "@/domain/dinheiro";
import { PdfProtegido, extrairTextoDoArquivo, validarArquivo } from "@/infrastructure/ocr/extrairTexto";
import { type TileInfo, tileDe } from "@/lib/apresentacao";

type Item = CandidatoAssinatura & { incluir: boolean; valor: string; data: string };
type Etapa =
  | { tipo: "inicio" }
  | { tipo: "senha"; arquivo: File; incorreta: boolean }
  | { tipo: "lendo"; texto: string; fracao: number }
  | { tipo: "revisao"; itens: Item[]; avulsos: string[]; jaCadastradas: string[] };

export function LeituraDeFatura({ categorias, tiles }: { categorias: Categoria[]; tiles: Record<string, TileInfo> }) {
  const [etapa, setEtapa] = useState<Etapa>({ tipo: "inicio" });
  const [erro, setErro] = useState<string | null>(null);
  const [salvando, iniciar] = useTransition();
  const inputRef = useRef<HTMLInputElement>(null);
  const router = useRouter();

  async function processar(arquivo: File, senha?: string) {
    setErro(null);
    const invalido = validarArquivo(arquivo);
    if (invalido) return setErro(invalido);
    setEtapa({ tipo: "lendo", texto: "Preparando…", fracao: 0.02 });
    try {
      // A extração acontece aqui, no navegador. Só o texto segue para identificar as assinaturas.
      // A senha do PDF (se houver) também fica só aqui: não vai para o servidor e não é guardada.
      const texto = await extrairTextoDoArquivo(arquivo, (t, f) => setEtapa({ tipo: "lendo", texto: t, fracao: f }), senha);
      setEtapa({ tipo: "lendo", texto: "Procurando assinaturas…", fracao: 0.97 });
      const r = await lerFatura(texto);
      if (!r.ok) {
        setEtapa({ tipo: "inicio" });
        return setErro(r.erro);
      }
      setEtapa({
        tipo: "revisao",
        avulsos: r.avulsos,
        jaCadastradas: r.jaCadastradas,
        itens: r.candidatos.map((c) => ({ ...c, incluir: true, valor: c.valorCentavos !== null ? centavosParaCampo(c.valorCentavos) : c.valorTexto, data: c.dataCobranca ?? "" })),
      });
    } catch (e) {
      if (e instanceof PdfProtegido) return setEtapa({ tipo: "senha", arquivo, incorreta: e.motivo === "incorreta" });
      console.error(e);
      setEtapa({ tipo: "inicio" });
      const ehPdf = arquivo.type === "application/pdf" || /\.pdf$/i.test(arquivo.name);
      setErro(ehPdf
        ? "Não consegui ler este PDF. Confira se é a fatura do cartão ou envie um print da lista de lançamentos."
        : "Não consegui ler esta imagem. Tente uma foto mais nítida, com a lista de lançamentos inteira, ou cadastre manualmente.");
    } finally {
      if (inputRef.current) inputRef.current.value = "";
    }
  }

  async function usarExemplo() {
    const resp = await fetch("/exemplos/fatura-exemplo.pdf");
    const blob = await resp.blob();
    processar(new File([blob], "fatura-exemplo.pdf", { type: "application/pdf" }));
  }

  if (etapa.tipo === "inicio")
    return (
      <div className="stack">
        <p className="muted" style={{ margin: 0, lineHeight: 1.45 }}>Envie a fatura do cartão: foto da lista de lançamentos ou o PDF que o banco disponibiliza.</p>
        <label className="drop">
          <span className="icone-caixa lg" aria-hidden="true"><Icone nome="scan" tamanho={28} /></span>
          <b>Tirar foto ou escolher arquivo</b>
          <span className="muted" style={{ fontSize: ".85em" }}>PNG, JPG ou PDF · até 15 MB</span>
          <input ref={inputRef} type="file" accept="image/*,application/pdf" className="sr-only" data-testid="arquivo-fatura" onChange={(e) => e.target.files?.[0] && processar(e.target.files[0])} />
        </label>
        <button type="button" className="btn soft block" onClick={usarExemplo}><Icone nome="file" tamanho={18} /> Testar com uma fatura de exemplo</button>
        {erro && <p className="err" role="alert">{erro}</p>}
        <Privacidade>A leitura é feita no seu aparelho. O arquivo não é enviado nem guardado, e nada é salvo sem a sua conferência.</Privacidade>
        <p className="muted" style={{ fontSize: ".88em", textAlign: "center" }}>Prefere digitar? <Link href="/adicionar/manual">Cadastrar manualmente</Link></p>
      </div>
    );

  if (etapa.tipo === "senha")
    return <PedirSenha arquivo={etapa.arquivo} incorreta={etapa.incorreta} aoAbrir={(s) => processar(etapa.arquivo, s)} aoCancelar={() => setEtapa({ tipo: "inicio" })} />;

  if (etapa.tipo === "lendo")
    return (
      <div className="card" role="status" aria-live="polite">
        <b>{etapa.texto}</b>
        <div className="progress" aria-hidden="true"><i style={{ width: `${Math.round(etapa.fracao * 100)}%` }} /></div>
        <p className="muted" style={{ fontSize: ".85em", marginBottom: 0 }}>Fotos levam alguns segundos a mais que PDFs.</p>
      </div>
    );

  const { itens } = etapa;
  const selecionados = itens.filter((i) => i.incluir);
  const atualizar = (k: number, p: Partial<Item>) => setEtapa({ ...etapa, itens: itens.map((it, i) => (i === k ? { ...it, ...p } : it)) });

  function salvar() {
    setErro(null);
    iniciar(async () => {
      const r = await importarFatura(selecionados.map((i) => ({ servicoId: i.servicoId, nome: i.nome, categoriaId: i.categoriaId, valor: i.valor, dataCobranca: i.data })));
      if (r?.erro) return setErro(r.erro);
      router.push("/?salvo=1");
      router.refresh();
    });
  }

  return (
    <div className="stack">
      <div className="summary" data-testid="resumo-leitura">
        <span><b>{itens.length} assinatura{itens.length === 1 ? "" : "s"} encontrada{itens.length === 1 ? "" : "s"}.</b> Confira os dados antes de salvar.</span>
        {etapa.jaCadastradas.length > 0 && <span>Já cadastradas: {etapa.jaCadastradas.join(", ")}</span>}
        <span>Compras avulsas ignoradas: {etapa.avulsos.length}</span>
      </div>

      {itens.map((it, k) => {
        const tile = it.servicoId && tiles[it.servicoId] ? tiles[it.servicoId] : tileDe(it.nome);
        const confiavel = it.avisos.length === 0;
        return (
          <div key={it.chave} className={`cand ${it.incluir ? "" : "off"}`} data-testid="candidato">
            <div className="top">
              <input type="checkbox" checked={it.incluir} onChange={(e) => atualizar(k, { incluir: e.target.checked })} aria-label={`Incluir ${it.nome}`} />
              <Tile tile={tile} tamanho="sm" />
              <div className="t"><b>{it.nome}</b><small>{it.descricaoOriginal}</small></div>
              {confiavel ? <span className="badge ok">Leitura confiável</span> : <span className="badge">Confira</span>}
            </div>
            {it.incluir && (
              <div className="fields">
                <div className={`field full ${it.avisos.includes("conferir_servico") ? "flag" : ""}`}>
                  <label htmlFor={`n-${k}`}>Serviço</label>
                  <input id={`n-${k}`} value={it.nome} onChange={(e) => atualizar(k, { nome: e.target.value })} />
                  {it.avisos.includes("conferir_servico") && <span className="hint">Confira o nome: “{it.descricaoOriginal}” pode ser mais de um serviço.</span>}
                </div>
                <div className={`field ${it.avisos.includes("conferir_valor") ? "flag" : ""}`}>
                  <label htmlFor={`v-${k}`}>Valor (R$)</label>
                  <input id={`v-${k}`} inputMode="decimal" value={it.valor} onChange={(e) => atualizar(k, { valor: e.target.value })} />
                  {it.avisos.includes("conferir_valor") && <span className="hint">O OCR leu “{it.valorTexto}”. Confira.</span>}
                </div>
                <div className={`field ${it.avisos.includes("conferir_data") ? "flag" : ""}`}>
                  <label htmlFor={`d-${k}`}>Data da cobrança</label>
                  <input id={`d-${k}`} type="date" value={it.data} onChange={(e) => atualizar(k, { data: e.target.value })} />
                </div>
                <div className="field full">
                  <label htmlFor={`c-${k}`}>Categoria</label>
                  <select id={`c-${k}`} value={it.categoriaId} onChange={(e) => atualizar(k, { categoriaId: e.target.value })}>
                    {categorias.map((c) => <option key={c.id} value={c.id}>{c.nome}</option>)}
                  </select>
                </div>
              </div>
            )}
          </div>
        );
      })}

      {itens.length === 0 && <div className="card empty">Nenhuma assinatura nova encontrada nesta fatura.</div>}

      {etapa.avulsos.length > 0 && (
        <details className="avulsos">
          <summary>Ver os {etapa.avulsos.length} lançamentos ignorados</summary>
          <ul>{etapa.avulsos.map((a, i) => <li key={i}>{a}</li>)}</ul>
        </details>
      )}

      {erro && <p className="err" role="alert">{erro}</p>}
      <button className="btn primary block" onClick={salvar} disabled={!selecionados.length || salvando}>
        {salvando ? "Salvando…" : `Salvar ${selecionados.length} assinatura${selecionados.length === 1 ? "" : "s"}`}
      </button>
      <button className="btn soft block" onClick={() => setEtapa({ tipo: "inicio" })}>Ler outra fatura</button>
    </div>
  );
}

/** Fatura protegida: pede a senha e tenta abrir de novo, tudo no aparelho. */
function PedirSenha({ arquivo, incorreta, aoAbrir, aoCancelar }: { arquivo: File; incorreta: boolean; aoAbrir: (senha: string) => void; aoCancelar: () => void }) {
  const [senha, setSenha] = useState("");
  const [ver, setVer] = useState(false);
  return (
    <form
      className="stack"
      data-testid="pedir-senha"
      onSubmit={(e) => {
        e.preventDefault();
        if (senha) aoAbrir(senha);
      }}
    >
      <div className="card">
        <h2 style={{ marginTop: 0, display: "flex", alignItems: "center", gap: 8 }}><Icone nome="shield" tamanho={20} /> Esta fatura tem senha</h2>
        <p className="muted" style={{ margin: "0 0 12px", lineHeight: 1.45 }}>
          <b style={{ color: "var(--ink)" }}>{arquivo.name}</b> está protegido. Muitos bancos usam parte do CPF ou a data de nascimento.
          A regra costuma aparecer no e-mail da fatura ou no app do banco.
        </p>
        <div className="field">
          <label htmlFor="senha-pdf">Senha do PDF</label>
          <div style={{ display: "flex", gap: 8 }}>
            <input
              id="senha-pdf"
              type={ver ? "text" : "password"}
              value={senha}
              onChange={(e) => setSenha(e.target.value)}
              autoComplete="off"
              autoFocus
              aria-invalid={incorreta}
              aria-describedby={incorreta ? "senha-erro" : undefined}
              style={{ flex: 1 }}
            />
            <button type="button" className="btn soft" onClick={() => setVer((v) => !v)} aria-pressed={ver}>{ver ? "Ocultar" : "Mostrar"}</button>
          </div>
        </div>
        {incorreta && <p id="senha-erro" className="err" role="alert" style={{ marginBottom: 0 }}>Senha incorreta. Confira e tente de novo.</p>}
      </div>
      <button className="btn primary block" disabled={!senha}>Abrir fatura</button>
      <button type="button" className="btn soft block" onClick={aoCancelar}>Escolher outro arquivo</button>
      <Privacidade>A senha é usada só no seu aparelho para abrir o arquivo. Ela não é enviada ao SmartSub e não fica guardada.</Privacidade>
    </form>
  );
}
