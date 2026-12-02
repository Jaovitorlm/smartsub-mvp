"use client";
import { type FormEvent, startTransition, useActionState } from "react";
import type { Estado } from "@/app/acoes";

/**
 * Envia um formulário para uma Server Action sem o reset automático do React 19.
 * Se a validação falhar, o que o usuário digitou continua na tela.
 */
export function useFormulario(acao: (estado: Estado, dados: FormData) => Promise<Estado>) {
  const [estado, despachar, pendente] = useActionState(acao, null);
  const aoEnviar = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const submitter = (e.nativeEvent as SubmitEvent).submitter as HTMLElement | null;
    const dados = new FormData(e.currentTarget, submitter);
    startTransition(() => despachar(dados));
  };
  return [estado, aoEnviar, pendente] as const;
}
