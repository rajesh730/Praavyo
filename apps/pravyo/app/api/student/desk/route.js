import { after } from "next/server";
import { alertDeskReaders } from "@/lib/desk/deskAlert";
import { deskPosts } from "@/lib/desk/desk";
import { successResponse } from "@/lib/infrastructure/apiResponse";
import { defineRoute } from "@/lib/infrastructure/routeHandler";

export const dynamic = "force-dynamic";

/** GET: the Praavyo Desk posts of the last days. The same for every student. */
export const GET = defineRoute({ roles: ["STUDENT"], errorMessage: "Could not load the posts" }, async ({ session }) => {
  // In case the daily job has not run: the first reader of the day sets it off.
  after(() => alertDeskReaders({ reader: session.user.id }));
  return successResponse(200, "Loaded", { posts: await deskPosts() });
});
