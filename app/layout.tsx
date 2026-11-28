import type { Metadata, Viewport } from "next";
import { SerwistProvider } from "@serwist/turbopack/react";
import type { ReactNode } from "react";
import "./globals.css";

export const metadata: Metadata = {
  title: { default: "Português", template: "%s · Português" },
  description: "Estudo diário de português: língua, gramática e literatura.",
  applicationName: "Português",
  appleWebApp: {
    capable: true,
    title: "Português",
    statusBarStyle: "default",
  },
  icons: {
    icon: "/icons/icon-192.png",
    apple: "/icons/apple-touch-icon.png",
  },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  themeColor: "#0f766e",
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="pt-BR">
      <body className="min-h-dvh bg-stone-50 text-stone-900 antialiased">
        {/* O service worker só é registrado no build de produção, para não atrapalhar o desenvolvimento. */}
        <SerwistProvider
          swUrl="/serwist/sw.js"
          disable={process.env.NODE_ENV !== "production"}
        >
          {children}
        </SerwistProvider>
      </body>
    </html>
  );
}
