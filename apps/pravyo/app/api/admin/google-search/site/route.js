import sitemap from "@/app/sitemap";
import { defineRoute } from "@/lib/infrastructure/routeHandler";
import { checkSite } from "@/lib/googleSearch/searchPages";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

const urls = async () => (await sitemap()).map(({ url }) => url);

/** Super Admin. GET: the checks of the whole site, done now. */
export const GET = defineRoute(
  { roles: ["SUPER_ADMIN"], errorMessage: "Could not check the site." },
  async () => Response.json(await checkSite(await urls()))
);
