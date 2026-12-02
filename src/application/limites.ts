/**
 * Limites de uso num lugar só. Hoje são iguais para todos.
 * Quando existirem planos (grátis / premium), é aqui que o limite passa a depender do plano do usuário,
 * sem mexer na leitura da fatura nem na tela.
 */
export const LIMITES = {
  /** Faturas lidas de uma vez (ex.: 6 meses do mesmo cartão, para pegar planos anuais e recorrências). */
  faturasPorLeitura: 6,
  /** Tamanho máximo do texto de cada fatura enviado ao servidor (o arquivo em si nunca sai do aparelho). */
  caracteresPorFatura: 200_000,
} as const;

export function limiteDeFaturasPorLeitura(): number {
  return LIMITES.faturasPorLeitura;
}
