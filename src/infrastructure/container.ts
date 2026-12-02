import "server-only";
import { redirect } from "next/navigation";
import { cache } from "react";
import { AlertaService } from "@/application/AlertaService";
import { AssinaturaService } from "@/application/AssinaturaService";
import { CancelamentoService } from "@/application/CancelamentoService";
import { ContaService } from "@/application/ContaService";
import { FeedbackService } from "@/application/FeedbackService";
import { PainelService } from "@/application/PainelService";
import type { GeradorDeId, Relogio } from "@/application/portas";
import { hojeEmBrasilia } from "@/domain/datas";
import { env, envServidor } from "@/lib/env";
import { WebPushNotificador } from "./push/WebPushNotificador";
import { clienteAdmin, clienteDoServidor } from "./supabase/clientes";
import {
  SupabaseAssinaturas, SupabaseCatalogo, SupabaseFeedbacks, SupabaseInscricoesPush, SupabaseNotificacoes, SupabaseReportes, SupabaseUsuarios,
} from "./supabase/repositorios";

/**
 * Raiz de composição: o único lugar que sabe quais implementações concretas cada serviço usa.
 * As telas pedem os serviços aqui; os testes montam os mesmos serviços com repositórios em memória.
 */
const relogio: Relogio = { hoje: () => hojeEmBrasilia(), agoraISO: () => new Date().toISOString() };
const ids: GeradorDeId = { novo: () => crypto.randomUUID() };

/** Serviços do usuário logado (por requisição). Redireciona para o login se não houver sessão. */
export const servicosDoUsuario = cache(async () => {
  const db = await clienteDoServidor();
  const { data } = await db.auth.getUser();
  if (!data.user) redirect("/entrar");
  const usuarioId = data.user.id;
  const assinaturas = new SupabaseAssinaturas(db);
  const catalogo = new SupabaseCatalogo(db);
  const usuarios = new SupabaseUsuarios(db, data.user.email ?? "", clienteAdmin);
  return {
    usuarioId,
    db,
    catalogo,
    notificacoes: new SupabaseNotificacoes(db),
    inscricoes: new SupabaseInscricoesPush(db),
    assinaturaService: new AssinaturaService(assinaturas, catalogo, ids, relogio),
    painelService: new PainelService(assinaturas, relogio),
    contaService: new ContaService(usuarios, assinaturas),
    cancelamentoService: new CancelamentoService(catalogo, assinaturas, new SupabaseReportes(db), usuarios, relogio),
    feedbackService: new FeedbackService(new SupabaseFeedbacks(db), usuarios),
  };
});

/** Serviços de sistema (rotina diária). Usam a chave de serviço e ignoram RLS. */
export function servicosDoSistema() {
  const db = clienteAdmin();
  const s = envServidor();
  const assinaturas = new SupabaseAssinaturas(db);
  const catalogo = new SupabaseCatalogo(db);
  return {
    alertaService: new AlertaService(
      assinaturas, new SupabaseNotificacoes(db), new SupabaseInscricoesPush(db),
      new WebPushNotificador(env.vapidPublicKey, s.vapidPrivateKey, s.vapidSubject), ids, relogio,
    ),
    cancelamentoService: new CancelamentoService(catalogo, assinaturas, new SupabaseReportes(db), new SupabaseUsuarios(db, ""), relogio),
  };
}
