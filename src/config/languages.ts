/**
 * The languages of the app come from the API (src/features/languages). This
 * file only holds what stays on the phone: the three languages shown when
 * the phone has never reached the API, and the match between a language code
 * and its local audio folder public/audio/<audioFolder>/. A language added in
 * the back-office has no local folder: its name audio comes from the API and
 * its other phrases fall back to the browser voice.
 */

/** Language code of the API (ISO 639-3), for example fuf, sus, emk. */
export type LanguageId = string;

/** Names of the three language colors of the theme (src/theme/colors.css). */
export const languageColors = ["pular", "soussou", "malinke"] as const;
export type LanguageColor = (typeof languageColors)[number];

/** Color of the button at a position of the list: green, yellow, red, then again. */
export function languageColorAt(position: number): LanguageColor {
  return languageColors[position % languageColors.length];
}

export type Language = {
  id: LanguageId;
  /** Short French text shown for a person who helps. */
  label: string;
  /** Name said in the language itself, read aloud when its audio cannot play. */
  spokenName: string;
  /** Audio of the language name: an absolute url (API) or a local path. */
  nameAudioUrl: string;
  /** Folder of the local interface audios; missing for a language the app does not ship. */
  audioFolder?: string;
};

type FallbackLanguage = Omit<Language, "nameAudioUrl" | "audioFolder"> & { audioFolder: string };

const fallbackEntries: readonly FallbackLanguage[] = [
  { id: "fuf", label: "Pular", spokenName: "Pular", audioFolder: "pular" },
  { id: "sus", label: "Soussou", spokenName: "Sosso", audioFolder: "soussou" },
  { id: "emk", label: "Malinké", spokenName: "Maninka", audioFolder: "malinke" },
];

/** Shown when the phone has never received the list of the API. */
export const fallbackLanguages: readonly Language[] = fallbackEntries.map((entry) => ({
  ...entry,
  nameAudioUrl: `/audio/${entry.audioFolder}/language-name.mp3`,
}));

/** Local audio folder of a language code, undefined when the app does not ship one. */
export function audioFolderOf(id: LanguageId): string | undefined {
  return fallbackEntries.find((entry) => entry.id === id)?.audioFolder;
}
