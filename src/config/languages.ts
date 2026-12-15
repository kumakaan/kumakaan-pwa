/**
 * The three collection languages, in the order the home screen shows them.
 * `id` follows the Language enum of the API contract. `label` is the short
 * French text shown for a person who helps; `spokenName` is what the name
 * audio says in the language itself (SIM-01). `color` names the theme
 * color token (src/theme/colors.css) of the language button.
 */
import type { components } from "@/lib/api/schema";
import type { VoiceKey } from "./voice";

export type LanguageId = components["schemas"]["Language"];
export type LanguageColor = "pular" | "soussou" | "malinke";

export type Language = {
  id: LanguageId;
  label: string;
  spokenName: string;
  color: LanguageColor;
  /** Folder of the interface audios: public/audio/<audioFolder>/. */
  audioFolder: string;
  /** Voice phrase that says the language name (SIM-01). */
  nameVoice: VoiceKey;
};

export const languages: readonly Language[] = [
  {
    id: "PULAR",
    label: "Pular",
    spokenName: "Pular",
    color: "pular",
    audioFolder: "pular",
    nameVoice: "language-name",
  },
  {
    id: "SOUSSOU",
    label: "Soussou",
    spokenName: "Sosso",
    color: "soussou",
    audioFolder: "soussou",
    nameVoice: "language-name",
  },
  {
    id: "MALINKE",
    label: "Malinké",
    spokenName: "Maninka",
    color: "malinke",
    audioFolder: "malinke",
    nameVoice: "language-name",
  },
];
