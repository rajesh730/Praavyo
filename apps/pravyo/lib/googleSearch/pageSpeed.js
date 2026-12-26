import { APIError } from "@/lib/infrastructure/apiResponse";

const key = () => (process.env.PAGESPEED_API_KEY || "").trim();
export const canMeasure = () => Boolean(key());

const SCORES = { performance: "Speed", accessibility: "Easy for everyone", "best-practices": "Good quality", seo: "Ready for Google" };
const TIMES = { "largest-contentful-paint": "Main content shows", "total-blocking-time": "Does not react for", "cumulative-layout-shift": "Things jump about", "speed-index": "Looks finished" };
const REAL = { LARGEST_CONTENTFUL_PAINT_MS: ["Main content shows", (value) => `${(value / 1000).toFixed(1)} s`], INTERACTION_TO_NEXT_PAINT: ["Answers a tap", (value) => `${value} ms`], CUMULATIVE_LAYOUT_SHIFT_SCORE: ["Things jump about", (value) => (value / 100).toFixed(2)] };
const STATE = { FAST: "good", AVERAGE: "middle", SLOW: "poor" };
const stateOf = (score) => (score >= 0.9 ? "good" : score >= 0.5 ? "middle" : "poor");

/** What the screen shows of Google's long answer. */
export function readSpeed({ lighthouseResult: { categories, audits }, loadingExperience = {} }) {
  const rest = Object.values(audits)
    .filter(({ id, score, scoreDisplayMode }) => !TIMES[id] && score !== null && score < 0.9 && ["metricSavings", "numeric", "binary"].includes(scoreDisplayMode))
    .sort((a, b) => a.score - b.score);
  return {
    scores: Object.entries(SCORES).map(([id, name]) => ({ name, value: Math.round((categories[id]?.score || 0) * 100), state: stateOf(categories[id]?.score || 0) })),
    times: Object.entries(TIMES).filter(([id]) => audits[id]).map(([id, name]) => ({ name, value: audits[id].displayValue || "–", state: stateOf(audits[id].score || 0) })),
    // Only for a site with enough visitors who use Chrome; `origin_fallback` is about the whole site.
    real: loadingExperience.origin_fallback ? [] : Object.entries(REAL).filter(([id]) => loadingExperience.metrics?.[id]).map(([id, [name, say]]) => ({ name, value: say(loadingExperience.metrics[id].percentile), state: STATE[loadingExperience.metrics[id].category] || "middle" })),
    improve: rest.slice(0, 8).map(({ title, displayValue = "" }) => ({ title, more: displayValue })),
  };
}

/** Google opens the page itself and measures it, which takes up to a minute. */
export async function measureSpeed(url, device) {
  const query = new URLSearchParams({ url, strategy: device === "computer" ? "desktop" : "mobile" });
  for (const category of Object.keys(SCORES)) query.append("category", category);
  const response = await fetch(`https://www.googleapis.com/pagespeedonline/v5/runPagespeed?${query}`, { headers: { "X-Goog-Api-Key": key() }, signal: AbortSignal.timeout(55000) }).catch(() => null);
  const answer = await response?.json().catch(() => null);
  if (response?.ok && answer?.lighthouseResult) return readSpeed(answer);
  console.error("PageSpeed refused:", response?.status, answer?.error?.message);
  if (response?.status === 429) throw new APIError("Google measures no more pages today. Try again tomorrow.", 503, "GOOGLE_BUSY");
  if (response?.status === 400 || response?.status === 403) throw new APIError("Google does not accept the key. Check PAGESPEED_API_KEY in Vercel, and that the PageSpeed Insights API is enabled.", 502, "GOOGLE_REFUSED");
  throw new APIError("Google could not measure the page. Try again in a minute.", 502, "GOOGLE_FAILED");
}
