/**
 * Datas "civis" (só dia, sem hora) no formato ISO AAAA-MM-DD.
 * Todo cálculo é feito em UTC para não sofrer com fuso horário nem horário de verão.
 */
export type DataISO = string;

const DIA_MS = 86_400_000;
const RE_ISO = /^(\d{4})-(\d{2})-(\d{2})$/;

export function ehDataValida(iso: string): boolean {
  const m = RE_ISO.exec(iso);
  if (!m) return false;
  const [, a, mm, d] = m.map(Number);
  const dt = new Date(Date.UTC(a, mm - 1, d));
  return dt.getUTCFullYear() === a && dt.getUTCMonth() === mm - 1 && dt.getUTCDate() === d;
}

function partes(iso: DataISO): [number, number, number] {
  if (!ehDataValida(iso)) throw new Error(`Data inválida: ${iso}`);
  const [a, m, d] = iso.split("-").map(Number);
  return [a, m, d];
}

export function paraISO(ano: number, mes: number, dia: number): DataISO {
  return `${String(ano).padStart(4, "0")}-${String(mes).padStart(2, "0")}-${String(dia).padStart(2, "0")}`;
}

export function diasNoMes(ano: number, mes: number): number {
  return new Date(Date.UTC(ano, mes, 0)).getUTCDate();
}

/** Soma meses mantendo o dia de referência, limitado ao fim do mês (31/jan + 1 mês = 28 ou 29/fev). */
export function somarMeses(iso: DataISO, meses: number, diaReferencia?: number): DataISO {
  const [a, m, d] = partes(iso);
  const dia = diaReferencia ?? d;
  const total = a * 12 + (m - 1) + meses;
  const ano = Math.floor(total / 12);
  const mes = (total % 12) + 1;
  return paraISO(ano, mes, Math.min(dia, diasNoMes(ano, mes)));
}

export function diferencaEmDias(de: DataISO, ate: DataISO): number {
  const [a1, m1, d1] = partes(de);
  const [a2, m2, d2] = partes(ate);
  return Math.round((Date.UTC(a2, m2 - 1, d2) - Date.UTC(a1, m1 - 1, d1)) / DIA_MS);
}

export function somarDias(iso: DataISO, dias: number): DataISO {
  const [a, m, d] = partes(iso);
  const dt = new Date(Date.UTC(a, m - 1, d) + dias * DIA_MS);
  return paraISO(dt.getUTCFullYear(), dt.getUTCMonth() + 1, dt.getUTCDate());
}

/** "Hoje" no fuso de Brasília, que é onde o produto opera. */
export function hojeEmBrasilia(agora: Date = new Date()): DataISO {
  const f = new Intl.DateTimeFormat("en-CA", { timeZone: "America/Sao_Paulo", year: "numeric", month: "2-digit", day: "2-digit" });
  return f.format(agora);
}

export function diaDoMes(iso: DataISO): number {
  return partes(iso)[2];
}

const MESES = ["jan", "fev", "mar", "abr", "mai", "jun", "jul", "ago", "set", "out", "nov", "dez"];
export function formatarCurta(iso: DataISO): string {
  const [, m, d] = partes(iso);
  return `${d} ${MESES[m - 1]}`;
}
export function formatarBR(iso: DataISO): string {
  const [a, m, d] = partes(iso);
  return `${String(d).padStart(2, "0")}/${String(m).padStart(2, "0")}/${a}`;
}
