import sitemap from "@/app/sitemap";
import { defineRoute } from "@/lib/infrastructure/routeHandler";
import { checkPage, searchPages } from "@/lib/googleSearch/searchPages";

export const dynamic = "force-dynamic";
export const maxDuration = 40;

const urls = async () => (await sitemap()).map(({ url }) => url);

/** Super Admin. GET: every public page with its last check. */
export const GET = defineRoute(
  { roles: ["SUPER_ADMIN"], errorMessage: "Could not load the pages." },
  async () => Response.json(await searchPages(await urls()))
);

/** Super Admin. POST { url }: checks one page now, here and at Google. */
export const POST = defineRoute(
  { roles: ["SUPER_ADMIN"], errorMessage: "Could not check the page." },
  async ({ request }) => Response.json(await checkPage((await request.json().catch(() => null))?.url, await urls()))
);
