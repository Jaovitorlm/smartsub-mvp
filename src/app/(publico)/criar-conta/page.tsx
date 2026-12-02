"use client";
import { useFormulario } from "@/components/useFormulario";
import Link from "next/link";

import { criarConta } from "@/app/acoes";
import { Logo } from "@/components/icones";
import { Privacidade } from "@/components/ui";

/** UC01 / US01: criar conta só com nome, e-mail e senha, com consentimento explícito (LGPD). */
export default function PaginaCriarConta() {
  const [estado, acao, pendente] = useFormulario(criarConta);
  const erroEm = (c: string) => estado?.campo === c;
  return (
    <form onSubmit={acao} className="stack" noValidate>
      <Logo tamanho={48} />
      <p className="lead">Crie sua conta. Não pedimos CPF, cartão nem senha de banco.</p>
      <div className="field">
        <label htmlFor="nome">Seu nome</label>
        <input id="nome" name="nome" autoComplete="given-name" required aria-invalid={erroEm("nome")} />
      </div>
      <div className="field">
        <label htmlFor="email">E-mail</label>
        <input id="email" name="email" type="email" autoComplete="email" required aria-invalid={erroEm("email")} />
      </div>
      <div className="field">
        <label htmlFor="senha">Senha</label>
        <input id="senha" name="senha" type="password" autoComplete="new-password" minLength={8} required aria-invalid={erroEm("senha")} aria-describedby="senha-dica" />
        <small id="senha-dica" className="muted">Mínimo de 8 caracteres, com letras e números.</small>
      </div>
      <label className="check-row">
        <input type="checkbox" name="consentimento" required />
        <span>Li e aceito os <Link href="/privacidade" target="_blank">termos de uso e a política de privacidade</Link> e autorizo o uso dos meus dados para o funcionamento do SmartSub.</span>
      </label>
      {estado?.erro && <p className="err" role="alert">{estado.erro}</p>}
      {estado?.ok && <p className="ok-msg" role="status">{estado.ok}</p>}
      <button className="btn primary block" disabled={pendente}>{pendente ? "Criando…" : "Criar conta"}</button>
      <Privacidade>Guardamos só o necessário: nome, e-mail e as assinaturas que você cadastrar. Você pode apagar tudo quando quiser.</Privacidade>
      <p className="alt">Já tem conta? <Link href="/entrar">Entrar</Link></p>
    </form>
  );
}
