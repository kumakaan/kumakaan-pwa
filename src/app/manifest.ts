import type { MetadataRoute } from "next";
import { appConfig } from "@/config/app";
import { browserColors } from "@/theme/browser-colors";

/** Install manifest (MOB-07), served at /manifest.webmanifest. */
export default function manifest(): MetadataRoute.Manifest {
  return {
    name: appConfig.name,
    short_name: appConfig.name,
    description: "Prêtez votre voix au pular, au soussou et au malinké.",
    lang: "fr",
    start_url: "/",
    scope: "/",
    display: "standalone",
    orientation: "portrait",
    background_color: browserColors.backgroundLight,
    theme_color: browserColors.backgroundLight,
    icons: [
      { src: "/icons/icon.svg", sizes: "any", type: "image/svg+xml", purpose: "any" },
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
