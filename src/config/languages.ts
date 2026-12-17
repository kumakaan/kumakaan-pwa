/**
 * The languages of the app come from the API (src/features/languages). Their
 * name audio comes from the API and their other phrases from their language
 * pack; without audio, nothing is said.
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
  /** Audio of the language name: an absolute url (API) or a local path. */
  nameAudioUrl: string;
};

/** Names in a sentence, as given by the API: "Pular, soussou, malinké, kpelé". */
export function joinLanguageLabels(languages: readonly Language[]): string {
  return languages
    .map((language, position) =>
      position === 0 ? language.label : language.label.charAt(0).toLocaleLowerCase("fr") + language.label.slice(1),
    )
    .join(", ");
}
