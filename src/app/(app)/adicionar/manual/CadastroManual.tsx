"use client";
import { EXTRA_DE_SUGERIDO, INCLUIDOS_SUGERIDOS } from "@/domain/catalogo";
import { useFormulario } from "@/components/useFormulario";
import { useState } from "react";
import { cadastrarAssinatura } from "@/app/acoes";
import { Icone } from "@/components/icones";
import { Tile } from "@/components/ui";
import type { Categoria } from "@/domain/catalogo";
import type { TileInfo } from "@/lib/apresentacao";
import { OpcoesAntecedencia } from "@/components/OpcoesAntecedencia";

interface ServicoVM { id: string; nome: string; categoriaId: string; preco: string; plano: string | null; tile: TileInfo }

export function CadastroManual({ servicos, categorias, hoje, antecedenciaPadrao, principais = [] }: { servicos: ServicoVM[]; categorias: Categoria[]; hoje: string; antecedenciaPadrao: number; principais?: { id: string; nome: string; servicoId: string | null }[] }) {
  const [escolhido, setEscolhido] = useState<ServicoVM | "outro" | null>(null);
  const [busca, setBusca] = useState("");
  const [estado, acao, pendente] = useFormulario(cadastrarAssinatura);

  if (!escolhido) {
    const q = busca.trim().toLowerCase();
    const lista = servicos.filter((s) => s.nome.toLowerCase().includes(q));
    return (
      <>
        <div className="search">
          <Icone nome="search" tamanho={18} />
          <input placeholder="Buscar serviço" value={busca} onChange={(e) => setBusca(e.target.value)} aria-label="Buscar serviço" autoComplete="off" />
        </div>
        <div className="grid-svc">
          {lista.map((s) => (
            <button key={s.id} type="button" onClick={() => setEscolhido(s)}>
              <Tile tile={s.tile} tamanho="sm" />
              {s.nome}
            </button>
          ))}
          <button type="button" onClick={() => setEscolhido("outro")}>
            <span className="tile sm" style={{ background: "var(--teal-soft)", color: "var(--teal)" }}><Icone nome="plus" tamanho={20} /></span>
            Outro serviço
          </button>
        </div>
        <p className="nota-marcas">As marcas e os logos pertencem aos seus titulares. O SmartSub não é afiliado a esses serviços.</p>
      </>
    );
  }

  const s = escolhido === "outro" ? null : escolhido;
  const sugerida = s && EXTRA_DE_SUGERIDO[s.id] ? principais.find((x) => x.servicoId === EXTRA_DE_SUGERIDO[s.id])?.id ?? "" : "";
  const duplicada = estado?.campo === "duplicada";
  return (
    <form onSubmit={acao} className="stack" noValidate>
      <div className="dhead">
        {s ? <Tile tile={s.tile} tamanho="lg" /> : <span className="tile lg" style={{ background: "var(--teal-soft)", color: "var(--teal)" }}><Icone nome="pencil" tamanho={26} /></span>}
        {s?.plano && <small className="muted">Plano {s.plano} · preço de referência, confira</small>}
      </div>
      <input type="hidden" name="servicoId" value={s?.id ?? ""} />
      {duplicada && <input type="hidden" name="confirmarDuplicada" value="1" />}
      <div className="fields">
        <div className="field full">
          <label htmlFor="m-nome">Serviço</label>
          <input id="m-nome" name="nome" defaultValue={s?.nome ?? ""} placeholder="Ex.: Academia do bairro" required readOnly={!!s} />
        </div>
        <div className="field">
          <label htmlFor="m-valor">Valor (R$)</label>
          <input id="m-valor" name="valor" inputMode="decimal" defaultValue={s?.preco ?? ""} placeholder="0,00" required aria-invalid={estado?.campo === "valor"} />
        </div>
        <div className="field">
          <label htmlFor="m-per">Cobrança</label>
          <select id="m-per" name="periodicidade" defaultValue="mensal">
            <option value="mensal">Mensal</option>
            <option value="anual">Anual</option>
          </select>
        </div>
        <div className="field">
          <label htmlFor="m-data">Próxima cobrança</label>
          <input id="m-data" name="dataInicio" type="date" defaultValue={hoje} required aria-invalid={estado?.campo === "dataInicio"} />
        </div>
        <div className="field">
          <label htmlFor="m-cat">Categoria</label>
          <select id="m-cat" name="categoriaId" defaultValue={s?.categoriaId ?? "outros"}>
            {categorias.map((c) => <option key={c.id} value={c.id}>{c.nome}</option>)}
          </select>
        </div>
        <div className="field full">
          <label htmlFor="m-inc">Inclui (opcional)</label>
          <input id="m-inc" name="incluidos" defaultValue={(s && INCLUIDOS_SUGERIDOS[s.id]?.join(", ")) ?? ""} placeholder="Ex.: Disney+, Prime Video" maxLength={200} aria-describedby="m-inc-d" aria-invalid={estado?.campo === "incluidos"} />
          <span id="m-inc-d" className="hint muted">Serviços que vêm junto neste plano, sem cobrança própria. Separe por vírgula.</span>
        </div>
        {principais.length > 0 && (
          <div className="field full">
            <label htmlFor="m-extra">É um extra de (opcional)</label>
            <select id="m-extra" name="extraDe" defaultValue={sugerida} aria-describedby="m-extra-d">
              <option value="">Não, é uma assinatura independente</option>
              {principais.map((x) => <option key={x.id} value={x.id}>{x.nome}</option>)}
            </select>
            <span id="m-extra-d" className="hint muted">Para extras cobrados à parte que só funcionam com outra assinatura, como canais do Prime Video.</span>
          </div>
        )}
        <label className="field full check">
          <input type="checkbox" name="periodoGratuito" defaultChecked={false} />
          <span>Estou no período grátis <small>A data acima é a primeira cobrança. Até lá, não entra no total do mês.</small></span>
        </label>
        <div className="field full">
          <label htmlFor="m-alerta">Avisar</label>
          <select id="m-alerta" name="antecedencia" defaultValue={String(antecedenciaPadrao)}>
            <OpcoesAntecedencia />
          </select>
        </div>
      </div>
      {estado?.erro && <p className={duplicada ? "notice" : "err"} role="alert">{estado.erro}</p>}
      <button className="btn primary block" disabled={pendente}>{pendente ? "Salvando…" : duplicada ? "Salvar mesmo assim" : "Salvar assinatura"}</button>
      <button type="button" className="btn soft block" onClick={() => setEscolhido(null)}>Escolher outro serviço</button>
    </form>
  );
}
