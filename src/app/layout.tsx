import type { Metadata, Viewport } from "next";
import { Atkinson_Hyperlegible_Next } from "next/font/google";
import { appConfig } from "@/config/app";
import { browserColors } from "@/theme/browser-colors";
import { SendOnReconnect } from "@/features/sync/send-on-reconnect";
import { ServiceWorkerRegistration } from "./service-worker-registration";
import "./globals.css";

// Designed for low vision readers: letters that cannot be confused.
const readable = Atkinson_Hyperlegible_Next({
  variable: "--font-readable",
  subsets: ["latin", "latin-ext"],
  // Next has no metrics for this family: use a plain system fallback.
  adjustFontFallback: false,
  fallback: ["system-ui", "sans-serif"],
});

export const metadata: Metadata = {
  title: appConfig.name,
  description: "Prêtez votre voix au pular, au soussou et au malinké.",
  applicationName: appConfig.name,
  appleWebApp: { capable: true, title: appConfig.name, statusBarStyle: "default" },
  icons: {
    icon: "/icons/icon.svg",
    apple: "/icons/icon-192.png",
  },
};

export const viewport: Viewport = {
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: browserColors.backgroundLight },
    { media: "(prefers-color-scheme: dark)", color: browserColors.backgroundDark },
  ],
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="fr" className={`${readable.variable} h-full antialiased`}>
      <body className="flex min-h-full flex-col font-sans">
        {children}
        <ServiceWorkerRegistration />
        <SendOnReconnect />
      </body>
    </html>
  );
}
