import type { Metadata } from "next";
import { hojeEmBrasilia } from "@/domain/datas";
import { centavosParaCampo } from "@/domain/dinheiro";
import { Topo } from "@/components/ui";
import { servicosDoUsuario } from "@/infrastructure/container";
import { tileDe } from "@/lib/apresentacao";
import { CadastroManual } from "./CadastroManual";

export const metadata: Metadata = { title: "Cadastrar manualmente" };

/** UC03 / US02: cadastro guiado a partir do catálogo, ou assinatura personalizada. */
export default async function PaginaManual() {
  const s = await servicosDoUsuario();
  const [perfil, categorias, servicos, painel] = await Promise.all([s.contaService.perfil(s.usuarioId), s.catalogo.listarCategorias(), s.catalogo.listarServicos(), s.painelService.montar(s.usuarioId)]);
  return (
    <>
      <Topo titulo="Cadastrar manualmente" voltar="/adicionar" />
      <CadastroManual
        hoje={hojeEmBrasilia()}
        antecedenciaPadrao={perfil.antecedenciaAlertaDias}
        categorias={categorias}
        principais={painel.ativas.filter((a) => !a.extraDe).map((a) => ({ id: a.id, nome: a.nome, servicoId: a.servicoId }))}
        servicos={servicos.map((x) => ({ id: x.id, nome: x.nome, categoriaId: x.categoriaId, preco: x.precoReferenciaCentavos ? centavosParaCampo(x.precoReferenciaCentavos) : "", plano: x.plano, tile: tileDe(x.nome, x) }))}
      />
    </>
  );
}
