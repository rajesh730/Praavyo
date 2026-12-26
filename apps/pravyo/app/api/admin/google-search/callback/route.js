import { NextResponse } from "next/server";
import { defineRoute } from "@/lib/infrastructure/routeHandler";
import { connect, SITE_URL } from "@/lib/googleSearch/googleLink";

export const dynamic = "force-dynamic";

/** Super Admin. Google sends the owner back here (Authorized redirect URI in Google Cloud). */
export const GET = defineRoute({ roles: ["SUPER_ADMIN"] }, async ({ request, session }) => {
  const query = new URL(request.url).searchParams;
  const sent = request.headers.get("cookie")?.match(/(?:^|;\s*)google-search-state=([0-9a-f]+)/)?.[1];
  let problem = "failed";
  if (query.get("error")) problem = "refused";
  else if (sent && sent === query.get("state") && query.get("code")) {
    problem = await connect(query.get("code"), session.user.id).catch((error) => {
      console.error("Connecting Google Search failed:", error.message);
      return "failed";
    });
  }
  const response = NextResponse.redirect(`${SITE_URL}/admin/google-search${problem ? `?problem=${problem}` : ""}`);
  response.cookies.set("google-search-state", "", { path: "/api/admin/google-search", maxAge: 0 });
  return response;
});
