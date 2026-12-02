import type { DataISO } from "./datas";
import type { Centavos } from "./dinheiro";
import { ErroDeValidacao } from "./erros";

export interface Categoria {
  id: string;
  nome: string;
  cor: string;
}

/** Serviços que costumam vir dentro de um plano. Só sugestão no cadastro: o usuário confirma ou apaga. */
export const INCLUIDOS_SUGERIDOS: Record<string, string[]> = {
  melimais: ["Disney+"],
  prime: ["Prime Video"],
};

/** Serviços que são extras cobrados à parte de outro (ex.: canais do Prime Video só funcionam com o Prime). */
export const EXTRA_DE_SUGERIDO: Record<string, string> = {
  canaisglobo: "prime",
};

/** Texto do formulário ("Disney+, Prime Video") → lista. */
export function lerIncluidos(texto: string | null | undefined): string[] {
  return (texto ?? "").split(/[,;\n]/).map((s) => s.trim()).filter(Boolean);
}

/** Fornecedor da assinatura. Reúne as informações de cancelamento mantidas pelo administrador (UC14). */
export interface Servico {
  id: string;
  nome: string;
  categoriaId: string;
  precoReferenciaCentavos: Centavos | null;
  plano: string | null;
  urlCancelamento: string | null;
  passosCancelamento: string[];
  /** Textos que aparecem na fatura para este serviço (ex.: "NETFLIX.COM", "PAG*SMARTFIT"). Usados pelo leitor de fatura. */
  aliasesFatura: string[];
  sigla: string;
  corFundo: string;
  corTexto: string;
  /**
   * Ícone oficial do serviço, servido pelo próprio SmartSub (ex.: "/logos/netflix.png").
   * Uso referencial da marca, só para identificar o serviço. Sem logo, o app mostra a sigla colorida.
   */
  logo?: string | null;
  linkComProblema: boolean;
  atualizadoEm: DataISO | null;
}

export class ValidadorDeServico {
  /** UC14 passo 3: valida as informações de cancelamento antes de registrar. */
  static validar(s: Pick<Servico, "nome" | "categoriaId" | "urlCancelamento" | "passosCancelamento" | "logo">): void {
    // Só caminhos locais: carregar imagem de outro domínio entregaria o IP do usuário a terceiros (LGPD).
    if (s.logo && !/^\/logos\/[a-z0-9-]+\.(png|webp|svg)$/.test(s.logo)) {
      throw new ErroDeValidacao("O logo deve ser um arquivo da pasta /logos do próprio app (ex.: /logos/netflix.png).", "logo");
    }
    if (!s.nome?.trim()) throw new ErroDeValidacao("Informe o nome do serviço.", "nome");
    if (!s.categoriaId) throw new ErroDeValidacao("Escolha uma categoria.", "categoria");
    if (s.urlCancelamento) {
      let url: URL;
      try {
        url = new URL(s.urlCancelamento);
      } catch {
        throw new ErroDeValidacao("O link de cancelamento não é uma URL válida.", "url");
      }
      if (url.protocol !== "https:") throw new ErroDeValidacao("O link de cancelamento deve usar https.", "url");
    }
    if (!s.urlCancelamento && s.passosCancelamento.filter((p) => p.trim()).length === 0) {
      throw new ErroDeValidacao("Informe o link oficial ou pelo menos um passo de cancelamento.", "passos");
    }
  }
}

/** Passos genéricos usados quando o serviço não tem link próprio ou o link está com problema (US07). */
export const PASSOS_GENERICOS = [
  "Abra o site ou o app do serviço e entre na sua conta.",
  "Procure por Conta, Assinatura, Plano ou Pagamentos.",
  "Escolha Cancelar assinatura e guarde o comprovante.",
];
