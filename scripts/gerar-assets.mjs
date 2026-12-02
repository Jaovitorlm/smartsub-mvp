// Gera os ícones do PWA e as faturas de exemplo (PDF com texto e PNG para o OCR). Uso: node scripts/gerar-assets.mjs
import { mkdirSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import sharp from "sharp";

const raiz = join(dirname(fileURLToPath(import.meta.url)), "..");
const pub = (p) => join(raiz, "public", p);
mkdirSync(pub("icones"), { recursive: true });
mkdirSync(pub("exemplos"), { recursive: true });
mkdirSync(join(raiz, "tests", "fixtures"), { recursive: true });

const sino = `
  <path d="M11 15a17 17 0 0 0 0 20" fill="none" stroke="#A9CBC3" stroke-width="2.6" stroke-linecap="round"/>
  <path d="M37.5 22a17 17 0 0 1-1.5 13" fill="none" stroke="#A9CBC3" stroke-width="2.6" stroke-linecap="round"/>
  <path d="M24 8.5a3 3 0 0 1 3 3v1c5 1.4 8 5.7 8 11.5v6.5l3.3 4.3a1 1 0 0 1-.8 1.6H10.5a1 1 0 0 1-.8-1.6L13 30.5V24c0-5.8 3-10.1 8-11.5v-1a3 3 0 0 1 3-3z" fill="#2B7F72"/>
  <path d="M19.6 38h8.8a4.4 4.4 0 0 1-8.8 0z" fill="#F2A068"/>
  <path d="M30.5 6.5a10 10 0 0 1 8 8" fill="none" stroke="#F2A068" stroke-width="2.6" stroke-linecap="round"/>
  <path d="M30 11a5.5 5.5 0 0 1 4 4" fill="none" stroke="#F2A068" stroke-width="2.6" stroke-linecap="round"/>`;
const icone = (pad) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 48 48"><rect width="48" height="48" fill="#FFFFFF"/><g transform="translate(${pad} ${pad}) scale(${(48 - 2 * pad) / 48})">${sino}</g></svg>`;
const badge = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 48 48"><path d="M24 8.5a3 3 0 0 1 3 3v1c5 1.4 8 5.7 8 11.5v6.5l3.3 4.3a1 1 0 0 1-.8 1.6H10.5a1 1 0 0 1-.8-1.6L13 30.5V24c0-5.8 3-10.1 8-11.5v-1a3 3 0 0 1 3-3z" fill="#000"/><path d="M19.6 38h8.8a4.4 4.4 0 0 1-8.8 0z" fill="#000"/></svg>`;

await sharp(Buffer.from(icone(3))).resize(192, 192).png().toFile(pub("icones/icone-192.png"));
await sharp(Buffer.from(icone(3))).resize(512, 512).png().toFile(pub("icones/icone-512.png"));
await sharp(Buffer.from(icone(9))).resize(512, 512).png().toFile(pub("icones/icone-maskable-512.png"));
await sharp(Buffer.from(icone(4))).resize(180, 180).png().toFile(pub("icones/apple-touch-icon.png"));
await sharp(Buffer.from(badge)).resize(96, 96).png().toFile(pub("icones/badge-96.png"));
await sharp(Buffer.from(icone(3))).resize(48, 48).png().toFile(join(raiz, "src", "app", "icon.png"));

// ---------- Fatura de exemplo (a mesma do protótipo do CIAEM) ----------
const LINHAS = [
  ["02/11", "NETFLIX.COM", "51,90"],
  ["04/11", "IFOOD *SABOR DA TERRA", "58,40"],
  ["05/11", "GOOGLE *YouTubePremium", "26,90"],
  ["07/11", "UBER *TRIP HELP.UBER", "17,25"],
  ["08/11", "CANVA* 04231-PRO", "35,00"],
  ["12/11", "PAG*SMARTFIT UBERLANDIA", "159,90"],
  ["15/11", "MERCADOLIVRE*3PRODUTOS", "89,90"],
  ["18/11", "APPLE.COM/BILL", "5,90"],
  ["20/11", "SPOTIFY P2F8A1C", "23,90"],
];
const total = LINHAS.reduce((s, l) => s + Number(l[2].replace(",", ".")), 0).toFixed(2).replace(".", ",");

// PDF mínimo, escrito à mão, com camada de texto (como os PDFs que os bancos geram).
function pdf() {
  const t = (x, y, s, tam = 11) => `BT /F1 ${tam} Tf ${x} ${y} Td (${s.replace(/[()\\]/g, "\\$&")}) Tj ET`;
  const conteudo = [
    t(50, 790, "BANCO EXEMPLO S.A. - FATURA DO CARTAO", 14),
    t(50, 770, "Cartao final 4821    Fechamento 03/12    Vencimento 10/12", 10),
    t(50, 740, "DATA", 10), t(110, 740, "LANCAMENTO", 10), t(470, 740, "VALOR R$", 10),
    ...LINHAS.flatMap((l, i) => [t(50, 715 - i * 22, l[0]), t(110, 715 - i * 22, l[1]), t(480, 715 - i * 22, l[2])]),
    t(50, 715 - LINHAS.length * 22 - 10, "TOTAL DA FATURA", 11), t(480, 715 - LINHAS.length * 22 - 10, total, 11),
    t(50, 80, "Documento ficticio gerado para demonstracao do SmartSub.", 8),
  ].join("\n");
  const objs = [
    "<< /Type /Catalog /Pages 2 0 R >>",
    "<< /Type /Pages /Kids [3 0 R] /Count 1 >>",
    "<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Resources << /Font << /F1 4 0 R >> >> /Contents 5 0 R >>",
    "<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>",
    `<< /Length ${Buffer.byteLength(conteudo)} >>\nstream\n${conteudo}\nendstream`,
  ];
  let out = "%PDF-1.4\n";
  const offs = [];
  objs.forEach((o, i) => {
    offs.push(Buffer.byteLength(out));
    out += `${i + 1} 0 obj\n${o}\nendobj\n`;
  });
  const xref = Buffer.byteLength(out);
  out += `xref\n0 ${objs.length + 1}\n0000000000 65535 f \n${offs.map((o) => `${String(o).padStart(10, "0")} 00000 n \n`).join("")}`;
  out += `trailer\n<< /Size ${objs.length + 1} /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF\n`;
  return out;
}
writeFileSync(pub("exemplos/fatura-exemplo.pdf"), pdf(), "latin1");
writeFileSync(join(raiz, "tests/fixtures/fatura-exemplo.pdf"), pdf(), "latin1");

// PNG (simula a foto/print da fatura) para exercitar o OCR.
const esc = (s) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;");
const svgFatura = `<svg xmlns="http://www.w3.org/2000/svg" width="900" height="${200 + LINHAS.length * 46}">
  <rect width="100%" height="100%" fill="#FCFCFA"/>
  <text x="40" y="60" font-family="Courier New, monospace" font-size="28" font-weight="bold" fill="#222">FATURA DO CARTAO - BANCO EXEMPLO</text>
  ${LINHAS.map((l, i) => `<text x="40" y="${130 + i * 46}" font-family="Courier New, monospace" font-size="28" fill="#222">${esc(l[0])}  ${esc(l[1].padEnd(26, " "))} ${esc(l[2].padStart(7, " "))}</text>`).join("\n  ")}
</svg>`;
await sharp(Buffer.from(svgFatura)).png().toFile(pub("exemplos/fatura-exemplo.png"));
await sharp(Buffer.from(svgFatura)).png().toFile(join(raiz, "tests/fixtures/fatura-exemplo.png"));
console.log("ícones e faturas de exemplo gerados");
