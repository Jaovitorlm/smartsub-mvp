import { redirect } from "next/navigation";
import { Suspense } from "react";
import { ArrastarEntreAbas } from "@/components/ArrastarEntreAbas";
import { BotaoFeedback } from "@/components/BotaoFeedback";
import { BarraDeAbas } from "@/components/BarraDeAbas";
import { servicosDoUsuario } from "@/infrastructure/container";

export default async function LayoutApp({ children }: { children: React.ReactNode }) {
  const s = await servicosDoUsuario();
  const perfil = await s.contaService.perfil(s.usuarioId);
  // US01: na primeira vez, oferece o Modo Acessível antes de tudo.
  if (!perfil.onboardingConcluido) redirect("/boas-vindas");
  const classes = [perfil.textoAmpliado && "ampliado", perfil.altoContraste && "contraste"].filter(Boolean).join(" ");
  return (
    <div className={`shell ${classes}`}>
      <main className="screen">{children}</main>
      <BarraDeAbas />
      <ArrastarEntreAbas />
      {/* Fase de testes: botão de bug/sugestão em todas as telas logadas. */}
      <Suspense fallback={null}>
        <BotaoFeedback />
      </Suspense>
    </div>
  );
}
