import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "SmartSub — Gestão de assinaturas",
    short_name: "SmartSub",
    description: "Organize suas assinaturas, receba aviso antes da renovação e encontre o caminho oficial para cancelar.",
    start_url: "/",
    display: "standalone",
    background_color: "#EFF3F2",
    theme_color: "#2B7F72",
    lang: "pt-BR",
    icons: [
      { src: "/icones/icone-192.png", sizes: "192x192", type: "image/png" },
      { src: "/icones/icone-512.png", sizes: "512x512", type: "image/png" },
      { src: "/icones/icone-maskable-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
  };
}
