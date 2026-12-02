import type { DataISO } from "./datas";

export type StatusNotificacao = "pendente" | "enviada" | "sem_dispositivo" | "falhou";

/** Aviso de renovação. Pertence a uma assinatura (e, por ela, a um usuário). */
export interface Notificacao {
  id: string;
  assinaturaId: string;
  mensagem: string;
  /** Data da cobrança a que o aviso se refere. Uma assinatura gera no máximo um aviso por cobrança. */
  dataCobranca: DataISO;
  enviadaEm: string | null;
  status: StatusNotificacao;
}
