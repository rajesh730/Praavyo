import { randomBytes } from "node:crypto";
import { NextResponse } from "next/server";
import { defineRoute } from "@/lib/infrastructure/routeHandler";
import { isSetUp, permissionUrl, SITE_URL } from "@/lib/googleSearch/googleLink";

export const dynamic = "force-dynamic";

/** Super Admin. Sends the owner to Google; `callback` checks the same random number comes back. */
export const GET = defineRoute({ roles: ["SUPER_ADMIN"], connect: false }, async () => {
  if (!isSetUp()) return NextResponse.redirect(`${SITE_URL}/admin/google-search`);
  const state = randomBytes(24).toString("hex");
  const response = NextResponse.redirect(permissionUrl(state));
  response.cookies.set("google-search-state", state, { httpOnly: true, sameSite: "lax", secure: SITE_URL.startsWith("https:"), path: "/api/admin/google-search", maxAge: 600 });
  return response;
});
