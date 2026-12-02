import type { Metadata } from "next";
import { FormEntrar } from "./FormEntrar";

export const metadata: Metadata = { title: "Entrar" };

export default async function PaginaEntrar({ searchParams }: { searchParams: Promise<{ proximo?: string; excluida?: string }> }) {
  const sp = await searchParams;
  return <FormEntrar proximo={sp.proximo ?? ""} excluida={sp.excluida === "1"} />;
}
