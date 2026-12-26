import { createCipheriv, createDecipheriv, createHash, randomBytes } from "node:crypto";
import GoogleSearchLink from "@pravyo/db/models/GoogleSearchLink";
import { APIError } from "@/lib/infrastructure/apiResponse";

/** Reading only: Praavyo can change nothing in Search Console. */
const SCOPE = "https://www.googleapis.com/auth/webmasters.readonly";
const TOKEN_URL = "https://oauth2.googleapis.com/token";
export const SITE_URL = process.env.NEXT_PUBLIC_SITE_URL || "https://www.praavyo.com";
/** Must be written the same way in Google Cloud, under Authorized redirect URIs. */
const RETURN_URL = `${SITE_URL}/api/admin/google-search/callback`;

const clientId = () => (process.env.GOOGLE_SEARCH_CLIENT_ID || "").trim();
const clientSecret = () => (process.env.GOOGLE_SEARCH_CLIENT_SECRET || "").trim();
export const isSetUp = () => Boolean(clientId() && clientSecret());

const secretKey = () => createHash("sha256").update(`google-search-link:${clientSecret()}`).digest();

export function seal(text) {
  const iv = randomBytes(12);
  const cipher = createCipheriv("aes-256-gcm", secretKey(), iv);
  const sealed = Buffer.concat([cipher.update(text, "utf8"), cipher.final()]);
  return [iv, cipher.getAuthTag(), sealed].map((part) => part.toString("base64url")).join(".");
}

/** The text again, or null when it was sealed with another client secret. */
export function unseal(sealedText) {
  try {
    const [iv, tag, sealed] = String(sealedText).split(".").map((part) => Buffer.from(part, "base64url"));
    const decipher = createDecipheriv("aes-256-gcm", secretKey(), iv);
    decipher.setAuthTag(tag);
    return Buffer.concat([decipher.update(sealed), decipher.final()]).toString("utf8");
  } catch {
    return null;
  }
}

/** Google's own page, where the owner allows Praavyo to read the numbers. */
export function permissionUrl(state) {
  const query = new URLSearchParams({
    client_id: clientId(), redirect_uri: RETURN_URL, response_type: "code", scope: SCOPE,
    // Both are needed to be given a permission that lasts.
    access_type: "offline", prompt: "consent", state,
  });
  return `https://accounts.google.com/o/oauth2/v2/auth?${query}`;
}

async function askToken(fields) {
  const response = await fetch(TOKEN_URL, {
    method: "POST",
    body: new URLSearchParams({ client_id: clientId(), client_secret: clientSecret(), ...fields }),
    signal: AbortSignal.timeout(10000),
  });
  return { ok: response.ok, ...(await response.json().catch(() => ({}))) };
}

/** One question to Search Console. */
export async function askGoogle(accessToken, path, body) {
  const response = await fetch(`https://searchconsole.googleapis.com/${path}`, {
    method: body ? "POST" : "GET",
    headers: { Authorization: `Bearer ${accessToken}`, "Content-Type": "application/json" },
    body: body && JSON.stringify(body),
    signal: AbortSignal.timeout(20000),
  });
  const answer = await response.json().catch(() => ({}));
  if (response.ok) return answer;
  console.error("Search Console refused:", response.status, answer.error?.message);
  if (response.status === 429) throw new APIError("Google is asked too often right now. Try again later.", 503, "GOOGLE_BUSY");
  if (response.status === 403) throw new APIError("Google does not allow this. Check that the connected Google account still has praavyo.com in Search Console, and that the Search Console API is enabled.", 502, "GOOGLE_REFUSED");
  throw new APIError("Google did not answer. Try again in a minute.", 502, "GOOGLE_FAILED");
}

/** The site among those the Google account has: the whole domain first, then the www address. */
export function chooseSite(sites, host = new URL(SITE_URL).hostname.replace(/^www\./, "")) {
  const mine = (sites || []).filter(({ permissionLevel }) => permissionLevel !== "siteUnverifiedUser").map(({ siteUrl }) => siteUrl);
  return [`sc-domain:${host}`, `https://www.${host}/`, `https://${host}/`].find((site) => mine.includes(site)) || null;
}

/** Google sent the owner back with a code. Returns the problem's name, or null when connected. */
export async function connect(code, userId) {
  const token = await askToken({ grant_type: "authorization_code", code, redirect_uri: RETURN_URL });
  if (!token.ok || !token.access_token) {
    console.error("Google gave no permission:", token.error, token.error_description);
    return "failed";
  }
  if (!token.refresh_token || !String(token.scope).split(" ").includes(SCOPE)) return "unticked";
  const { siteEntry } = await askGoogle(token.access_token, "webmasters/v3/sites");
  const site = chooseSite(siteEntry);
  if (!site) return "no-site";
  await GoogleSearchLink.updateOne(
    { key: "praavyo" },
    { $set: { sealedToken: seal(token.refresh_token), site, connectedBy: userId } },
    { upsert: true }
  );
  return null;
}

let kept = null;

/**
 * `{ site, accessToken }`, or `{ state }`: "off" (no client ID on the server),
 * "connect" (never connected) or "expired" (Google no longer accepts it).
 */
export async function openLink() {
  if (!isSetUp()) return { state: "off" };
  const link = await GoogleSearchLink.findOne({ key: "praavyo" }).lean();
  if (!link) return { state: "connect" };
  if (kept?.sealedToken === link.sealedToken && kept.until > Date.now()) return { site: link.site, accessToken: kept.accessToken };
  const refreshToken = unseal(link.sealedToken);
  if (!refreshToken) return { state: "expired" };
  const token = await askToken({ grant_type: "refresh_token", refresh_token: refreshToken });
  if (token.error === "invalid_grant") return { state: "expired" };
  if (!token.ok) {
    console.error("Google gave no access:", token.error, token.error_description);
    throw new APIError("Google did not answer. Try again in a minute.", 502, "GOOGLE_FAILED");
  }
  kept = { sealedToken: link.sealedToken, accessToken: token.access_token, until: Date.now() + (token.expires_in - 120) * 1000 };
  return { site: link.site, accessToken: token.access_token };
}

/** Forgets the permission here and at Google. */
export async function disconnect() {
  const link = await GoogleSearchLink.findOneAndDelete({ key: "praavyo" }).lean();
  kept = null;
  const token = link && unseal(link.sealedToken);
  if (token) await fetch("https://oauth2.googleapis.com/revoke", { method: "POST", body: new URLSearchParams({ token }), signal: AbortSignal.timeout(10000) }).catch(() => {});
}
