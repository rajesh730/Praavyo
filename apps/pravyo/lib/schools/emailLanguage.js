/** The language Praavyo writes to a school in. Nepali, unless the school chose English. */
export const EMAIL_LANGUAGES = [["ne", "नेपाली"], ["en", "English"]];

export const emailLanguageOf = (value) => (value === "en" ? "en" : "ne");
