"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState, useTransition } from "react";
import { importarFatura, lerFatura } from "@/app/acoes";
import { Icone } from "@/components/icones";
import { Privacidade, Tile } from "@/components/ui";
import type { Categoria } from "@/domain/catalogo";
import type { CandidatoAssinatura } from "@/domain/LeitorDeFatura";
import { centavosParaCampo } from "@/domain/dinheiro";
import { PdfProtegido, extrairTextoDoArquivo, validarArquivo } from "@/infrastructure/ocr/extrairTexto";
import { type TileInfo, tileDe } from "@/lib/apresentacao";

type Item = CandidatoAssinatura & { incluir: boolean; valor: string; data: string; periodicidade: "mensal" | "anual" };
/** Leitura em andamento: arquivos na fila, textos já extraídos e o índice do próximo. */
type Fila = { arquivos: File[]; textos: string[]; pulados: string[]; i: number };
type Etapa =
  | { tipo: "inicio" }
  | { tipo: "senha"; fila: Fila; incorreta: boolean }
  | { tipo: "lendo"; texto: string; fracao: number }
  | { tipo: "revisao"; itens: Item[]; possiveis: Item[]; avulsos: string[]; jaCadastradas: string[]; faturas: number; pulados: string[] };

const paraItem = (incluir: boolean) => (c: CandidatoAssinatura): Item => ({
  ...c,
  incluir,
  valor: c.valorCentavos !== null ? centavosParaCampo(c.valorCentavos) : c.valorTexto,
  data: c.dataCobranca ?? "",
  periodicidade: "mensal",
});

export function LeituraDeFatura({ categorias, tiles, limite }: { categorias: Categoria[]; tiles: Record<string, TileInfo>; limite: number }) {
  const [etapa, setEtapa] = useState<Etapa>({ tipo: "inicio" });
  const [erro, setErro] = useState<string | null>(null);
  const [salvando, iniciar] = useTransition();
  const inputRef = useRef<HTMLInputElement>(null);
  const router = useRouter();

  function escolher(lista: FileList | null) {
    setErro(null);
    const arquivos = Array.from(lista ?? []);
    if (inputRef.current) inputRef.current.value = "";
    if (!arquivos.length) return;
    if (arquivos.length > limite) return setErro(`Envie no máximo ${limite} faturas por vez.`);
    for (const a of arquivos) {
      const invalido = validarArquivo(a);
      if (invalido) return setErro(arquivos.length > 1 ? `${a.name}: ${invalido}` : invalido);
    }
    continuar({ arquivos, textos: [], pulados: [], i: 0 });
  }

  // Arquivo escolhido antes de a página terminar de carregar (celular lento): o onChange ainda não existia
  // e a escolha se perderia. Ao carregar, se já há arquivo no campo, segue com ele.
  useEffect(() => {
    const el = inputRef.current;
    if (el?.files?.length) queueMicrotask(() => escolher(el.files));
    // eslint-disable-next-line react-hooks/exhaustive-deps -- só na montagem
  }, []);

  /** Lê os arquivos um a um, no aparelho. Se um PDF pedir senha, pausa e pergunta; depois segue de onde parou. */
  async function continuar(fila: Fila, senha?: string) {
    const { arquivos } = fila;
    const total = arquivos.length;
    const textos = [...fila.textos];
    for (let i = fila.i; i < total; i++) {
      const arquivo = arquivos[i];
      const prefixo = total > 1 ? `Fatura ${i + 1} de ${total} · ` : "";
      setEtapa({ tipo: "lendo", texto: `${prefixo}Preparando…`, fracao: (i + 0.02) / total });
      try {
        // A extração acontece aqui, no navegador. Só o texto segue para identificar as assinaturas.
        // A senha do PDF (se houver) também fica só aqui: não vai para o servidor e não é guardada.
        const texto = await extrairTextoDoArquivo(arquivo, (t, f) => setEtapa({ tipo: "lendo", texto: prefixo + t, fracao: (i + f) / total }), i === fila.i ? senha : undefined);
        textos.push(texto);
      } catch (e) {
        if (e instanceof PdfProtegido) return setEtapa({ tipo: "senha", fila: { ...fila, textos, i }, incorreta: e.motivo === "incorreta" });
        console.error(e);
        if (total === 1) {
          setEtapa({ tipo: "inicio" });
          const ehPdf = arquivo.type === "application/pdf" || /\.pdf$/i.test(arquivo.name);
          return setErro(ehPdf
            ? "Não consegui ler este PDF. Confira se é a fatura do cartão ou envie um print da lista de lançamentos."
            : "Não consegui ler esta imagem. Tente uma foto mais nítida, com a lista de lançamentos inteira, ou cadastre manualmente.");
        }
        fila = { ...fila, pulados: [...fila.pulados, arquivo.name] };
      }
    }
    if (!textos.length) {
      setEtapa({ tipo: "inicio" });
      return setErro("Não consegui ler nenhum dos arquivos. Tente PDFs da fatura ou fotos mais nítidas.");
    }
    setEtapa({ tipo: "lendo", texto: total > 1 ? "Comparando as faturas e procurando assinaturas…" : "Procurando assinaturas…", fracao: 0.97 });
    const r = await lerFatura(textos);
    if (!r.ok) {
      setEtapa({ tipo: "inicio" });
      return setErro(r.erro);
    }
    setEtapa({
      tipo: "revisao",
      avulsos: r.avulsos,
      jaCadastradas: r.jaCadastradas,
      faturas: r.faturas,
      pulados: fila.pulados,
      itens: r.candidatos.map(paraItem(true)),
      possiveis: r.possiveis.map(paraItem(false)),
    });
  }

  function pularArquivo(fila: Fila) {
    const nome = fila.arquivos[fila.i].name;
    const resto = { ...fila, pulados: [...fila.pulados, nome], i: fila.i + 1 };
    if (fila.arquivos.length === 1) return setEtapa({ tipo: "inicio" });
    continuar(resto);
  }

  async function usarExemplo() {
    const resp = await fetch("/exemplos/fatura-exemplo.pdf");
    const blob = await resp.blob();
    continuar({ arquivos: [new File([blob], "fatura-exemplo.pdf", { type: "application/pdf" })], textos: [], pulados: [], i: 0 });
  }

  if (etapa.tipo === "inicio")
    return (
      <div className="stack">
        <p className="muted" style={{ margin: 0, lineHeight: 1.45 }}>Envie a fatura do cartão: foto da lista de lançamentos ou o PDF que o banco disponibiliza.</p>
        <label className="drop">
          <span className="icone-caixa lg" aria-hidden="true"><Icone nome="scan" tamanho={28} /></span>
          <b>Tirar foto ou escolher arquivos</b>
          <span className="muted" style={{ fontSize: ".85em" }}>PNG, JPG ou PDF · até 15 MB · até {limite} faturas de uma vez</span>
          <input ref={inputRef} type="file" multiple accept="image/*,application/pdf" className="sr-only" data-testid="arquivo-fatura" onChange={(e) => escolher(e.target.files)} />
        </label>
        <div className="dica" data-testid="dica-varias">
          <b>Dica: envie mais de uma fatura</b>
          <ul>
            <li><b>Vários meses do mesmo cartão</b> (3 a 6): o app percebe o que se repete todo mês, mesmo serviço que ele não conhece, e pega planos anuais no mês em que caem.</li>
            <li><b>Uma fatura de cada cartão</b>: assinaturas costumam ficar espalhadas em cartões diferentes.</li>
          </ul>
        </div>
        <button type="button" className="btn soft block" onClick={usarExemplo}><Icone nome="file" tamanho={18} /> Testar com uma fatura de exemplo</button>
        {erro && <p className="err" role="alert">{erro}</p>}
        <Privacidade>A leitura é feita no seu aparelho. Os arquivos não são enviados nem guardados, e nada é salvo sem a sua conferência.</Privacidade>
        <p className="muted" style={{ fontSize: ".88em", textAlign: "center" }}>
          Prefere digitar? <Link href="/adicionar/manual">Cadastrar manualmente</Link> · <Link href="/adicionar/onde-procurar">Onde mais procurar</Link>
        </p>
      </div>
    );

  if (etapa.tipo === "senha") {
    const { fila } = etapa;
    const varias = fila.arquivos.length > 1;
    return (
      <PedirSenha
        key={`${fila.i}-${etapa.incorreta}`}
        arquivo={fila.arquivos[fila.i]}
        posicao={varias ? `Fatura ${fila.i + 1} de ${fila.arquivos.length}` : null}
        incorreta={etapa.incorreta}
        aoAbrir={(s) => continuar(fila, s)}
        aoCancelar={() => (varias ? pularArquivo(fila) : setEtapa({ tipo: "inicio" }))}
        textoCancelar={varias ? "Pular esta fatura" : "Escolher outro arquivo"}
      />
    );
  }

  if (etapa.tipo === "lendo")
    return (
      <div className="card" role="status" aria-live="polite">
        <b>{etapa.texto}</b>
        <div className="progress" aria-hidden="true"><i style={{ width: `${Math.round(etapa.fracao * 100)}%` }} /></div>
        <p className="muted" style={{ fontSize: ".85em", marginBottom: 0 }}>Fotos levam alguns segundos a mais que PDFs.</p>
      </div>
    );

  const revisao = etapa;
  const selecionados = [...revisao.itens, ...revisao.possiveis].filter((i) => i.incluir);
  const atualizar = (lista: "itens" | "possiveis", k: number, p: Partial<Item>) =>
    setEtapa({ ...revisao, [lista]: revisao[lista].map((it, i) => (i === k ? { ...it, ...p } : it)) });

  function salvar() {
    setErro(null);
    iniciar(async () => {
      const r = await importarFatura(selecionados.map((i) => ({ servicoId: i.servicoId, nome: i.nome, categoriaId: i.categoriaId, valor: i.valor, dataCobranca: i.data, periodicidade: i.periodicidade })));
      if (r?.erro) return setErro(r.erro);
      router.push("/?salvo=1");
      router.refresh();
    });
  }

  const cartao = (lista: "itens" | "possiveis", it: Item, k: number) => (
    <Candidato key={it.chave} it={it} k={`${lista}-${k}`} tile={it.servicoId && tiles[it.servicoId] ? tiles[it.servicoId] : tileDe(it.nome)} categorias={categorias} faturas={revisao.faturas} atualizar={(p) => atualizar(lista, k, p)} />
  );

  return (
    <div className="stack">
      <div className="summary" data-testid="resumo-leitura">
        <span><b>{revisao.itens.length} assinatura{revisao.itens.length === 1 ? "" : "s"} encontrada{revisao.itens.length === 1 ? "" : "s"}</b>{revisao.faturas > 1 ? ` em ${revisao.faturas} faturas` : ""}. Confira os dados antes de salvar.</span>
        {revisao.jaCadastradas.length > 0 && <span>Já cadastradas: {revisao.jaCadastradas.join(", ")}</span>}
        {revisao.pulados.length > 0 && <span>Não lidas: {revisao.pulados.join(", ")}</span>}
        <span>Compras avulsas ignoradas: {revisao.avulsos.length}</span>
      </div>

      {revisao.itens.map((it, k) => cartao("itens", it, k))}
      {revisao.itens.length === 0 && <div className="card empty">Nenhuma assinatura nova encontrada {revisao.faturas > 1 ? "nestas faturas" : "nesta fatura"}.</div>}

      {revisao.possiveis.length > 0 && (
        <section className="stack" data-testid="possiveis" aria-labelledby="titulo-possiveis">
          <div>
            <h2 id="titulo-possiveis" style={{ margin: "8px 0 2px" }}>Pode ser assinatura?</h2>
            <p className="muted" style={{ margin: 0, fontSize: ".9em", lineHeight: 1.45 }}>Cobranças com cara de serviço digital. Marque as que forem assinaturas suas.</p>
          </div>
          {revisao.possiveis.map((it, k) => cartao("possiveis", it, k))}
        </section>
      )}

      {revisao.avulsos.length > 0 && (
        <details className="avulsos">
          <summary>Ver os {revisao.avulsos.length} lançamentos ignorados</summary>
          <ul>{revisao.avulsos.map((a, i) => <li key={i}>{a}</li>)}</ul>
        </details>
      )}

      <Link href="/adicionar/onde-procurar" className="dica link" data-testid="lembrete-cartoes">
        <b>Faltou alguma? Confira os outros cartões</b>
        <span>Assinaturas pela Google Play, Apple, Amazon ou Mercado Livre podem estar em outro cartão. Veja onde conferir.</span>
      </Link>

      {erro && <p className="err" role="alert">{erro}</p>}
      <button className="btn primary block" onClick={salvar} disabled={!selecionados.length || salvando}>
        {salvando ? "Salvando…" : `Salvar ${selecionados.length} assinatura${selecionados.length === 1 ? "" : "s"}`}
      </button>
      <button className="btn soft block" onClick={() => setEtapa({ tipo: "inicio" })}>Ler outras faturas</button>
    </div>
  );
}

function Selo({ it, faturas }: { it: Item; faturas: number }) {
  if (it.motivo === "possivel") return <span className="badge mute">Pode ser</span>;
  if (it.motivo === "recorrente") return <span className="badge ok">Repete em {it.ocorrencias} faturas</span>;
  if (it.avisos.length) return <span className="badge">Confira</span>;
  if (faturas > 1 && it.ocorrencias > 1) return <span className="badge ok">Em {it.ocorrencias} faturas</span>;
  return <span className="badge ok">Leitura confiável</span>;
}

function Candidato({ it, k, tile, categorias, faturas, atualizar }: { it: Item; k: string; tile: TileInfo; categorias: Categoria[]; faturas: number; atualizar: (p: Partial<Item>) => void }) {
  return (
    <div className={`cand ${it.incluir ? "" : "off"}`} data-testid={it.motivo === "possivel" ? "possivel" : "candidato"}>
      <div className="top">
        <input type="checkbox" checked={it.incluir} onChange={(e) => atualizar({ incluir: e.target.checked })} aria-label={`Incluir ${it.nome}`} />
        <Tile tile={tile} tamanho="sm" />
        <div className="t"><b>{it.nome}</b><small>{it.descricaoOriginal}{it.motivo === "loja" ? " · cobrado pela loja de apps" : ""}</small></div>
        <Selo it={it} faturas={faturas} />
      </div>
      {it.incluir && (
        <div className="fields">
          <div className={`field full ${it.avisos.includes("conferir_servico") ? "flag" : ""}`}>
            <label htmlFor={`n-${k}`}>Serviço</label>
            <input id={`n-${k}`} value={it.nome} onChange={(e) => atualizar({ nome: e.target.value })} />
            {it.avisos.includes("conferir_servico") && <span className="hint">Confira o nome: “{it.descricaoOriginal}” pode ser mais de um serviço.</span>}
          </div>
          <div className={`field ${it.avisos.includes("conferir_valor") ? "flag" : ""}`}>
            <label htmlFor={`v-${k}`}>Valor (R$)</label>
            <input id={`v-${k}`} inputMode="decimal" value={it.valor} onChange={(e) => atualizar({ valor: e.target.value })} />
            {it.avisos.includes("conferir_valor") && <span className="hint">O OCR leu “{it.valorTexto}”. Confira.</span>}
          </div>
          <div className={`field ${it.avisos.includes("conferir_data") ? "flag" : ""}`}>
            <label htmlFor={`d-${k}`}>Data da cobrança</label>
            <input id={`d-${k}`} type="date" value={it.data} onChange={(e) => atualizar({ data: e.target.value })} />
          </div>
          <div className="field">
            <label htmlFor={`p-${k}`}>Cobrança</label>
            <select id={`p-${k}`} value={it.periodicidade} onChange={(e) => atualizar({ periodicidade: e.target.value as Item["periodicidade"] })}>
              <option value="mensal">Mensal</option>
              <option value="anual">Anual</option>
            </select>
          </div>
          <div className="field">
            <label htmlFor={`c-${k}`}>Categoria</label>
            <select id={`c-${k}`} value={it.categoriaId} onChange={(e) => atualizar({ categoriaId: e.target.value })}>
              {categorias.map((c) => <option key={c.id} value={c.id}>{c.nome}</option>)}
            </select>
          </div>
        </div>
      )}
    </div>
  );
}

/** Fatura protegida: pede a senha e tenta abrir de novo, tudo no aparelho. */
function PedirSenha({ arquivo, posicao, incorreta, aoAbrir, aoCancelar, textoCancelar }: { arquivo: File; posicao: string | null; incorreta: boolean; aoAbrir: (senha: string) => void; aoCancelar: () => void; textoCancelar: string }) {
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
        {posicao && <p className="muted" style={{ margin: "-6px 0 8px", fontSize: ".85em" }}>{posicao}</p>}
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
      <button type="button" className="btn soft block" onClick={aoCancelar}>{textoCancelar}</button>
      <Privacidade>A senha é usada só no seu aparelho para abrir o arquivo. Ela não é enviada ao SmartSub e não fica guardada.</Privacidade>
    </form>
  );
}
