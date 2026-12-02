import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { ErroNaoEncontrado } from "@/domain/erros";
import { formatarBR } from "@/domain/datas";
import { centavosParaCampo, formatarBRL } from "@/domain/dinheiro";
import { ROTULOS_ANTECEDENCIA } from "@/components/OpcoesAntecedencia";
import { Tile, Topo } from "@/components/ui";
import { servicosDoUsuario } from "@/infrastructure/container";
import { mapas, paraVM } from "@/lib/apresentacao";
import { AcoesAssinatura, CartaoCancelamento, FormEdicao } from "./Interativo";

export const metadata: Metadata = { title: "Assinatura" };

export default async function DetalheAssinatura({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const s = await servicosDoUsuario();
  let a;
  try {
    a = await s.assinaturaService.obter(s.usuarioId, id);
  } catch (e) {
    if (e instanceof ErroNaoEncontrado) notFound();
    throw e;
  }
  const [painel, categorias, servicos, instrucoes] = await Promise.all([
    s.painelService.montar(s.usuarioId),
    s.catalogo.listarCategorias(),
    s.catalogo.listarServicos(),
    s.cancelamentoService.instrucoesPara(s.usuarioId, id),
  ]);
  const { cats, servs } = mapas(categorias, servicos);
  const vm = paraVM(a, painel.hoje, cats, servs);
  const antecedencia = ROTULOS_ANTECEDENCIA.find(([d]) => d === a.antecedenciaAlertaDias)?.[1] ?? `${a.antecedenciaAlertaDias} dias antes`;

  if (!a.estaAtiva)
    return (
      <>
        <Topo titulo="" voltar="/relatorios" />
        <div className="dhead"><Tile tile={vm.tile} tamanho="lg" /><h1>{a.nome}</h1>
          <span className="badge mute">{a.situacao === "cancelada" ? "Cancelada" : "Acompanhamento encerrado"} em {a.encerradaEm ? formatarBR(a.encerradaEm) : "—"}</span></div>
      </>
    );

  return (
    <>
      <Topo titulo="" />
      <div className="dhead">
        <Tile tile={vm.tile} tamanho="lg" />
        <h1>{a.nome}</h1>
        <div className="p">{vm.valor} <small>/ {a.periodicidade === "anual" ? "ano" : "mês"}</small></div>
        <span className={`badge ${vm.emAlerta ? "" : "ok"}`}>{vm.quando}</span>
        {a.incluidos.length > 0 && <div className="incluidos" data-testid="incluidos" aria-label="Inclui">{a.incluidos.map((x) => <span key={x}>Inclui {x}</span>)}</div>}
      </div>
      <div className="facts">
        <div className="fact"><small>{vm.gratuito ? "Primeira cobrança" : "Próxima cobrança"}</small><b data-testid="proxima-cobranca">{formatarBR(vm.proxima)}</b></div>
        <div className="fact"><small>Custo por ano</small><b>{formatarBRL(a.custoAnual())}</b></div>
        <div className="fact"><small>Categoria</small><b>{vm.categoria.nome}</b></div>
        <div className="fact"><small>Aviso</small><b>{antecedencia}</b></div>
      </div>

      <div className="section-h" id="cancelar"><h2>Como cancelar</h2>{instrucoes.atualizadoEm && <small>atualizado em {formatarBR(instrucoes.atualizadoEm)}</small>}</div>
      <CartaoCancelamento assinaturaId={a.id} nome={a.nome} instrucoes={instrucoes} />

      <div className="section-h"><h2>Editar</h2></div>
      <FormEdicao
        id={a.id}
        valor={centavosParaCampo(a.valorCentavos)}
        dataInicio={vm.proxima}
        periodicidade={a.periodicidade}
        categoriaId={a.categoriaId}
        antecedencia={a.antecedenciaAlertaDias}
        incluidos={a.incluidos}
        periodoGratuito={a.periodoGratuito}
        categorias={categorias}
      />

      <AcoesAssinatura id={a.id} nome={a.nome} />
    </>
  );
}
