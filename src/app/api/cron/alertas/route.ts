import { NextResponse } from "next/server";
import { servicosDoSistema } from "@/infrastructure/container";
import { envServidor } from "@/lib/env";

/**
 * Rotina diária (Vercel Cron, vercel.json): envia os avisos de renovação (US05)
 * e verifica os links oficiais de cancelamento (US07).
 * Protegida pelo CRON_SECRET, que a Vercel envia no cabeçalho Authorization.
 */
export const maxDuration = 60;

export async function GET(request: Request) {
  if (request.headers.get("authorization") !== `Bearer ${envServidor().cronSecret}`) {
    return NextResponse.json({ erro: "não autorizado" }, { status: 401 });
  }
  const { alertaService, cancelamentoService } = servicosDoSistema();
  const alertas = await alertaService.verificarRenovacoes();
  const links = await cancelamentoService.verificarLinks(async (url) => {
    const r = await fetch(url, { method: "GET", redirect: "follow", signal: AbortSignal.timeout(8000), headers: { "user-agent": "Mozilla/5.0 (compatible; SmartSubLinkCheck/1.0)" } });
    return r.status;
  });
  return NextResponse.json({ alertas, links });
}
