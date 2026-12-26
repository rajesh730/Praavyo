import { getToken } from "next-auth/jwt";
import { applyRateLimit } from "@pravyo/auth/rateLimit";
import { requestIp } from "@pravyo/db/platformTracking";
import connectDB from "@/lib/infrastructure/db";
import { recordVisit, visitOf } from "@/lib/visits/recordVisit";

export const dynamic = "force-dynamic";

const done = () => new Response(null, { status: 204 });

/**
 * PUBLIC. The small signal an open screen sends every few minutes
 * (components/shared/VisitSignal.js). It always answers "nothing to say": a
 * visitor never notices when counting fails. Reads the sign-in cookie only, so
 * a signal costs one database write and no session check.
 */
export async function POST(request) {
  // A computer someone develops on uses the live database.
  if (process.env.NODE_ENV === "development") return done();
  try {
    const body = await request.json().catch(() => null);
    const token = await getToken({ req: request });
    const visit = visitOf({ body, token, userAgent: request.headers.get("user-agent") || "" });
    if (!visit) return done();
    if (!visit.account) {
      // Generous: a whole school can share one address.
      const { ok } = await applyRateLimit({ key: `visit:${requestIp(request)}`, windowMs: 5 * 60 * 1000, max: 400 });
      if (!ok) return done();
    }
    await connectDB();
    await recordVisit(visit);
  } catch (error) {
    console.error("[visits] not counted:", error?.message);
  }
  return done();
}
