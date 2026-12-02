/** Silhueta da tela enquanto os dados chegam do servidor (loading.tsx), para a troca de tela ser imediata. */
export function Esqueleto({ blocos = [64, 180, 76, 76, 76] }: { blocos?: number[] }) {
  return (
    <div className="stack" aria-busy="true" aria-label="Carregando">
      {blocos.map((h, i) => (
        <div key={i} className="esqueleto" style={{ height: h }} />
      ))}
    </div>
  );
}
