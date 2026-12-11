import bcrypt from "bcryptjs";
import { defineRoute } from "@/lib/routeHandler";
import { successResponse, APIError } from "@/lib/apiResponse";
import User from "@/models/User";

export const dynamic = "force-dynamic";

function safe(row) {
  return { id: String(row._id), name: row.name || "", email: row.email, organizationName: row.organizationName || "", organizationType: row.organizationType || "", status: row.status, createdAt: row.createdAt };
}

export const GET = defineRoute({ roles: ["SUPER_ADMIN"], errorMessage: "Failed to load talent organisers" }, async () => {
  const rows = await User.find({ role: "ORGANIZER" }).select("name email organizationName organizationType status createdAt").sort({ createdAt: -1 }).lean();
  return successResponse(200, "Talent organisers loaded", { organisers: rows.map(safe) });
});

export const POST = defineRoute({ roles: ["SUPER_ADMIN"], errorMessage: "Failed to create talent organiser" }, async ({ request }) => {
  const body = await request.json().catch(() => null);
  const name = String(body?.name || "").replace(/\s+/g, " ").trim().slice(0, 120);
  const organizationName = String(body?.organizationName || "").replace(/\s+/g, " ").trim().slice(0, 160);
  const organizationType = String(body?.organizationType || "").replace(/\s+/g, " ").trim().slice(0, 80);
  const email = String(body?.email || "").trim().toLowerCase();
  const password = String(body?.password || "");
  if (!name || !organizationName || !/^\S+@\S+\.\S+$/.test(email) || !/^(?=.*[A-Za-z])(?=.*\d).{8,}$/.test(password)) {
    throw new APIError("Provide a name, organisation, valid email, and password with at least 8 characters, a letter, and a number", 400, "VALIDATION_ERROR");
  }
  if (await User.exists({ email })) throw new APIError("A user with this email already exists", 409, "DUPLICATE_EMAIL");
  const row = await User.create({ name, email, password: await bcrypt.hash(password, 10), role: "ORGANIZER", status: "APPROVED", organizationName, organizationType });
  return successResponse(201, "Talent organiser created", { organiser: safe(row) });
});

