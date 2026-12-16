/**
 * Catalogue of the interface phrases. The app speaks each phrase in the
 * chosen language from an audio file, and shows the French text only as a
 * short fallback for a person who helps. Audio files follow the convention
 * public/audio/<language folder>/<key>.mp3 (see public/audio/README.md).
 */
import type { Language } from "./languages";

export const voicePhrases = {
  /** Name of the language, said in the language itself (SIM-01). */
  "language-name": "Nom de la langue",
  welcome: "Bienvenue sur Koumakaan",
  /** Consent explanation, accept with green, refuse with red (SIM-02). */
  consent:
    "Votre voix aidera votre langue à exister sur les téléphones. Appuyez sur le bouton vert pour accepter, sur le bouton rouge pour refuser.",
  "consent-refused": "Pas de problème. Vous pouvez revenir quand vous voulez.",
  "tap-to-speak": "Appuyez pour parler",
  "listen-to-your-voice": "Écoutez votre voix",
  "keep-or-retry": "Gardez ou recommencez",
  saved: "Merci, c'est enregistré",
  /** Local checks of a new recording (MOB-02). */
  "too-short": "C'est trop court. Recommencez.",
  "too-long": "C'est trop long. Recommencez.",
  "too-quiet": "On vous entend mal. Parlez plus fort.",
  "no-connection": "Pas de connexion, on enverra plus tard",
  /** The API refused the registration at consent. */
  "register-refused": "Nous n'avons pas pu enregistrer votre accord. Réessayez.",
  /** The API will never accept this recording. */
  "send-refused": "Cet enregistrement n'a pas été accepté. Vous pouvez le refaire.",
  "no-mission": "Il n'y a plus de mission pour le moment. Revenez plus tard.",
  /** Invites to choose the language, said in that language (guide of the language pack). */
  "language-invite": "Choisissez votre langue",
  /** Instruction of a mission: press the microphone and speak. */
  "mission-instruction": "Appuyez sur le micro et parlez.",
  "judge-voice": "Écoutez cette voix, est-elle correcte ?",
  /** Listen and judge (SIM-09): no voice to judge, end of the list, no connection. */
  "judge-none": "Il n'y a pas de voix à écouter pour le moment. Revenez plus tard.",
  "judge-thanks": "Merci, vous avez tout écouté.",
  "judge-offline": "Pas de connexion. Essayez encore quand le réseau revient.",
  /** Said just before the browser asks for the microphone (MOB-08). */
  "allow-microphone": "Appuyez sur « Autoriser » pour que le téléphone entende votre voix.",
  /** First opening without a connection: no language list has ever been received. */
  "languages-offline": "Pas de connexion. Connectez-vous à internet pour choisir votre langue.",
  /** The API answered but offers no language yet (nothing activated in the back office). */
  "languages-none": "Aucune langue n'est encore proposée. Revenez un peu plus tard.",
  /** The language kept on the phone is no longer offered by the API. */
  "language-gone": "Cette langue n'est plus proposée. Choisissez une autre langue.",
  "challenger-invite": "Gagnez des points avec votre voix : créez votre compte.",
  /** Challenger account (CHA-01 to CHA-07). Phrases with numbers are not here: the browser voice reads them. */
  "challenger-phone":
    "Tapez votre numéro de téléphone, puis appuyez sur le bouton pour recevoir votre code.",
  "challenger-email":
    "Écrivez votre email, puis appuyez sur le bouton pour recevoir votre code.",
  "challenger-code": "Un code vous a été envoyé. Tapez les 6 chiffres du code.",
  "challenger-code-wrong": "Ce code n'est pas le bon, essayez encore.",
  "challenger-code-expired": "Ce code n'est plus valable. Demandez un nouveau code.",
  "challenger-too-many": "Il y a eu trop d'essais. Demandez un nouveau code.",
  "challenger-too-many-requests": "Vous avez demandé trop de codes. Réessayez plus tard.",
  "challenger-bad-contact": "Ce numéro ou cet email ne semble pas correct. Vérifiez-le.",
  "challenger-already-linked":
    "Ce numéro ou cet email est déjà lié à un autre compte. Vous ne pouvez pas l'utiliser ici.",
  "challenger-send-failed":
    "Le code n'a pas pu partir. Essayez avec l'autre moyen, ou réessayez plus tard.",
  "challenger-failed": "Un problème est survenu. Réessayez dans un moment.",
  "challenger-region": "D'où venez-vous ? Touchez le nom de votre région.",
  "challenger-welcome": "Bravo, votre compte est créé.",
  "challenger-linked": "Vos points sont réunis avec votre compte.",
  "challenger-no-points": "Pas encore de points : enregistrez ou écoutez une voix.",
} as const;

export type VoiceKey = keyof typeof voicePhrases;

export const voiceKeys = Object.keys(voicePhrases) as VoiceKey[];

/**
 * Phrases of the catalogue that the API also has as a voice guide, recorded
 * in the language (key of VOICE_GUIDE_KEYS of the API). The others use the
 * local audio folder or the browser voice.
 */
const guideKeyOf: Partial<Record<VoiceKey, string>> = {
  "language-invite": "choisir_langue",
  consent: "consentement",
  "no-mission": "aucune_mission",
  "mission-instruction": "consigne_mission",
};

// Voice guides of the language packs kept on the phone, by language code.
const packGuides = new Map<string, Record<string, string>>();

/** Sets the voice guides (key of the API -> audio url) of a language pack. */
export function setPackGuides(languageId: string, guides: Record<string, string>): void {
  packGuides.set(languageId, guides);
}

/** Whether the pack of a language is already known (kept on the phone or fetched). */
export function hasPackGuides(languageId: string): boolean {
  return packGuides.has(languageId);
}

/** URL of the voice guide of a phrase in a language, or null when the guide is missing. */
export function guideUrl(key: VoiceKey, language: Language): string | null {
  const guideKey = guideKeyOf[key];
  return (guideKey && packGuides.get(language.id)?.[guideKey]) || null;
}

/**
 * URL of the audio file of a phrase in a language. The name of the language
 * always has its own audio; the other phrases come from the voice guides of
 * the language pack, then from the local audio folder, otherwise null (the
 * browser voice reads the text).
 */
export function voiceUrl(key: VoiceKey, language: Language): string | null {
  if (key === "language-name") return language.nameAudioUrl;
  const guide = guideUrl(key, language);
  if (guide) return guide;
  return language.audioFolder ? `/audio/${language.audioFolder}/${key}.mp3` : null;
}
