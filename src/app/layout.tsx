import type { Metadata, Viewport } from "next";
import { Poppins } from "next/font/google";
import { appConfig } from "@/config/app";
import { browserColors } from "@/theme/browser-colors";
import { themeInitScript } from "@/features/theme/theme";
import { TabBar } from "@/features/navigation/tab-bar";
import { SendOnReconnect } from "@/features/sync/send-on-reconnect";
import { ServiceWorkerRegistration } from "./service-worker-registration";
import "./globals.css";

// Brand font, self-hosted at build time so it also works offline.
// Weights: 700 titles, 600 buttons, 400 text.
const brandFont = Poppins({
  variable: "--font-brand",
  subsets: ["latin", "latin-ext"],
  weight: ["400", "600", "700"],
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
  // Always light at first: the dark mode only exists when the person chooses it.
  themeColor: browserColors.backgroundLight,
  // Lets the tab bar use the safe area under the home indicator.
  viewportFit: "cover",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="fr" suppressHydrationWarning className={`${brandFont.variable} h-full antialiased`}>
      <head>
        <script dangerouslySetInnerHTML={{ __html: themeInitScript }} />
      </head>
      <body className="flex min-h-full flex-col font-sans">
        {children}
        <TabBar />
        <ServiceWorkerRegistration />
        <SendOnReconnect />
      </body>
    </html>
  );
}
