import type { Mission } from "./missions";

/** Stands in until a first batch of missions has been downloaded from the API (MOB-01). */
export const demoMissions: readonly Omit<Mission, "fromApi">[] = [
  {
    id: "demo-chair",
    demoTheme: "chaise",
    imageUrl: "/missions/chaise.jpg",
    imageAlt: "Une chaise en bois posée dans une pièce",
    instruction: "Regardez l'image et dites ce que vous voyez.",
  },
  {
    id: "demo-rice",
    demoTheme: "riz",
    imageUrl: "/missions/riz.jpg",
    imageAlt: "Des grains de riz blancs, bruns et noirs",
    instruction: "Regardez l'image et dites comment vous préparez le riz chez vous.",
  },
  {
    id: "demo-face",
    demoTheme: "visage",
    imageUrl: "/missions/visage.jpg",
    imageAlt: "Un visage peint en gros plan, avec un léger sourire",
    instruction: "Regardez le visage et dites ce que vous voyez dans son expression.",
  },
];
