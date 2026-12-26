import sitemap from "@/app/sitemap";
import { defineRoute } from "@/lib/infrastructure/routeHandler";
import { checkSpeed } from "@/lib/googleSearch/searchPages";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

const urls = async () => (await sitemap()).map(({ url }) => url);

/** Super Admin. POST { url, device: "phone"|"computer" }: Google measures one page now. */
export const POST = defineRoute(
  { roles: ["SUPER_ADMIN"], errorMessage: "Could not measure the page." },
  async ({ request }) => {
    const { url, device } = (await request.json().catch(() => null)) || {};
    return Response.json(await checkSpeed(url, device, await urls()));
  }
);
