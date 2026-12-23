import { defineRoute } from "@/lib/infrastructure/routeHandler";
import { successResponse } from "@/lib/infrastructure/apiResponse";
import { getOwnPhoto, removeOwnPhoto, sendOwnPhoto } from "@/lib/students/studentPhotos";

export const dynamic = "force-dynamic";
const route = (errorMessage, handler) => defineRoute({ roles: ["STUDENT"], errorMessage }, handler);

/** The signed-in student's own photo, and the one waiting for approval. */
export const GET = route("Could not load your photo", async ({ session }) =>
  successResponse(200, "Loaded", { photo: await getOwnPhoto(session) }));

/** POST { assetId }: send an uploaded PROFILE_PHOTO for approval. */
export const POST = route("Could not send your photo", async ({ request, session }) => {
  const body = await request.json().catch(() => null);
  return successResponse(200, "Photo sent for approval.", { photo: await sendOwnPhoto(session, body?.assetId) });
});

export const DELETE = route("Could not remove your photo", async ({ session }) =>
  successResponse(200, "Photo removed.", { photo: await removeOwnPhoto(session) }));
