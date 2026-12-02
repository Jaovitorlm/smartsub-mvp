import type { Metadata } from "next";
import { Privacidade, Topo } from "@/components/ui";
import { ListaOndeProcurar } from "./ListaOndeProcurar";

export const metadata: Metadata = { title: "Onde mais procurar" };

/** Lembrete de cartões e lojas onde assinaturas costumam ficar escondidas. */
export default function OndeProcurar() {
  return (
    <>
      <Topo titulo="Onde mais procurar" voltar="/adicionar" />
      <p className="muted" style={{ marginTop: 0, lineHeight: 1.45 }}>
        Uma fatura só raramente mostra tudo. Assinaturas ficam em outros cartões, são cobradas pela loja de apps ou vêm dentro de outro plano.
      </p>
      <ListaOndeProcurar />
      <Privacidade>Esta lista fica só no seu aparelho. Os links abrem as páginas oficiais; o SmartSub não acessa as suas contas.</Privacidade>
    </>
  );
}
