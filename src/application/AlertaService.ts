import { formatarBRL } from "@/domain/dinheiro";
import type { Notificacao, StatusNotificacao } from "@/domain/Notificacao";
import type { GeradorDeId, Notificador, Relogio, RepositorioDeAssinaturas, RepositorioDeInscricoesPush, RepositorioDeNotificacoes } from "./portas";

export interface RelatorioDeAlertas {
  verificadas: number;
  geradas: number;
  enviadas: number;
  semDispositivo: number;
  falhas: number;
}

/**
 * US05 / UC10: rotina periódica que encontra as cobranças dentro da antecedência configurada
 * e avisa o usuário. É idempotente: cada cobrança gera no máximo um aviso, então rodar duas vezes no dia não duplica.
 */
export class AlertaService {
  constructor(
    private readonly assinaturas: RepositorioDeAssinaturas,
    private readonly notificacoes: RepositorioDeNotificacoes,
    private readonly inscricoes: RepositorioDeInscricoesPush,
    private readonly notificador: Notificador,
    private readonly ids: GeradorDeId,
    private readonly relogio: Relogio,
  ) {}

  async verificarRenovacoes(): Promise<RelatorioDeAlertas> {
    const hoje = this.relogio.hoje();
    const ativas = await this.assinaturas.listarAtivasDeTodos();
    const rel: RelatorioDeAlertas = { verificadas: ativas.length, geradas: 0, enviadas: 0, semDispositivo: 0, falhas: 0 };

    for (const a of ativas) {
      if (!a.deveAlertar(hoje)) continue;
      const dataCobranca = a.proximaCobranca(hoje);
      if (await this.notificacoes.existeParaCobranca(a.id, dataCobranca)) continue;

      const mensagem = a.mensagemDeAlerta(hoje, formatarBRL(a.valorCentavos));
      const dispositivos = await this.inscricoes.listarDoUsuario(a.usuarioId);
      let status: StatusNotificacao = "sem_dispositivo";
      let algumOk = false;
      for (const d of dispositivos) {
        const r = await this.notificador.enviar(d, { titulo: "Renovação chegando", corpo: mensagem, url: `/assinaturas/${a.id}`, tag: `renovacao-${a.id}` });
        if (r === "ok") algumOk = true;
        if (r === "expirada") await this.inscricoes.remover(d.endpoint);
      }
      if (dispositivos.length) status = algumOk ? "enviada" : "falhou";

      const n: Notificacao = { id: this.ids.novo(), assinaturaId: a.id, mensagem, dataCobranca, enviadaEm: algumOk ? this.relogio.agoraISO() : null, status };
      await this.notificacoes.registrar(n);
      rel.geradas++;
      if (status === "enviada") rel.enviadas++;
      else if (status === "sem_dispositivo") rel.semDispositivo++;
      else rel.falhas++;
    }
    return rel;
  }
}
