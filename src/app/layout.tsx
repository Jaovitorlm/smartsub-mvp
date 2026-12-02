import type { Metadata, Viewport } from "next";
import { Nunito } from "next/font/google";
import { RegistrarServiceWorker } from "@/components/RegistrarServiceWorker";
import "./globals.css";

const nunito = Nunito({ variable: "--font-nunito", subsets: ["latin"], weight: ["400", "600", "700", "800"] });

export const metadata: Metadata = {
  title: { default: "SmartSub", template: "%s · SmartSub" },
  description: "Organize suas assinaturas, receba aviso antes da renovação e encontre o caminho oficial para cancelar.",
  applicationName: "SmartSub",
  appleWebApp: { capable: true, title: "SmartSub", statusBarStyle: "default" },
  icons: { icon: "/icones/icone-192.png", apple: "/icones/apple-touch-icon.png" },
};

export const viewport: Viewport = {
  themeColor: "#2B7F72",
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="pt-BR" className={nunito.variable}>
      <body>
        {children}
        <RegistrarServiceWorker />
      </body>
    </html>
  );
}
