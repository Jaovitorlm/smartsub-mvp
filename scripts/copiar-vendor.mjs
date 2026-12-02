// Copia o worker do pdf.js para public/vendor (servido como arquivo estático). Roda antes do dev e do build.
import { copyFileSync, mkdirSync } from "node:fs";
import { createRequire } from "node:module";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const raiz = join(dirname(fileURLToPath(import.meta.url)), "..");
const require = createRequire(import.meta.url);
const origem = join(dirname(require.resolve("pdfjs-dist/package.json")), "build", "pdf.worker.min.mjs");
mkdirSync(join(raiz, "public", "vendor"), { recursive: true });
copyFileSync(origem, join(raiz, "public", "vendor", "pdf.worker.min.mjs"));
console.log("pdf.worker copiado para public/vendor");
