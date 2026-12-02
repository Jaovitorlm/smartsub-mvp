"use client";
import { useFormulario } from "@/components/useFormulario";
import Link from "next/link";

import { entrar } from "@/app/acoes";
import { Logo } from "@/components/icones";

/** UC02: acessar a conta. */
export function FormEntrar({ proximo, excluida }: { proximo: string; excluida: boolean }) {
  const [estado, acao, pendente] = useFormulario(entrar);
  return (
    <form onSubmit={acao} className="stack" noValidate>
      <Logo tamanho={52} />
      <p className="lead">Suas assinaturas num só lugar, com aviso antes de cada cobrança.</p>
      {excluida && <p className="ok-msg" role="status">Sua conta e seus dados foram excluídos.</p>}
      <input type="hidden" name="proximo" value={proximo} />
      <div className="field">
        <label htmlFor="email">E-mail</label>
        <input id="email" name="email" type="email" autoComplete="email" required />
      </div>
      <div className="field">
        <label htmlFor="senha">Senha</label>
        <input id="senha" name="senha" type="password" autoComplete="current-password" required />
      </div>
      {estado?.erro && <p className="err" role="alert">{estado.erro}</p>}
      <button className="btn primary block" disabled={pendente}>{pendente ? "Entrando…" : "Entrar"}</button>
      <p className="alt">Ainda não tem conta? <Link href="/criar-conta">Criar conta grátis</Link></p>
    </form>
  );
}
