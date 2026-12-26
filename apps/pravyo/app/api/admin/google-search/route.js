import { defineRoute } from "@/lib/infrastructure/routeHandler";
import { disconnect } from "@/lib/googleSearch/googleLink";
import { searchNumbers } from "@/lib/googleSearch/searchNumbers";

export const dynamic = "force-dynamic";
export const maxDuration = 30;

/** Super Admin. GET ?range=week|month|quarter: Praavyo's numbers in Google Search. */
export const GET = defineRoute(
  { roles: ["SUPER_ADMIN"], errorMessage: "Could not load the numbers from Google." },
  async ({ request }) => Response.json(await searchNumbers(new URL(request.url).searchParams.get("range")))
);

/** Super Admin. DELETE: disconnect Google. */
export const DELETE = defineRoute(
  { roles: ["SUPER_ADMIN"], errorMessage: "Could not disconnect Google." },
  async () => {
    await disconnect();
    return Response.json({ message: "Google is disconnected." });
  }
);
