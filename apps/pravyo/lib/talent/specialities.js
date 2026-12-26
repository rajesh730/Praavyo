const MOST = 8;
const LONGEST = 40;

/** What an organisation is good at, as it types them: "Music, Dance, Chess" becomes short names, each once. */
export function readSpecialities(value) {
  const names = (Array.isArray(value) ? value : String(value || "").split(/[,\n]/))
    .map((name) => String(name || "").replace(/\s+/g, " ").trim().slice(0, LONGEST).trim())
    .filter(Boolean);
  return names.filter((name, at) => names.findIndex((other) => other.toLowerCase() === name.toLowerCase()) === at).slice(0, MOST);
}
