/**
 * Which language a notice is written in, for the "Translate" button.
 * Pure and shared by the browser (button label) and the server (direction).
 *
 * Nepali is written in Devanagari, English in Latin letters, so counting the
 * letters of each script is enough: an English notice that names "सरस्वती
 * पूजा" still reads as English, and a Nepali notice with "PTM" or a link
 * still reads as Nepali. Text with no letters at all (only numbers or
 * symbols) has nothing to translate.
 */
const DEVANAGARI = /[ऀ-ॿ]/g;
const LATIN = /[A-Za-z]/g;

export const NOTICE_LANGUAGE_NAMES = { en: "English", ne: "Nepali" };

/** "ne", "en", or null when the text has no letters to translate. */
export function detectNoticeLanguage(...parts) {
  const text = parts.filter(Boolean).join("\n");
  const devanagari = (text.match(DEVANAGARI) || []).length;
  const latin = (text.match(LATIN) || []).length;
  if (!devanagari && !latin) return null;
  return devanagari > latin ? "ne" : "en";
}

/** English notices translate to Nepali; Nepali notices to English. */
export function translationTargetFor(sourceLang) {
  return sourceLang === "ne" ? "en" : "ne";
}
