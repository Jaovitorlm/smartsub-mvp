"use client";
import Link from "next/link";
import { useEffect, useState } from "react";
import { Icone } from "@/components/icones";

/** Páginas oficiais onde o usuário vê as próprias assinaturas. Só leitura: o app não acessa nenhuma delas. */
export const LUGARES = [
  { id: "google", nome: "Google Play", dica: "Apps assinados no Android (ex.: Claude, Google One) são cobrados como “GOOGLE *…”.", url: "https://play.google.com/store/account/subscriptions" },
  { id: "apple", nome: "Apple (iPhone, iPad)", dica: "Ajustes › seu nome › Assinaturas. Na fatura aparece como “APPLE.COM/BILL”.", url: "https://apps.apple.com/account/subscriptions" },
  { id: "amazon", nome: "Amazon", dica: "Prime (muitas vezes anual) e canais do Prime Video, como Canais Globo, são cobrados à parte.", url: "https://www.amazon.com.br/yourmembershipsandsubscriptions" },
  { id: "meli", nome: "Mercado Livre", dica: "Meli+ e serviços incluídos, como o Disney+.", url: "https://www.mercadolivre.com.br/assinaturas" },
  { id: "paypal", nome: "PayPal", dica: "Pagamentos automáticos autorizados para sites e apps.", url: "https://www.paypal.com/myaccount/autopay/" },
  { id: "email", nome: "Seu e-mail", dica: "Procure por “assinatura”, “renovação”, “recibo” ou “trial”. Testes grátis viram cobrança sem avisar.", url: null },
  { id: "familia", nome: "Planos de família", dica: "Se outra pessoa paga (ex.: Spotify Família), você pode cadastrar só para acompanhar a renovação.", url: null },
] as const;

const CHAVE = "smartsub:onde-procurar";
type Estado = { conferidos: string[]; cartoes: { nome: string; lido: boolean }[] };
const VAZIO: Estado = { conferidos: [], cartoes: [] };

export function ListaOndeProcurar() {
  const [estado, setEstado] = useState<Estado>(VAZIO);
  const [novo, setNovo] = useState("");

  useEffect(() => {
    try {
      const salvo = JSON.parse(localStorage.getItem(CHAVE) ?? "null");
      if (salvo) setEstado({ ...VAZIO, ...salvo }); // eslint-disable-line react-hooks/set-state-in-effect
    } catch {}
  }, []);

  function mudar(e: Estado) {
    setEstado(e);
    localStorage.setItem(CHAVE, JSON.stringify(e));
  }
  const alternar = (id: string) =>
    mudar({ ...estado, conferidos: estado.conferidos.includes(id) ? estado.conferidos.filter((x) => x !== id) : [...estado.conferidos, id] });

  const lidos = estado.cartoes.filter((c) => c.lido).length;

  return (
    <div className="stack">
      <section className="card stack" data-testid="meus-cartoes" aria-labelledby="t-cartoes">
        <h2 id="t-cartoes" style={{ margin: 0 }}>Seus cartões</h2>
        <p className="muted" style={{ margin: 0, fontSize: ".9em", lineHeight: 1.45 }}>
          Anote os cartões que você usa (só um apelido, como “Inter roxo” ou “C6”) e marque quando já tiver lido a fatura de cada um.
        </p>
        {estado.cartoes.length > 0 && (
          <ul className="checklist">
            {estado.cartoes.map((c, i) => (
              <li key={c.nome}>
                <label>
                  <input type="checkbox" checked={c.lido} onChange={() => mudar({ ...estado, cartoes: estado.cartoes.map((x, j) => (j === i ? { ...x, lido: !x.lido } : x)) })} />
                  <span>{c.nome}</span>
                </label>
                <button type="button" className="icon-btn" aria-label={`Remover ${c.nome}`} onClick={() => mudar({ ...estado, cartoes: estado.cartoes.filter((_, j) => j !== i) })}>
                  <Icone nome="x" tamanho={16} />
                </button>
              </li>
            ))}
          </ul>
        )}
        <form
          style={{ display: "flex", gap: 8 }}
          onSubmit={(e) => {
            e.preventDefault();
            const nome = novo.trim().slice(0, 30);
            if (!nome || estado.cartoes.some((c) => c.nome.toLowerCase() === nome.toLowerCase())) return;
            mudar({ ...estado, cartoes: [...estado.cartoes, { nome, lido: false }] });
            setNovo("");
          }}
        >
          <label htmlFor="novo-cartao" className="sr-only">Apelido do cartão</label>
          <input id="novo-cartao" placeholder="Apelido do cartão" value={novo} onChange={(e) => setNovo(e.target.value)} maxLength={30} autoComplete="off" style={{ flex: 1 }} />
          <button className="btn soft">Adicionar</button>
        </form>
        <p className="muted" style={{ margin: 0, fontSize: ".85em" }}>Não digite o número do cartão.</p>
        {estado.cartoes.length > 0 && lidos < estado.cartoes.length && (
          <Link className="btn primary block" href="/adicionar/fatura">{estado.cartoes.length - lidos === 1 ? "Ler a fatura que falta" : `Ler as ${estado.cartoes.length - lidos} faturas que faltam`}</Link>
        )}
      </section>

      <h2 style={{ margin: "8px 0 0" }}>Lojas e contas</h2>
      <ul className="checklist lugares" data-testid="lugares">
        {LUGARES.map((l) => (
          <li key={l.id}>
            <label>
              <input type="checkbox" checked={estado.conferidos.includes(l.id)} onChange={() => alternar(l.id)} />
              <span><b>{l.nome}</b><small>{l.dica}</small></span>
            </label>
            {l.url && (
              <a className="btn soft sm" href={l.url} target="_blank" rel="noopener noreferrer" aria-label={`Abrir ${l.nome} (página oficial)`}>
                Abrir <Icone nome="ext" tamanho={14} />
              </a>
            )}
          </li>
        ))}
      </ul>
      <p className="muted" style={{ fontSize: ".88em", textAlign: "center" }}>Achou alguma? <Link href="/adicionar/manual">Cadastre manualmente</Link>.</p>
    </div>
  );
}
