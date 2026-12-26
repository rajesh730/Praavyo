import { defineRoute } from "@/lib/infrastructure/routeHandler";
import { successResponse } from "@/lib/infrastructure/apiResponse";
import { getOwnPhoto, removeOwnPhoto, sendOwnPhoto } from "@/lib/students/studentPhotos";

export const dynamic = "force-dynamic";
const route = (errorMessage, handler) => defineRoute({ roles: ["STUDENT"], errorMessage }, handler);

/** The signed-in student's own photo, and the one waiting for approval. */
export const GET = route("Could not load your photo", async ({ session }) =>
  successResponse(200, "Loaded", { photo: await getOwnPhoto(session) }));

/** POST { assetId }: use an uploaded PROFILE_PHOTO. At a school it waits for approval. */
export const POST = route("Could not send your photo", async ({ request, session }) => {
  const body = await request.json().catch(() => null);
  const photo = await sendOwnPhoto(session, body?.assetId);
  return successResponse(200, photo.request ? "Photo sent for approval." : "Photo saved.", { photo });
});

export const DELETE = route("Could not remove your photo", async ({ session }) =>
  successResponse(200, "Photo removed.", { photo: await removeOwnPhoto(session) }));
