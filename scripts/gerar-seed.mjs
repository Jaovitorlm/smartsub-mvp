// Gera supabase/seed.sql a partir de src/infrastructure/catalogoInicial.ts (fonte única do catálogo).
// Uso: npm run db:seed-sql   (Node 22+ lê TypeScript simples diretamente)
import { readFileSync, writeFileSync } from "node:fs";
import { fileURLToPath, pathToFileURL } from "node:url";
import { dirname, join } from "node:path";
import { tmpdir } from "node:os";

const raiz = join(dirname(fileURLToPath(import.meta.url)), "..");
// O arquivo importa só tipos com "@/": removemos as linhas de import e carregamos como módulo TS.
const fonte = readFileSync(join(raiz, "src/infrastructure/catalogoInicial.ts"), "utf8").replace(/^import .*$/gm, "");
const tmp = join(tmpdir(), `catalogo-${Date.now()}.ts`);
writeFileSync(tmp, fonte);
const { CATEGORIAS, SERVICOS } = await import(pathToFileURL(tmp).href);

const q = (v) => (v === null || v === undefined ? "null" : `'${String(v).replace(/'/g, "''")}'`);
const arr = (a) => `array[${a.map(q).join(", ")}]::text[]`;

let sql = "-- Gerado por scripts/gerar-seed.mjs. Não edite à mão.\n\n";
sql += "insert into public.categorias (id, nome, cor) values\n";
sql += CATEGORIAS.map((c) => `  (${q(c.id)}, ${q(c.nome)}, ${q(c.cor)})`).join(",\n");
sql += "\non conflict (id) do update set nome = excluded.nome, cor = excluded.cor;\n\n";
sql += "insert into public.servicos (id, nome, categoria_id, preco_referencia, plano, url_cancelamento, passos_cancelamento, aliases_fatura, sigla, cor_fundo, cor_texto, logo, atualizado_em) values\n";
sql += SERVICOS.map((s) => `  (${q(s.id)}, ${q(s.nome)}, ${q(s.categoriaId)}, ${s.precoReferenciaCentavos ?? "null"}, ${q(s.plano)}, ${q(s.urlCancelamento)}, ${arr(s.passosCancelamento)}, ${arr(s.aliasesFatura)}, ${q(s.sigla)}, ${q(s.corFundo)}, ${q(s.corTexto)}, ${q(s.logo)}, ${q(s.atualizadoEm)})`).join(",\n");
sql += "\non conflict (id) do update set logo = coalesce(public.servicos.logo, excluded.logo);\n";

writeFileSync(join(raiz, "supabase/seed.sql"), sql);
console.log(`seed.sql gerado: ${CATEGORIAS.length} categorias, ${SERVICOS.length} serviços`);
