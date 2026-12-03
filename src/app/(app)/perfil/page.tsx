import type { Metadata } from "next";
import Link from "next/link";
import { sair } from "@/app/acoes";
import { Icone, Logo } from "@/components/icones";
import { servicosDoUsuario } from "@/infrastructure/container";
import { env } from "@/lib/env";
import { AtivarAvisos, ExcluirConta, Preferencias } from "./Interativo";

export const metadata: Metadata = { title: "Perfil" };

/** UC09, UC12, UC13 + ativação do push neste aparelho. */
export default async function Perfil() {
  const s = await servicosDoUsuario();
  const p = await s.contaService.perfil(s.usuarioId);
  return (
    <>
      <Logo tamanho={34} />
      <div className="hello">
        <span className="avatar" aria-hidden="true">{(p.nome || "S")[0].toUpperCase()}</span>
        <div className="t"><h1>{p.nome || "Seu nome"}</h1><p>{p.email}</p></div>
      </div>

      <div className="section-h"><h2>Avisos no celular</h2></div>
      <AtivarAvisos chavePublica={env.vapidPublicKey} />

      <div className="section-h"><h2>Preferências</h2></div>
      <Preferencias nome={p.nome} antecedencia={p.antecedenciaAlertaDias} textoAmpliado={p.textoAmpliado} altoContraste={p.altoContraste} />

      <div className="section-h"><h2>Privacidade</h2></div>
      <div className="card">
        <ul className="plain">
          <li>O SmartSub nunca pede senha de banco ou cartão.</li>
          <li>A fatura é lida no seu aparelho e não é enviada nem guardada.</li>
          <li>Guardamos apenas serviço, valor, data da cobrança e categoria.</li>
          <li>Você pode apagar todos os seus dados a qualquer momento.</li>
        </ul>
        <p style={{ margin: "10px 0 0", fontSize: ".88em" }}><Link href="/privacidade">Termos de uso e política de privacidade</Link></p>
      </div>

      {p.ehAdmin && (
        <>
          <div className="section-h"><h2>Administração</h2></div>
          <div className="stack">
            <Link className="opt" href="/admin"><span className="ic"><Icone nome="shield" /></span><span><b>Informações de cancelamento</b><span>Manter links e passos dos serviços e ver links reportados.</span></span></Link>
            <Link className="opt" href="/admin/feedbacks"><span className="ic"><Icone nome="feedback" /></span><span><b>Feedbacks</b><span>Problemas e sugestões enviados pelo botão flutuante, com a foto da tela.</span></span></Link>
          </div>
        </>
      )}

      <div className="stack" style={{ marginTop: 18 }}>
        <form action={sair}><button className="btn soft block"><Icone nome="logout" tamanho={18} /> Sair</button></form>
        <ExcluirConta />
      </div>
    </>
  );
}
