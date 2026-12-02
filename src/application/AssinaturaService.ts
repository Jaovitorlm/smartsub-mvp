import { ANTECEDENCIA_PADRAO, Assinatura, type Periodicidade } from "@/domain/Assinatura";
import { type CandidatoAssinatura, LeitorDeFatura, type ResultadoLeitura } from "@/domain/LeitorDeFatura";
import { interpretarValor } from "@/domain/dinheiro";
import { ErroDeValidacao, ErroNaoEncontrado } from "@/domain/erros";
import { limiteDeFaturasPorLeitura } from "./limites";
import type { GeradorDeId, Relogio, RepositorioDeAssinaturas, RepositorioDeCatalogo } from "./portas";

export interface EntradaAssinatura {
  servicoId: string | null;
  nome: string;
  categoriaId: string;
  valor: string;
  periodicidade: Periodicidade;
  dataInicio: string;
  antecedenciaAlertaDias?: number;
  incluidos?: string[];
  periodoGratuito?: boolean;
  /** id da assinatura principal (ex.: o Prime, para Canais Globo). "" ou null desliga. */
  extraDe?: string | null;
}

export type ResultadoCadastro = { ok: true; assinatura: Assinatura } | { ok: false; duplicada: Assinatura };

/** Casos de uso de cadastro e manutenção de assinaturas (UC03, UC04, UC05, UC06, UC07). */
export class AssinaturaService {
  constructor(
    private readonly assinaturas: RepositorioDeAssinaturas,
    private readonly catalogo: RepositorioDeCatalogo,
    private readonly ids: GeradorDeId,
    private readonly relogio: Relogio,
  ) {}

  /** UC03: cadastrar manualmente. Se o serviço já existir (3b), pede confirmação antes de duplicar. */
  async cadastrar(usuarioId: string, e: EntradaAssinatura, confirmarDuplicada = false): Promise<ResultadoCadastro> {
    const valor = interpretarValor(e.valor);
    if (!valor || valor.corrigido) throw new ErroDeValidacao("Informe o valor no formato 0,00.", "valor");
    if (e.servicoId && !(await this.catalogo.buscarServico(e.servicoId))) throw new ErroDeValidacao("Serviço não encontrado no catálogo.", "servico");

    if (!confirmarDuplicada) {
      const existente = await this.buscarDuplicada(usuarioId, e.servicoId, e.nome);
      if (existente) return { ok: false, duplicada: existente };
    }
    const nova = Assinatura.criar(this.ids.novo(), {
      usuarioId,
      servicoId: e.servicoId,
      nome: e.nome,
      categoriaId: e.categoriaId,
      valorCentavos: valor.centavos,
      periodicidade: e.periodicidade,
      dataInicio: e.dataInicio,
      antecedenciaAlertaDias: e.antecedenciaAlertaDias ?? ANTECEDENCIA_PADRAO,
      incluidos: e.incluidos,
      periodoGratuito: e.periodoGratuito,
    });
    if (e.extraDe) nova.vincularComoExtraDe(await this.obterPrincipal(usuarioId, e.extraDe), 0);
    await this.assinaturas.salvar(nova);
    return { ok: true, assinatura: nova };
  }

  /** UC04 passos 2–3: interpreta o texto extraído da fatura e marca o que já está cadastrado. */
  async lerFatura(usuarioId: string, texto: string): Promise<ResultadoLeitura & { jaCadastradas: string[] }> {
    return this.lerFaturas(usuarioId, [texto]);
  }

  /** Várias faturas de uma vez: meses do mesmo cartão (recorrência, planos anuais) ou um mês de cada cartão. */
  async lerFaturas(usuarioId: string, textos: string[]): Promise<ResultadoLeitura & { jaCadastradas: string[] }> {
    const limite = limiteDeFaturasPorLeitura();
    if (textos.length > limite) throw new ErroDeValidacao(`Envie no máximo ${limite} faturas por vez.`);
    const validos = textos.filter((t) => t && t.trim().length >= 10);
    if (validos.length === 0) throw new ErroDeValidacao("Não foi possível ler texto neste arquivo. Tente outra foto, com boa luz, ou cadastre manualmente.");
    const leitor = new LeitorDeFatura(await this.catalogo.listarServicos(), this.relogio.hoje());
    const resultado = leitor.lerVarias(validos);
    const ativas = (await this.assinaturas.listarDoUsuario(usuarioId)).filter((a) => a.estaAtiva);
    const jaCadastradas = new Set<string>();
    const novo = (c: CandidatoAssinatura) => {
      const dup = ativas.find((a) => (c.servicoId && a.servicoId === c.servicoId) || a.nome.toLowerCase() === c.nome.toLowerCase());
      if (dup) jaCadastradas.add(dup.nome);
      return !dup;
    };
    resultado.candidatos = resultado.candidatos.filter(novo);
    resultado.possiveis = resultado.possiveis.filter(novo);
    return { ...resultado, jaCadastradas: [...jaCadastradas] };
  }

  /**
   * UC04 passo 6 + UC05: registra só os itens conferidos pelo usuário.
   * Valida todos antes de salvar qualquer um (tudo ou nada).
   */
  async importarConferidas(usuarioId: string, itens: (Pick<CandidatoAssinatura, "servicoId" | "nome" | "categoriaId"> & { valor: string; dataCobranca: string; periodicidade?: Periodicidade })[]): Promise<Assinatura[]> {
    if (itens.length === 0) throw new ErroDeValidacao("Selecione pelo menos uma assinatura para salvar.");
    const usuario = usuarioId;
    const novas = itens.map((it, i) => {
      const valor = interpretarValor(it.valor);
      if (!valor || valor.corrigido) throw new ErroDeValidacao(`Confira o valor de "${it.nome || `item ${i + 1}`}".`, "valor");
      return Assinatura.criar(this.ids.novo(), {
        usuarioId: usuario,
        servicoId: it.servicoId,
        nome: it.nome,
        categoriaId: it.categoriaId,
        valorCentavos: valor.centavos,
        periodicidade: it.periodicidade ?? "mensal",
        dataInicio: it.dataCobranca,
        antecedenciaAlertaDias: ANTECEDENCIA_PADRAO,
      });
    });
    await this.assinaturas.salvarVarias(novas);
    return novas;
  }

  async obter(usuarioId: string, id: string): Promise<Assinatura> {
    const a = await this.assinaturas.buscar(usuarioId, id);
    if (!a) throw new ErroNaoEncontrado("Assinatura não encontrada.");
    return a;
  }

  /** UC06 */
  async editar(usuarioId: string, id: string, e: Partial<EntradaAssinatura>): Promise<Assinatura> {
    const a = await this.obter(usuarioId, id);
    let valorCentavos: number | undefined;
    if (e.valor !== undefined) {
      const v = interpretarValor(e.valor);
      if (!v || v.corrigido) throw new ErroDeValidacao("Informe o valor no formato 0,00.", "valor");
      valorCentavos = v.centavos;
    }
    a.editar({
      nome: e.nome,
      valorCentavos,
      periodicidade: e.periodicidade,
      dataInicio: e.dataInicio,
      categoriaId: e.categoriaId,
      antecedenciaAlertaDias: e.antecedenciaAlertaDias,
      incluidos: e.incluidos,
      periodoGratuito: e.periodoGratuito,
    });
    if (e.extraDe !== undefined) {
      const extrasDesta = (await this.listarExtras(usuarioId, a.id)).length;
      a.vincularComoExtraDe(e.extraDe ? await this.obterPrincipal(usuarioId, e.extraDe) : null, extrasDesta);
    }
    await this.assinaturas.salvar(a);
    return a;
  }

  /** Extras ativos ligados a esta assinatura (ex.: Canais Globo, para o Amazon Prime). */
  async listarExtras(usuarioId: string, id: string): Promise<Assinatura[]> {
    return (await this.assinaturas.listarDoUsuario(usuarioId)).filter((x) => x.estaAtiva && x.extraDe === id);
  }

  private async obterPrincipal(usuarioId: string, id: string): Promise<Assinatura> {
    const p = await this.assinaturas.buscar(usuarioId, id);
    if (!p) throw new ErroDeValidacao("Assinatura principal não encontrada.", "extraDe");
    return p;
  }

  /** UC07 */
  async encerrarAcompanhamento(usuarioId: string, id: string): Promise<void> {
    const a = await this.obter(usuarioId, id);
    a.encerrarAcompanhamento(this.relogio.hoje());
    // Só deixou de acompanhar a principal: os extras continuam, agora sem ligação.
    const extras = await this.listarExtras(usuarioId, id);
    for (const x of extras) x.vincularComoExtraDe(null, 0);
    await this.assinaturas.salvarVarias([a, ...extras]);
  }

  /** US06: o usuário voltou do site do provedor e confirmou o cancelamento. */
  async confirmarCancelamento(usuarioId: string, id: string): Promise<string[]> {
    const a = await this.obter(usuarioId, id);
    const hoje = this.relogio.hoje();
    a.marcarComoCancelada(hoje);
    // Sem a principal, o extra para de funcionar (ex.: sem Prime, sem Canais Globo): sai junto e vira economia.
    const extras = await this.listarExtras(usuarioId, id);
    for (const x of extras) x.marcarComoCancelada(hoje);
    await this.assinaturas.salvarVarias([a, ...extras]);
    return extras.map((x) => x.nome);
  }

  private async buscarDuplicada(usuarioId: string, servicoId: string | null, nome: string) {
    const ativas = (await this.assinaturas.listarDoUsuario(usuarioId)).filter((a) => a.estaAtiva);
    return ativas.find((a) => (servicoId && a.servicoId === servicoId) || a.nome.trim().toLowerCase() === nome.trim().toLowerCase()) ?? null;
  }
}
