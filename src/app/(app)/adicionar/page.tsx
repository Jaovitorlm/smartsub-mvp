import type { Metadata } from "next";
import Link from "next/link";
import { Icone } from "@/components/icones";
import { Privacidade, Topo } from "@/components/ui";

export const metadata: Metadata = { title: "Adicionar assinatura" };

export default function Adicionar() {
  return (
    <>
      <Topo titulo="Adicionar assinatura" />
      <div className="stack">
        <Link className="opt" href="/adicionar/fatura">
          <span className="ic"><Icone nome="camera" tamanho={26} /></span>
          <span>
            <b>Ler fatura do cartão <span className="badge ok">Rápido</span></b>
            <span>Envie uma foto ou o PDF da fatura. O app encontra as cobranças recorrentes e você confere antes de salvar.</span>
          </span>
        </Link>
        <Link className="opt" href="/adicionar/manual">
          <span className="ic"><Icone nome="pencil" tamanho={24} /></span>
          <span>
            <b>Cadastrar manualmente</b>
            <span>Escolha o serviço no catálogo, informe o valor e o dia da cobrança.</span>
          </span>
        </Link>
      </div>
      <Privacidade>Sem senha de banco e sem acesso ao seu e-mail. A fatura é lida no seu aparelho e não é guardada.</Privacidade>
    </>
  );
}
