import Link from "next/link";
import { CalculadoraDePainel, type CriterioOrdenacao } from "@/domain/Painel";
import { Icone, Logo } from "@/components/icones";
import { Aviso } from "@/components/Aviso";
import { Tile } from "@/components/ui";
import { servicosDoUsuario } from "@/infrastructure/container";
import { mapas, paraVM } from "@/lib/apresentacao";
import { PainelInterativo } from "./PainelInterativo";

const ORDENS: [CriterioOrdenacao, string][] = [["vencimento", "Vencimento"], ["valor", "Maior valor"], ["alfabetica", "A–Z"]];

/** UC08 / US04: painel de gastos recorrentes. */
export default async function Inicio({ searchParams }: { searchParams: Promise<{ ordem?: string; cat?: string; salvo?: string; encerrada?: string }> }) {
  const sp = await searchParams;
  const ordem = (ORDENS.find(([k]) => k === sp.ordem)?.[0] ?? "vencimento") as CriterioOrdenacao;
  const s = await servicosDoUsuario();
  const [perfil, painel, categorias, servicos] = await Promise.all([
    s.contaService.perfil(s.usuarioId),
    s.painelService.montar(s.usuarioId, ordem),
    s.catalogo.listarCategorias(),
    s.catalogo.listarServicos(),
  ]);
  const { cats, servs } = mapas(categorias, servicos);
  const nomes = new Map(painel.ativas.map((a) => [a.id, a.nome]));
  const vm = (a: (typeof painel.ativas)[number]) => paraVM(a, painel.hoje, cats, servs, nomes);
  const primeiro = (perfil.nome || "você").split(" ")[0];
  const n = painel.resumo.quantidadeAtivas;
  const urgente = painel.alertas[0] ? vm(painel.alertas[0]) : null;
  const filtro = sp.cat && painel.resumo.porCategoria.some((c) => c.categoriaId === sp.cat) ? sp.cat : undefined;
  // Tudo o que o filtro e a ordenação precisam vai pronto para o aparelho (ver PainelInterativo).
  const calc = new CalculadoraDePainel(painel.hoje);
  const ordens = Object.fromEntries(ORDENS.map(([k]) => [k, calc.ordenar(painel.ativas, k).map((a) => a.id)])) as Record<CriterioOrdenacao, string[]>;
  const itens = painel.ativas.map((a) => ({ vm: vm(a), categoriaId: a.categoriaId, principalId: a.extraDe }));
  const categoriasDoPainel = painel.resumo.porCategoria.map((c) => ({
    id: c.categoriaId, nome: cats.get(c.categoriaId)?.nome ?? c.categoriaId, cor: cats.get(c.categoriaId)?.cor ?? "#ccc", mensal: c.totalMensal, percentual: c.percentual,
    anual: painel.ativas.filter((a) => a.categoriaId === c.categoriaId).reduce((t, a) => t + a.custoAnualEm(painel.hoje), 0),
  }));

  return (
    <>
      <Logo tamanho={42} />
      <div className="hello">
        <span className="avatar" aria-hidden="true">{primeiro[0]?.toUpperCase()}</span>
        <div className="t">
          <h1>Olá, {primeiro}</h1>
          <p>Você possui {n} assinatura{n === 1 ? "" : "s"} ativa{n === 1 ? "" : "s"}</p>
        </div>
        <Link className="iconbtn" href="/relatorios#avisos" aria-label={`Alertas de renovação: ${painel.alertas.length}`}>
          <Icone nome="bell" tamanho={24} />
          {painel.alertas.length > 0 && <span className="dot" />}
        </Link>
      </div>

      {sp.salvo && <Aviso>Assinatura salva.</Aviso>}
      {sp.encerrada && <Aviso>Acompanhamento encerrado.</Aviso>}

      {n === 0 ? (
        <div className="card empty" data-testid="painel-vazio">
          <b>Nenhuma assinatura cadastrada</b>
          <br />
          Leia uma fatura do cartão ou cadastre a primeira assinatura.
          <div className="row2" style={{ marginTop: 14 }}>
            <Link className="btn soft" href="/adicionar/fatura">Ler fatura</Link>
            <Link className="btn primary" href="/adicionar/manual">Cadastrar</Link>
          </div>
        </div>
      ) : (
        <PainelInterativo totalMensal={painel.resumo.totalMensal} totalAnual={painel.resumo.totalAnual} categorias={categoriasDoPainel} itens={itens} ordens={ordens} inicial={{ filtro, ordem }}>
          {urgente && (
            <section className="card urgent" aria-label="Próxima renovação" data-testid="alerta-urgente">
              <div className="top">
                <Tile tile={urgente.tile} />
                <div className="t">
                  <h3>{urgente.nome}</h3>
                  <span className="when">{urgente.quando}</span>
                </div>
                <span className="price">{urgente.valor}</span>
              </div>
              <p>A cobrança cai em {urgente.proximaCurta}. Se não usa mais, dá tempo de cancelar antes.</p>
              <div className="row2">
                <Link className="btn ghost" href={`/assinaturas/${urgente.id}`}>Detalhes</Link>
                <Link className="btn primary" href={`/assinaturas/${urgente.id}#cancelar`}>Ver como cancelar</Link>
              </div>
            </section>
          )}
        </PainelInterativo>
      )}
    </>
  );
}
