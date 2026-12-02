import "server-only";
import { createServerClient } from "@supabase/ssr";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { cookies } from "next/headers";
import { env, envServidor } from "@/lib/env";

/** Cliente do usuário logado (respeita RLS). Um por requisição. */
export async function clienteDoServidor(): Promise<SupabaseClient> {
  const store = await cookies();
  return createServerClient(env.supabaseUrl, env.supabaseAnonKey, {
    cookies: {
      getAll: () => store.getAll(),
      setAll: (lista) => {
        try {
          lista.forEach(({ name, value, options }) => store.set(name, value, options));
        } catch {
          // Em Server Components não dá para gravar cookies; o proxy renova a sessão.
        }
      },
    },
  });
}

/**
 * Cliente com privilégio de sistema (ignora RLS). Usado só pela rotina de alertas,
 * pela verificação de links e pela exclusão de conta. Nunca é enviado ao navegador.
 */
export function clienteAdmin(): SupabaseClient {
  return createClient(env.supabaseUrl, envServidor().serviceRoleKey, { auth: { persistSession: false, autoRefreshToken: false } });
}
