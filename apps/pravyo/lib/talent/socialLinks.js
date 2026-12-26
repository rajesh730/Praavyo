// The pages an organisation may show, and the addresses each one lives at.
const SITES = {
  facebook: ["Facebook", /(^|\.)(facebook\.com|fb\.com|fb\.me)$/],
  instagram: ["Instagram", /(^|\.)instagram\.com$/],
  youtube: ["YouTube", /(^|\.)(youtube\.com|youtu\.be)$/],
  tiktok: ["TikTok", /(^|\.)tiktok\.com$/],
};
export const SOCIAL_KEYS = Object.keys(SITES);

/** Only real links to those sites are kept, so a button never opens another place. */
export function readSocialLinks(value) {
  const links = {};
  for (const key of SOCIAL_KEYS) {
    const text = String(value?.[key] || "").trim();
    if (!text) continue;
    const [name, host] = SITES[key];
    const error = `Copy the full ${name} link, such as https://www.${key}.com/yourpage`;
    if (text.length > 300) return { links: {}, error };
    try {
      const url = new URL(/^https?:\/\//i.test(text) ? text : `https://${text}`);
      if (!host.test(url.hostname.toLowerCase()) || url.username || url.pathname === "/") return { links: {}, error };
      url.protocol = "https:";
      links[key] = url.toString();
    } catch {
      return { links: {}, error };
    }
  }
  return { links, error: "" };
}
