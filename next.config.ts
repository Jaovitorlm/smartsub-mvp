import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // A foto da tela enviada com o feedback (JPEG reduzido, até ~650 KB) passa do limite padrão de 1 MB em base64.
  experimental: { serverActions: { bodySizeLimit: "2mb" } },
  // Versão (commit) enviada junto com cada feedback, para saber em que build o problema apareceu.
  env: { NEXT_PUBLIC_VERSAO: (process.env.VERCEL_GIT_COMMIT_SHA ?? "local").slice(0, 7) },
  // O app é todo por usuário (dados privados), então as páginas são dinâmicas.
  // Cabeçalhos de segurança básicos para todas as rotas.
  async headers() {
    return [
      {
        source: "/:path*",
        headers: [
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
          { key: "X-Frame-Options", value: "DENY" },
          { key: "Permissions-Policy", value: "camera=(self), microphone=(), geolocation=()" },
        ],
      },
      {
        source: "/sw.js",
        headers: [
          { key: "Cache-Control", value: "no-cache, no-store, must-revalidate" },
          { key: "Content-Type", value: "application/javascript; charset=utf-8" },
        ],
      },
    ];
  },
};

export default nextConfig;
