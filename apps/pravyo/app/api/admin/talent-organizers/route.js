import { after } from "next/server";
import bcrypt from "bcryptjs";
import { defineRoute } from "@/lib/infrastructure/routeHandler";
import { successResponse, APIError } from "@/lib/infrastructure/apiResponse";
import { sendOrganizerDecisionEmail } from "@/lib/infrastructure/emailService";
import User from "@/models/User";
import { DEFAULT_ORGANIZER_PASSWORD } from "@/lib/auth/passwordGenerator";

export const dynamic = "force-dynamic";

function safe(row) {
  return { id: String(row._id), name: row.name || "", email: row.email, phone: row.phone || "", organizationName: row.organizationName || "", organizationType: row.organizationType || "", province: row.province || "", district: row.district || "", municipality: row.municipality || "", website: row.website || "", status: row.status, hidden: Boolean(row.organizationHidden), createdAt: row.createdAt };
}

export const GET = defineRoute({ roles: ["SUPER_ADMIN"], errorMessage: "Failed to load talent organisers" }, async () => {
  const rows = await User.find({ role: "ORGANIZER" }).select("name email phone organizationName organizationType province district municipality website status organizationHidden createdAt").sort({ createdAt: -1 }).lean();
  return successResponse(200, "Talent organisers loaded", { organisers: rows.map(safe) });
});

export const POST = defineRoute({ roles: ["SUPER_ADMIN"], errorMessage: "Failed to create talent organiser" }, async ({ request }) => {
  const body = await request.json().catch(() => null);
  const name = String(body?.name || "").replace(/\s+/g, " ").trim().slice(0, 120);
  const organizationName = String(body?.organizationName || "").replace(/\s+/g, " ").trim().slice(0, 160);
  const organizationType = String(body?.organizationType || "").replace(/\s+/g, " ").trim().slice(0, 80);
  const email = String(body?.email || "").trim().toLowerCase();
  const phone = String(body?.phone || "").replace(/\s+/g, " ").trim().slice(0, 40);
  const province = String(body?.province || "").replace(/\s+/g, " ").trim().slice(0, 120);
  const district = String(body?.district || "").replace(/\s+/g, " ").trim().slice(0, 120);
  const municipality = String(body?.municipality || "").replace(/\s+/g, " ").trim().slice(0, 120);
  const website = String(body?.website || "").trim().slice(0, 300);
  if (!name || !organizationName || !phone || !/^\S+@\S+\.\S+$/.test(email)) {
    throw new APIError("Provide the contact name, organisation, phone number, and valid email", 400, "VALIDATION_ERROR");
  }
  if (await User.exists({ email })) throw new APIError("A user with this email already exists", 409, "DUPLICATE_EMAIL");
  const row = await User.create({ name, email, phone, province, district, municipality, website, password: await bcrypt.hash(DEFAULT_ORGANIZER_PASSWORD, 10), role: "ORGANIZER", status: "APPROVED", mustChangePassword: true, organizationName, organizationType });
  after(() => sendOrganizerDecisionEmail({ to: email, name, organizationName, approved: true }));
  return successResponse(201, "Talent organiser created with the default password", { organiser: safe(row), credentials: { password: DEFAULT_ORGANIZER_PASSWORD } });
});

