/** Variáveis de ambiente. As públicas (NEXT_PUBLIC_*) vão para o navegador; as demais ficam só no servidor. */
export const env = {
  supabaseUrl: process.env.NEXT_PUBLIC_SUPABASE_URL ?? "",
  supabaseAnonKey: process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ?? "",
  vapidPublicKey: process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY ?? "",
};

export function envServidor() {
  const faltando = (n: string) => {
    throw new Error(`Variável de ambiente ${n} não configurada.`);
  };
  return {
    serviceRoleKey: process.env.SUPABASE_SERVICE_ROLE_KEY || faltando("SUPABASE_SERVICE_ROLE_KEY"),
    get vapidPrivateKey() { return process.env.VAPID_PRIVATE_KEY || faltando("VAPID_PRIVATE_KEY"); },
    get vapidSubject() { return process.env.VAPID_SUBJECT || "mailto:contato@smartsub.app"; },
    get cronSecret() { return process.env.CRON_SECRET || faltando("CRON_SECRET"); },
  };
}
