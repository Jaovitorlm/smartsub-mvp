import type { Metadata } from "next";
import { limiteDeFaturasPorLeitura } from "@/application/limites";
import { Topo } from "@/components/ui";
import { servicosDoUsuario } from "@/infrastructure/container";
import { tileDe } from "@/lib/apresentacao";
import { LeituraDeFatura } from "./LeituraDeFatura";

export const metadata: Metadata = { title: "Ler fatura" };

/** UC04 / UC05 / US03 */
export default async function PaginaFatura() {
  const s = await servicosDoUsuario();
  const [categorias, servicos] = await Promise.all([s.catalogo.listarCategorias(), s.catalogo.listarServicos()]);
  return (
    <>
      <Topo titulo="Ler fatura" voltar="/adicionar" />
      <LeituraDeFatura limite={limiteDeFaturasPorLeitura()} categorias={categorias} tiles={Object.fromEntries(servicos.map((x) => [x.id, tileDe(x.nome, x)]))} />
    </>
  );
}
