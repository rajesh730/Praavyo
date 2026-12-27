/** The words of a fault: what is kept, and what it means for someone who does not code. */
export const FAULT_KINDS = { EMAIL: "Email not sent", SCREEN: "Screen crashed", SERVER: "Something failed" };

/** No person's data in a fault: addresses, numbers, record ids and saved values are left out. */
export function cleanFault(value, max = 300) {
  return String(value ?? "")
    .replace(/dup key:[\s\S]*/i, "dup key")
    .replace(/[a-z][a-z0-9+.-]*:\/\/[^\s)]+/gi, "[address]")
    .replace(/[^\s@<>"'(]+@[^\s@<>"'),;]+/g, "[email]")
    .replace(/\b[0-9a-f]{24}\b/gi, "[id]")
    .replace(/\+?\d[\d -]{5,}\d/g, "[number]")
    .replace(/"[^"]{1,200}"/g, '"…"')
    .replace(/[ \t]+/g, " ")
    .trim()
    .slice(0, max);
}

/** "/schools/6a8e…?tab=x" → "/schools/[id]". */
export const cleanPath = (path) => cleanFault(String(path || "").split(/[?#]/)[0].replace(/^[a-z]+:\/\/[^/]+/i, ""), 160);

const MEANINGS = [
  [/EAUTH|535|Invalid login|authentication failed/i, "The mail server refused Praavyo's password. No email can leave until SMTP_PASSWORD is right."],
  [/not configured/i, "The email settings are missing on the server."],
  [/\b55[0-4]\b|EENVELOPE|recipient|mailbox/i, "The mail server refused this email address. Ask the person for the right one."],
  [/MongoServerSelection|MongoNetwork|MongooseServerSelection|buffering timed out|topology/i, "The database did not answer."],
  [/ETIMEDOUT|ECONNRESET|ECONNREFUSED|ENOTFOUND|EAI_AGAIN|fetch failed|timeout|timed out/i, "Another service did not answer in time. It often clears by itself."],
  [/ChunkLoadError|Loading chunk|dynamically imported module/i, "An old version of Praavyo was still open. Opening the page again helps."],
  [/E11000|dup key/i, "The same thing was saved twice."],
  [/ValidationError|validation failed|Cast to/i, "Something was saved with a wrong or missing value."],
  [/TypeError|ReferenceError|RangeError|SyntaxError|is not defined|undefined|is not a function|Minified React/i, "A mistake in Praavyo's code. It needs a fix."],
];

export const faultMeaning = ({ message = "", detail = "" }) => MEANINGS.find(([pattern]) => pattern.test(`${message} ${detail}`))?.[1] || "";

/** The faults as plain text, to paste into a message. */
export function faultReport(faults, when = new Date()) {
  const time = (value) => new Date(value).toISOString().replace("T", " ").slice(0, 16);
  return [
    `Praavyo fault report, ${time(when)} UTC, ${faults.length} open`,
    ...faults.map((fault, at) => [
      `${at + 1}. ${FAULT_KINDS[fault.kind]}: ${fault.message}`,
      fault.where && `Where: ${fault.where}`,
      `Times: ${fault.count}, first ${time(fault.firstAt)}, last ${time(fault.lastAt)}`,
      fault.detail && `Detail:\n${fault.detail}`,
    ].filter(Boolean).join("\n")),
  ].join("\n\n");
}
