/**
 * The three collection languages, in the order the home screen shows them.
 * `id` is the language code the API expects. `label` is the short
 * French text shown for a person who helps; `spokenName` is what the name
 * audio says in the language itself (SIM-01). `color` names the theme
 * color token (src/theme/colors.css) of the language button.
 */
import type { VoiceKey } from "./voice";

/** Language codes of the API (ISO 639-3): pular, soussou, malinké. */
export type LanguageId = "fuf" | "sus" | "emk";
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
    id: "fuf",
    label: "Pular",
    spokenName: "Pular",
    color: "pular",
    audioFolder: "pular",
    nameVoice: "language-name",
  },
  {
    id: "sus",
    label: "Soussou",
    spokenName: "Sosso",
    color: "soussou",
    audioFolder: "soussou",
    nameVoice: "language-name",
  },
  {
    id: "emk",
    label: "Malinké",
    spokenName: "Maninka",
    color: "malinke",
    audioFolder: "malinke",
    nameVoice: "language-name",
  },
];
