import Link from "next/link";
import type { AssinaturaVM, TileInfo } from "@/lib/apresentacao";
import { Icone } from "./icones";

export function Tile({ tile, tamanho = "" }: { tile: TileInfo; tamanho?: "" | "lg" | "sm" }) {
  return (
    <span className={`tile ${tamanho} ${tile.logo ? "com-logo" : ""}`} style={tile.logo ? undefined : { background: tile.fundo, color: tile.texto }} aria-hidden="true">
      {/* eslint-disable-next-line @next/next/no-img-element -- ícone pequeno e estático; dispensa o otimizador */}
      {tile.logo ? <img src={tile.logo} alt="" width={68} height={68} loading="lazy" decoding="async" /> : tile.sigla}
    </span>
  );
}

export function ItemAssinatura({ a }: { a: AssinaturaVM }) {
  return (
    <Link className="item" href={`/assinaturas/${a.id}`} data-testid="item-assinatura">
      <Tile tile={a.tile} />
      <span className="name">
        {a.nome}
        <small>{a.subtitulo}</small>
      </span>
      <span className="r">
        <b>{a.valor}</b>
        <span className={a.emAlerta ? "soon" : ""}>{a.quando}</span>
      </span>
    </Link>
  );
}

export function Topo({ titulo, voltar = "/" }: { titulo: string; voltar?: string }) {
  return (
    <div className="topbar">
      <Link className="iconbtn" href={voltar} aria-label="Voltar">
        <Icone nome="back" />
      </Link>
      <h1>{titulo}</h1>
    </div>
  );
}

export function Privacidade({ children, icone = "shield" }: { children: React.ReactNode; icone?: string }) {
  return (
    <p className="privacy">
      <Icone nome={icone} tamanho={18} />
      <span>{children}</span>
    </p>
  );
}

/** Gráfico de rosca de gastos por categoria. Cada fatia é um link que filtra a lista (US04). */
export function Rosca({ fatias, selecionada, aoSelecionar, tamanho = 100 }: { fatias: { id: string; nome: string; cor: string; valor: number; rotulo: string }[]; selecionada?: string; aoSelecionar?: (id: string) => void; tamanho?: number }) {
  const r = 36;
  const C = 2 * Math.PI * r;
  const total = fatias.reduce((s, f) => s + f.valor, 0);
  let acc = 0;
  return (
    <svg width={tamanho} height={tamanho} viewBox="0 0 96 96" role="img" aria-label="Gastos por categoria">
      {total === 0 ? (
        <circle cx="48" cy="48" r={r} fill="none" stroke="#E4EBE9" strokeWidth="16" />
      ) : (
        fatias.map((f) => {
          const len = (f.valor / total) * C;
          const gap = fatias.length > 1 ? 2.2 : 0;
          const fatia = (
            <circle className="rosca-fatia" cx="48" cy="48" r={r} fill="none" stroke={f.cor} style={{ strokeWidth: selecionada === f.id ? 19 : 16, opacity: selecionada && selecionada !== f.id ? 0.25 : 1 }}
              strokeDasharray={`${Math.max(len - gap, 0.1)} ${C}`} strokeDashoffset={-acc} transform="rotate(-90 48 48)">
              <title>{`${f.nome}: ${f.rotulo}`}</title>
            </circle>
          );
          const el = aoSelecionar ? (
            // Só toque/clique: o controle acessível (teclado e leitor de tela) é a legenda logo abaixo.
            // Sem tabIndex, a fatia não recebe foco e o navegador não desenha o contorno preto ao tocar.
            <g key={f.id} onClick={() => aoSelecionar(f.id)}>{fatia}</g>
          ) : (
            <Link key={f.id} href={selecionada === f.id ? "/" : `/?cat=${f.id}`} aria-label={f.nome}>{fatia}</Link>
          );
          acc += len;
          return el;
        })
      )}
    </svg>
  );
}
