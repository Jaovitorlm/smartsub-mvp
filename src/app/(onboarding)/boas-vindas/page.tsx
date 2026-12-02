import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { concluirOnboarding } from "@/app/acoes";
import { Logo } from "@/components/icones";
import { servicosDoUsuario } from "@/infrastructure/container";
import { PreviaAcessivel } from "./PreviaAcessivel";

export const metadata: Metadata = { title: "Boas-vindas" };

/** US01: na primeira inicialização, oferece o Modo Acessível (texto 25% maior e alto contraste). */
export default async function BoasVindas() {
  const s = await servicosDoUsuario();
  const perfil = await s.contaService.perfil(s.usuarioId);
  if (perfil.onboardingConcluido) redirect("/");
  return (
    <div className="shell">
      <main className="screen no-tabs auth">
        <Logo tamanho={48} />
        <h1 style={{ textAlign: "center", fontSize: "1.4em", margin: "4px 0 6px" }}>Boas-vindas, {perfil.nome.split(" ")[0] || "você"}!</h1>
        <p className="lead">Antes de começar, escolha como prefere ler o app. Dá para mudar depois em Perfil.</p>
        <form action={concluirOnboarding} className="stack">
          <PreviaAcessivel />
          <button className="btn primary block">Continuar</button>
        </form>
      </main>
    </div>
  );
}
