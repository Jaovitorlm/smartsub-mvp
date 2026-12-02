const P: Record<string, React.ReactNode> = {
  home: <path d="M3 10.5 12 3l9 7.5V20a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z" />,
  cal: <><rect x="3" y="5" width="18" height="16" rx="2.5" /><path d="M3 10h18M8 3v4M16 3v4" /></>,
  plus: <path d="M12 5v14M5 12h14" />,
  chart: <><rect x="3.5" y="3.5" width="17" height="17" rx="3" /><path d="M8 16v-3M12 16V8M16 16v-6" /></>,
  user: <><circle cx="12" cy="8" r="4" /><path d="M4 21c1.5-4 4.5-6 8-6s6.5 2 8 6" /></>,
  bell: <><path d="M6 16v-5a6 6 0 0 1 12 0v5l2 2H4z" /><path d="M10 20.5a2 2 0 0 0 4 0" /></>,
  camera: <><path d="M4 8h3l2-3h6l2 3h3v12H4z" /><circle cx="12" cy="13.5" r="3.5" /></>,
  pencil: <path d="M4 20h4L19 9l-4-4L4 16z" />,
  x: <path d="M6 6l12 12M18 6 6 18" />,
  ext: <path d="M14 4h6v6M20 4l-9 9M18 14v5a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V7a1 1 0 0 1 1-1h5" />,
  check: <path d="M5 12.5l4.5 4.5L19 7" />,
  shield: <><path d="M12 3l8 3v6c0 4.5-3.4 8-8 9-4.6-1-8-4.5-8-9V6z" /><path d="M8.5 12l2.5 2.5 4.5-5" /></>,
  search: <><circle cx="11" cy="11" r="6" /><path d="M20 20l-4.5-4.5" /></>,
  back: <path d="M15 6l-6 6 6 6" />,
  next: <path d="M9 6l6 6-6 6" />,
  scan: <path d="M4 8V5a1 1 0 0 1 1-1h3M16 4h3a1 1 0 0 1 1 1v3M20 16v3a1 1 0 0 1-1 1h-3M8 20H5a1 1 0 0 1-1-1v-3M7 12h10" />,
  file: <><path d="M6 3h8l4 4v14H6z" /><path d="M14 3v4h4M9 13h6M9 17h6" /></>,
  flag: <path d="M5 21V4M5 4h11l-2 4 2 4H5" />,
  logout: <path d="M15 4h4a1 1 0 0 1 1 1v14a1 1 0 0 1-1 1h-4M10 16l-4-4 4-4M6 12h10" />,
  trash: <path d="M4 7h16M10 11v6M14 11v6M6 7l1 13h10l1-13M9 7V4h6v3" />,
  feedback: <><path d="M21 15a2 2 0 0 1-2 2H7.5L4 20.5V5a2 2 0 0 1 2-2h13a2 2 0 0 1 2 2z" /><path d="M12.5 7v4M12.5 14h.01" /></>,
  undo: <path d="M9 14 4 9l5-5M4 9h10a6 6 0 0 1 0 12h-3" />,
};

export function Icone({ nome, tamanho = 22, traco = 2 }: { nome: keyof typeof P | string; tamanho?: number; traco?: number }) {
  return (
    <svg width={tamanho} height={tamanho} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={traco} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      {P[nome]}
    </svg>
  );
}

export function MarcaSmartSub({ tamanho = 40 }: { tamanho?: number }) {
  return (
    <svg width={tamanho} height={tamanho} viewBox="0 0 48 48" aria-hidden="true">
      <path d="M11 15a17 17 0 0 0 0 20" fill="none" stroke="#A9CBC3" strokeWidth="2.6" strokeLinecap="round" />
      <path d="M37.5 22a17 17 0 0 1-1.5 13" fill="none" stroke="#A9CBC3" strokeWidth="2.6" strokeLinecap="round" />
      <path d="M24 8.5a3 3 0 0 1 3 3v1c5 1.4 8 5.7 8 11.5v6.5l3.3 4.3a1 1 0 0 1-.8 1.6H10.5a1 1 0 0 1-.8-1.6L13 30.5V24c0-5.8 3-10.1 8-11.5v-1a3 3 0 0 1 3-3z" fill="#2B7F72" />
      <path d="M19.6 38h8.8a4.4 4.4 0 0 1-8.8 0z" fill="#F2A068" />
      <path d="M30.5 6.5a10 10 0 0 1 8 8" fill="none" stroke="#F2A068" strokeWidth="2.6" strokeLinecap="round" />
      <path d="M30 11a5.5 5.5 0 0 1 4 4" fill="none" stroke="#F2A068" strokeWidth="2.6" strokeLinecap="round" />
    </svg>
  );
}

export function Logo({ tamanho = 40 }: { tamanho?: number }) {
  return (
    <span className="logo">
      <MarcaSmartSub tamanho={tamanho} />
      <span className="wordmark"><b>Smart</b><span>Sub</span></span>
    </span>
  );
}
