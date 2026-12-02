import { sendNotification, setVapidDetails } from "web-push";
import type { InscricaoPush, MensagemPush, Notificador } from "@/application/portas";

/** Envia notificações push padrão Web Push (VAPID). Funciona no Android e no iPhone com o app instalado na tela inicial. */
export class WebPushNotificador implements Notificador {
  constructor(publica: string, privada: string, assunto: string) {
    setVapidDetails(assunto, publica, privada);
  }

  async enviar(i: InscricaoPush, m: MensagemPush): Promise<"ok" | "expirada" | "erro"> {
    try {
      await sendNotification(
        { endpoint: i.endpoint, keys: { p256dh: i.p256dh, auth: i.auth } },
        JSON.stringify({ title: m.titulo, body: m.corpo, url: m.url, tag: m.tag }),
        { TTL: 60 * 60 * 24, urgency: "high" },
      );
      return "ok";
    } catch (e) {
      const status = (e as { statusCode?: number }).statusCode;
      return status === 404 || status === 410 ? "expirada" : "erro";
    }
  }
}
