export const ROTULOS_ANTECEDENCIA: [number, string][] = [
  [1, "1 dia antes (24 h)"],
  [2, "2 dias antes (48 h)"],
  [3, "3 dias antes (72 h)"],
  [7, "7 dias antes"],
];

export function OpcoesAntecedencia() {
  return (
    <>
      {ROTULOS_ANTECEDENCIA.map(([d, t]) => (
        <option key={d} value={d}>{t}</option>
      ))}
    </>
  );
}
