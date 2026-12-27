/**
 * Phone numbers a student types into their own words are not shown to readers
 * (owner, 2026-12-27: "keep the number private"). The student and Super Admin
 * still see the words as written. English and Nepali digits: mobile numbers
 * (98…, 97…, 96…, also with +977) and landlines that start with 0.
 */
const D = "[\\d०-९]";
const GAP = "[ \\t.()–-]{0,2}";
const MOBILE = `(?:(?:\\+|00)?[9९][7७][7७]${GAP})?[9९][6-8६-८](?:${GAP}${D}){8}`;
const LANDLINE = `[0०]${D}{1,2}[ -]?${D}{6,7}`;
const PHONE = new RegExp(`(?<!${D})(?:${MOBILE}|${LANDLINE})(?!${D})`, "g");

export const PHONE_HIDDEN = "[number hidden]";

export const hidePhones = (text) => String(text ?? "").replace(PHONE, PHONE_HIDDEN);

/** The words of one piece of writing, for a reader. */
export const forReaders = (article) => ({
  ...article,
  title: hidePhones(article.title),
  content: hidePhones(article.content),
  tags: (article.tags || []).map(String).filter((tag) => hidePhones(tag) === tag),
});
