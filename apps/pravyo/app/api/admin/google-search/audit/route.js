import sitemap from "@/app/sitemap";
import { auditPage } from "@/lib/googleSearch/pageAudit";
import { defineRoute } from "@/lib/infrastructure/routeHandler";

export const dynamic = "force-dynamic";
export const maxDuration = 30;

const EACH_TIME = 10;

async function readPage(url) {
  const began = Date.now();
  try {
    const response = await fetch(url, { cache: "no-store", redirect: "manual", signal: AbortSignal.timeout(12000) });
    const html = await response.text();
    return auditPage({ url, status: response.status, ms: Date.now() - began, html });
  } catch {
    return auditPage({ url, status: 0, ms: Date.now() - began, html: "" });
  }
}

/** Super Admin. GET ?from=0: checks the next pages of the sitemap, as a visitor who is not signed in. */
export const GET = defineRoute(
  { roles: ["SUPER_ADMIN"], errorMessage: "Could not check the pages." },
  async ({ request }) => {
    const from = Math.max(0, Number.parseInt(new URL(request.url).searchParams.get("from"), 10) || 0);
    const all = (await sitemap()).map(({ url }) => url);
    return Response.json({ total: all.length, pages: await Promise.all(all.slice(from, from + EACH_TIME).map(readPage)) });
  }
);
