"use client";
import { useFormulario } from "@/components/useFormulario";

import { salvarServicoAdmin } from "@/app/acoes";
import type { Categoria } from "@/domain/catalogo";

type Inicial = { logo: string; id: string; nome: string; categoriaId: string; preco: string; plano: string; url: string; passos: string; aliases: string; sigla: string; corFundo: string; corTexto: string };

export function FormServico({ categorias, inicial }: { categorias: Categoria[]; inicial: Inicial | null }) {
  const [estado, acao, pendente] = useFormulario(salvarServicoAdmin);
  const v = inicial ?? { logo: "", id: "", nome: "", categoriaId: "outros", preco: "", plano: "", url: "", passos: "", aliases: "", sigla: "", corFundo: "#E3F0ED", corTexto: "#1F5F56" };
  return (
    <form onSubmit={acao} className="fields" noValidate>
      <input type="hidden" name="id" value={v.id} />
      <div className="field full"><label htmlFor="a-nome">Nome</label><input id="a-nome" name="nome" defaultValue={v.nome} required /></div>
      <div className="field"><label htmlFor="a-cat">Categoria</label>
        <select id="a-cat" name="categoriaId" defaultValue={v.categoriaId}>{categorias.map((c) => <option key={c.id} value={c.id}>{c.nome}</option>)}</select></div>
      <div className="field"><label htmlFor="a-preco">Preço de referência</label><input id="a-preco" name="preco" inputMode="decimal" defaultValue={v.preco} placeholder="0,00" /></div>
      <div className="field"><label htmlFor="a-plano">Plano</label><input id="a-plano" name="plano" defaultValue={v.plano} /></div>
      <div className="field"><label htmlFor="a-sigla">Sigla do ícone</label><input id="a-sigla" name="sigla" defaultValue={v.sigla} maxLength={3} /></div>
      <div className="field"><label htmlFor="a-cf">Cor de fundo</label><input id="a-cf" name="corFundo" type="color" defaultValue={v.corFundo} /></div>
      <div className="field"><label htmlFor="a-ct">Cor do texto</label><input id="a-ct" name="corTexto" type="color" defaultValue={v.corTexto} /></div>
      <div className="field full"><label htmlFor="a-logo">Logo oficial (arquivo em /logos; vazio = usar a sigla)</label><input id="a-logo" name="logo" defaultValue={v.logo} placeholder="/logos/servico.png" /></div>
      <div className="field full"><label htmlFor="a-url">Link oficial de cancelamento (https)</label><input id="a-url" name="url" type="url" defaultValue={v.url} placeholder="https://" /></div>
      <div className="field full"><label htmlFor="a-passos">Passos de cancelamento (um por linha)</label><textarea id="a-passos" name="passos" defaultValue={v.passos} rows={4} /></div>
      <div className="field full"><label htmlFor="a-alias">Como aparece na fatura (um por linha; ~ no início = ambíguo)</label><textarea id="a-alias" name="aliases" defaultValue={v.aliases} rows={3} /></div>
      <div className="full stack">
        {estado?.erro && <p className="err" role="alert">{estado.erro}</p>}
        {estado?.ok && <p className="ok-msg" role="status">{estado.ok}</p>}
        <button className="btn primary block" disabled={pendente}>Salvar serviço</button>
      </div>
    </form>
  );
}
