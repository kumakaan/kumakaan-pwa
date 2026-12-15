/**
 * The languages of the app come from the API (src/features/languages). This
 * file only holds the match between a language code and its local audio
 * folder public/audio/<audioFolder>/. A language added in the back-office has
 * no local folder: its name audio comes from the API and its other phrases
 * come from its language pack, or the browser voice.
 */

/** Language code of the API (ISO 639-3), for example fuf, sus, emk. */
export type LanguageId = string;

/** Names of the four language colors of the theme (src/theme/colors.css): colors, not languages. */
export const languageColors = ["green", "yellow", "orange", "leaf"] as const;
export type LanguageColor = (typeof languageColors)[number];

/** Color of the button at a position of the list: green, yellow, orange, light green, then again. */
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

/** Local audio folders of the languages the app ships audio for, by language code. This is not the list of languages. */
const audioFolders: Readonly<Record<LanguageId, string>> = {
  fuf: "pular",
  sus: "soussou",
  emk: "malinke",
};

/** Local audio folder of a language code, undefined when the app does not ship one. */
export function audioFolderOf(id: LanguageId): string | undefined {
  return audioFolders[id];
}

/** Names in a sentence, as given by the API: "Pular, soussou, malinké, kpelé". */
export function joinLanguageLabels(languages: readonly Language[]): string {
  return languages
    .map((language, position) =>
      position === 0 ? language.label : language.label.charAt(0).toLocaleLowerCase("fr") + language.label.slice(1),
    )
    .join(", ");
}
