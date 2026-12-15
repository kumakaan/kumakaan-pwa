import type { MetadataRoute } from "next";
import { appConfig } from "@/config/app";
import { browserColors } from "@/theme/browser-colors";

/** Install manifest (MOB-07), served at /manifest.webmanifest. */
export default function manifest(): MetadataRoute.Manifest {
  return {
    name: appConfig.name,
    short_name: appConfig.name,
    description: "Prêtez votre voix à nos langues.",
    lang: "fr",
    id: "/",
    start_url: "/",
    scope: "/",
    display: "standalone",
    background_color: browserColors.backgroundLight,
    theme_color: browserColors.primary,
    icons: [
      { src: "/icons/icon-192.png", sizes: "192x192", type: "image/png", purpose: "any" },
      { src: "/icons/icon-512.png", sizes: "512x512", type: "image/png", purpose: "any" },
      {
        src: "/icons/icon-maskable-512.png",
        sizes: "512x512",
        type: "image/png",
        purpose: "maskable",
      },
    ],
  };
}
