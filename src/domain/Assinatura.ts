import { type DataISO, diaDoMes, diferencaEmDias, ehDataValida, somarMeses } from "./datas";
import type { Centavos } from "./dinheiro";
import { ErroDeValidacao } from "./erros";

export type Periodicidade = "mensal" | "anual";
/** ativa: acompanhada; cancelada: o usuário cancelou no provedor pelo atalho do app; encerrada: só deixou de acompanhar. */
export type SituacaoAssinatura = "ativa" | "cancelada" | "encerrada";

export const ANTECEDENCIAS_PERMITIDAS = [1, 2, 3, 7] as const;
export const ANTECEDENCIA_PADRAO = 2; // 48 horas (US05)

export interface DadosAssinatura {
  id: string;
  usuarioId: string;
  servicoId: string | null;
  nome: string;
  categoriaId: string;
  valorCentavos: Centavos;
  periodicidade: Periodicidade;
  /** Data da primeira cobrança conhecida. As próximas são derivadas dela (atributo derivado do modelo ER). */
  dataInicio: DataISO;
  antecedenciaAlertaDias: number;
  situacao: SituacaoAssinatura;
  encerradaEm: DataISO | null;
  criadaEm?: string;
  /** Serviços que vêm junto, sem cobrança própria (ex.: Meli+ inclui Disney+; Prime inclui Prime Video). */
  incluidos?: string[];
  /** Ainda no período grátis: a primeira cobrança é em dataInicio. Até lá não entra no total. */
  periodoGratuito?: boolean;
  /**
   * Extra cobrado à parte que depende de outra assinatura (ex.: Canais Globo é extra do Amazon Prime).
   * Guarda o id da assinatura principal. Se a principal for cancelada, o extra deixa de funcionar.
   */
  extraDe?: string | null;
}

const MAX_INCLUIDOS = 8;

export type NovaAssinatura = Omit<DadosAssinatura, "id" | "situacao" | "encerradaEm" | "criadaEm">;

/** Normaliza a lista de serviços incluídos: tira vazios, espaços e repetidos. */
export function normalizarIncluidos(lista: string[] | undefined | null): string[] {
  const vistos = new Set<string>();
  return (lista ?? [])
    .map((s) => s.replace(/\s+/g, " ").trim())
    .filter((s) => s && !vistos.has(s.toLowerCase()) && vistos.add(s.toLowerCase()));
}

/**
 * Entidade central do modelo: o contrato recorrente que o usuário acompanha.
 * Concentra as regras de cobrança, custo e alerta.
 */
export class Assinatura {
  private constructor(private dados: DadosAssinatura) {}

  /** Cria uma assinatura nova, validando as regras de cadastro (UC03 passo 3). */
  static criar(id: string, nova: NovaAssinatura): Assinatura {
    const a = new Assinatura({
      ...nova, id, nome: nova.nome.trim(), situacao: "ativa", encerradaEm: null,
      incluidos: normalizarIncluidos(nova.incluidos), periodoGratuito: nova.periodoGratuito ?? false, extraDe: nova.extraDe ?? null,
    });
    a.validar();
    return a;
  }

  /** Reconstrói a partir do banco (sem revalidar). */
  static restaurar(dados: DadosAssinatura): Assinatura {
    return new Assinatura({ ...dados });
  }

  get id() { return this.dados.id; }
  get usuarioId() { return this.dados.usuarioId; }
  get servicoId() { return this.dados.servicoId; }
  get nome() { return this.dados.nome; }
  get categoriaId() { return this.dados.categoriaId; }
  get valorCentavos() { return this.dados.valorCentavos; }
  get periodicidade() { return this.dados.periodicidade; }
  get dataInicio() { return this.dados.dataInicio; }
  get antecedenciaAlertaDias() { return this.dados.antecedenciaAlertaDias; }
  get situacao() { return this.dados.situacao; }
  get encerradaEm() { return this.dados.encerradaEm; }
  get estaAtiva() { return this.dados.situacao === "ativa"; }
  get incluidos() { return this.dados.incluidos ?? []; }
  get periodoGratuito() { return this.dados.periodoGratuito ?? false; }
  get extraDe() { return this.dados.extraDe ?? null; }

  /**
   * Liga este extra a uma assinatura principal (um nível só: a principal não pode ser extra de outra,
   * e uma assinatura que já tem extras não vira extra). Passe null para desligar.
   */
  vincularComoExtraDe(principal: Assinatura | null, extrasDesta: number): void {
    if (!principal) {
      this.dados = { ...this.dados, extraDe: null };
      return;
    }
    if (principal.id === this.id) throw new ErroDeValidacao("Uma assinatura não pode ser extra dela mesma.", "extraDe");
    if (principal.usuarioId !== this.usuarioId) throw new ErroDeValidacao("Assinatura principal não encontrada.", "extraDe");
    if (!principal.estaAtiva) throw new ErroDeValidacao("A assinatura principal precisa estar ativa.", "extraDe");
    if (principal.extraDe) throw new ErroDeValidacao(`${principal.nome} já é um extra. Escolha a assinatura principal.`, "extraDe");
    if (extrasDesta > 0) throw new ErroDeValidacao(`${this.nome} tem extras ligados a ela e não pode virar extra.`, "extraDe");
    this.dados = { ...this.dados, extraDe: principal.id };
  }

  /** Ainda não houve cobrança: está no período grátis e a primeira cobrança é depois de hoje. */
  emPeriodoGratuito(hoje: DataISO): boolean {
    return this.periodoGratuito && diferencaEmDias(hoje, this.dados.dataInicio) > 0;
  }

  paraDados(): DadosAssinatura {
    return { ...this.dados };
  }

  validar(): void {
    const d = this.dados;
    if (!d.nome || d.nome.length < 2) throw new ErroDeValidacao("Informe o nome do serviço.", "nome");
    if (d.nome.length > 80) throw new ErroDeValidacao("O nome do serviço deve ter no máximo 80 caracteres.", "nome");
    if (!Number.isInteger(d.valorCentavos) || d.valorCentavos <= 0) throw new ErroDeValidacao("Informe um valor maior que zero.", "valor");
    if (d.valorCentavos > 10_000_000) throw new ErroDeValidacao("Valor acima do limite (R$ 100.000,00).", "valor");
    if (d.periodicidade !== "mensal" && d.periodicidade !== "anual") throw new ErroDeValidacao("Periodicidade deve ser mensal ou anual.", "periodicidade");
    if (!ehDataValida(d.dataInicio)) throw new ErroDeValidacao("Informe uma data de cobrança válida.", "dataInicio");
    if (!(ANTECEDENCIAS_PERMITIDAS as readonly number[]).includes(d.antecedenciaAlertaDias)) throw new ErroDeValidacao("Antecedência do alerta inválida.", "antecedencia");
    if (!d.categoriaId) throw new ErroDeValidacao("Escolha uma categoria.", "categoria");
    const inc = d.incluidos ?? [];
    if (inc.length > MAX_INCLUIDOS) throw new ErroDeValidacao(`Informe no máximo ${MAX_INCLUIDOS} serviços incluídos.`, "incluidos");
    if (inc.some((s) => s.length > 40)) throw new ErroDeValidacao("Cada serviço incluído deve ter no máximo 40 caracteres.", "incluidos");
  }

  /** Data da próxima cobrança a partir de hoje (inclusive). Regra de negócio do UC10. */
  proximaCobranca(hoje: DataISO): DataISO {
    const passo = this.dados.periodicidade === "anual" ? 12 : 1;
    const diaRef = diaDoMes(this.dados.dataInicio);
    if (diferencaEmDias(hoje, this.dados.dataInicio) >= 0) return this.dados.dataInicio;
    // Pula direto para perto de hoje e ajusta, em vez de iterar mês a mês desde o início.
    const [ai, mi] = this.dados.dataInicio.split("-").map(Number);
    const [ah, mh] = hoje.split("-").map(Number);
    let n = Math.max(0, Math.floor(((ah - ai) * 12 + (mh - mi)) / passo) - 1);
    let data = somarMeses(this.dados.dataInicio, n * passo, diaRef);
    while (diferencaEmDias(hoje, data) < 0) {
      n += 1;
      data = somarMeses(this.dados.dataInicio, n * passo, diaRef);
    }
    return data;
  }

  diasAteCobranca(hoje: DataISO): number {
    return diferencaEmDias(hoje, this.proximaCobranca(hoje));
  }

  /** Custo equivalente por mês (assinatura anual é dividida por 12). */
  custoMensal(): Centavos {
    return this.dados.periodicidade === "anual" ? Math.round(this.dados.valorCentavos / 12) : this.dados.valorCentavos;
  }

  custoAnual(): Centavos {
    return this.dados.periodicidade === "anual" ? this.dados.valorCentavos : this.dados.valorCentavos * 12;
  }

  /** Quanto pesa no mês HOJE: zero enquanto estiver no período grátis. Usado nos totais do painel. */
  custoMensalEm(hoje: DataISO): Centavos {
    return this.emPeriodoGratuito(hoje) ? 0 : this.custoMensal();
  }

  custoAnualEm(hoje: DataISO): Centavos {
    return this.emPeriodoGratuito(hoje) ? 0 : this.custoAnual();
  }

  /** Está dentro da janela de aviso configurada? (US05) */
  deveAlertar(hoje: DataISO): boolean {
    if (!this.estaAtiva) return false;
    const dias = this.diasAteCobranca(hoje);
    return dias >= 0 && dias <= this.dados.antecedenciaAlertaDias;
  }

  /** UC06: aplica alterações e revalida. */
  editar(alteracoes: Partial<Pick<DadosAssinatura, "nome" | "valorCentavos" | "periodicidade" | "dataInicio" | "categoriaId" | "antecedenciaAlertaDias" | "incluidos" | "periodoGratuito">>): void {
    if (!this.estaAtiva) throw new ErroDeValidacao("Só é possível editar assinaturas ativas.");
    const anterior = this.dados;
    // Campos não informados (undefined) mantêm o valor atual.
    const definidas = Object.fromEntries(Object.entries(alteracoes).filter(([, v]) => v !== undefined));
    this.dados = { ...this.dados, ...definidas, nome: (alteracoes.nome ?? this.dados.nome).trim() };
    if (alteracoes.incluidos !== undefined) this.dados.incluidos = normalizarIncluidos(alteracoes.incluidos);
    try {
      this.validar();
    } catch (e) {
      this.dados = anterior;
      throw e;
    }
  }

  /** UC07: deixa de acompanhar (não cancela no provedor). */
  encerrarAcompanhamento(hoje: DataISO): void {
    if (!this.estaAtiva) throw new ErroDeValidacao("Esta assinatura já não está sendo acompanhada.");
    this.dados = { ...this.dados, situacao: "encerrada", encerradaEm: hoje, extraDe: null };
  }

  /** US06: o usuário confirmou que cancelou no canal oficial; o valor passa a contar como economia. */
  marcarComoCancelada(hoje: DataISO): void {
    if (!this.estaAtiva) throw new ErroDeValidacao("Esta assinatura já não está ativa.");
    this.dados = { ...this.dados, situacao: "cancelada", encerradaEm: hoje };
  }

  /** Mensagem do alerta (US05): serviço, valor e a pergunta "manter ou cancelar?". */
  mensagemDeAlerta(hoje: DataISO, valorFormatado: string): string {
    const dias = this.diasAteCobranca(hoje);
    const quando = dias === 0 ? "hoje" : dias === 1 ? "amanhã" : `em ${dias} dias`;
    if (this.periodoGratuito && this.proximaCobranca(hoje) === this.dados.dataInicio) {
      return `O período grátis de ${this.nome} termina ${quando} e a primeira cobrança é de ${valorFormatado}. Deseja manter ou cancelar?`;
    }
    return `${this.nome} renova ${quando} (${valorFormatado}). Deseja manter ou cancelar?`;
  }
}
