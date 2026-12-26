/** The language Praavyo writes to a school in. English, unless the school chose Nepali. */
export const EMAIL_LANGUAGES = [["en", "English"], ["ne", "नेपाली"]];

export const emailLanguageOf = (value) => (value === "ne" ? "ne" : "en");
