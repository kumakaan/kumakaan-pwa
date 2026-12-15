import type { Mission } from "./missions";

/** Stands in until a first batch of missions has been downloaded from the API (MOB-01). */
export const demoMissions: readonly Omit<Mission, "fromApi">[] = [
  {
    id: "demo-market",
    imageUrl: "/missions/market.svg",
    imageAlt: "Un étal de fruits au marché",
    instruction: "Regardez l'image et dites ce que vous voyez au marché.",
  },
  {
    id: "demo-health",
    imageUrl: "/missions/health.svg",
    imageAlt: "Une croix de centre de santé",
    instruction: "Regardez l'image et expliquez où vous allez quand vous êtes malade.",
  },
  {
    id: "demo-transport",
    imageUrl: "/missions/transport.svg",
    imageAlt: "Un minibus",
    instruction: "Regardez l'image et dites comment vous voyagez d'une ville à l'autre.",
  },
  {
    id: "demo-farm",
    imageUrl: "/missions/farm.svg",
    imageAlt: "Une plante qui pousse dans un champ",
    instruction: "Regardez l'image et dites ce que vous cultivez.",
  },
  {
    id: "demo-home",
    imageUrl: "/missions/home.svg",
    imageAlt: "Une maison",
    instruction: "Regardez l'image et présentez votre maison.",
  },
];
