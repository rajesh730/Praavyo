import { after } from "next/server";
import { APIError, successResponse } from "@/lib/infrastructure/apiResponse";
import { defineRoute } from "@/lib/infrastructure/routeHandler";
import { adminKhoj, endPause, keepWord, removeWord, restoreWord, switchCamp, tellStudents } from "@/lib/khoj/words";

export const dynamic = "force-dynamic";
// The first start writes to every student.
export const maxDuration = 60;

const load = (request) => {
  const { searchParams } = new URL(request.url);
  return adminKhoj({ view: searchParams.get("view") || "new", page: Math.max(1, Number.parseInt(searchParams.get("page"), 10) || 1) });
};

export const GET = defineRoute({ roles: ["SUPER_ADMIN"], errorMessage: "Could not load Khoj" }, async ({ request }) => successResponse(200, "Loaded", await load(request)));

const ACTIONS = {
  start: async () => { if (await switchCamp(true)) after(tellStudents); return "The camp is open"; },
  stop: async () => { await switchCamp(false); return "The camp is closed. Every word stays."; },
  remove: async ({ id, reason }) => { await removeWord(id, reason); return "Removed, and the student was told why"; },
  restore: async ({ id }) => { await restoreWord(id); return "The word is back"; },
  keep: async ({ id }) => { await keepWord(id); return "Kept"; },
  endPause: async ({ id }) => { await endPause(id); return "They can post again"; },
};

export const POST = defineRoute({ roles: ["SUPER_ADMIN"], errorMessage: "Could not change Khoj" }, async ({ request }) => {
  const input = (await request.json().catch(() => null)) || {};
  if (!Object.hasOwn(ACTIONS, input.action)) throw new APIError("Unknown action", 400, "BAD_ACTION");
  const message = await ACTIONS[input.action](input);
  return successResponse(200, message, await load(request));
});
