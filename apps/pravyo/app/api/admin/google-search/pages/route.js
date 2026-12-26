import sitemap from "@/app/sitemap";
import { defineRoute } from "@/lib/infrastructure/routeHandler";
import { validationError } from "@/lib/infrastructure/apiResponse";
import { openLink } from "@/lib/googleSearch/googleLink";
import { pageInGoogle } from "@/lib/googleSearch/searchNumbers";

export const dynamic = "force-dynamic";
export const maxDuration = 30;

/** Super Admin. GET: every page of the sitemap. GET ?page=<address>: whether Google has that one. */
export const GET = defineRoute(
  { roles: ["SUPER_ADMIN"], errorMessage: "Could not ask Google about the pages." },
  async ({ request }) => {
    const page = new URL(request.url).searchParams.get("page");
    if (!page) {
      const { state } = await openLink();
      return Response.json(state ? { state } : { state: "ready", pages: (await sitemap()).map(({ url }) => url) });
    }
    const site = new URL(process.env.NEXT_PUBLIC_SITE_URL || "https://www.praavyo.com");
    if (!URL.canParse(page) || new URL(page).origin !== site.origin) return validationError("Choose a page of Praavyo.");
    return Response.json(await pageInGoogle(page));
  }
);
