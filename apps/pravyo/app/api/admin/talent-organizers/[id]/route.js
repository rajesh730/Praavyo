import { revalidatePath } from "next/cache";
import mongoose from "mongoose";
import { defineRoute } from "@/lib/infrastructure/routeHandler";
import { APIError, successResponse } from "@/lib/infrastructure/apiResponse";
import User from "@/models/User";
import Event from "@/models/Event";
import EventNotice from "@/models/EventNotice";
import EventRound from "@/models/EventRound";
import EventSchoolInvitation from "@/models/EventSchoolInvitation";
import Training from "@/models/Training";
import TalentDiscoveryRequest from "@pravyo/db/models/TalentDiscoveryRequest";
import TalentOpportunity from "@pravyo/db/models/TalentOpportunity";

export const dynamic = "force-dynamic";

const ORGANIZER_STATUSES = ["APPROVED", "UNSUBSCRIBED", "REJECTED"];

function clean(value, maxLength) {
  return String(value || "").replace(/\s+/g, " ").trim().slice(0, maxLength);
}

function safe(row) {
  return {
    id: String(row._id),
    name: row.name || "",
    email: row.email || "",
    phone: row.phone || "",
    organizationName: row.organizationName || "",
    organizationType: row.organizationType || "",
    province: row.province || "",
    district: row.district || "",
    municipality: row.municipality || "",
    website: row.website || "",
    status: row.status,
    hidden: Boolean(row.organizationHidden),
    createdAt: row.createdAt,
    updatedAt: row.updatedAt,
  };
}

async function findOrganizer(id) {
  if (!mongoose.Types.ObjectId.isValid(id)) {
    throw new APIError("Organiser not found", 404, "NOT_FOUND");
  }
  const organizer = await User.findOne({ _id: id, role: "ORGANIZER" });
  if (!organizer) throw new APIError("Organiser not found", 404, "NOT_FOUND");
  return organizer;
}

export const PATCH = defineRoute(
  { roles: ["SUPER_ADMIN"], errorMessage: "Failed to update organiser" },
  async ({ request, params }) => {
    const organizer = await findOrganizer(params.id);
    const body = await request.json().catch(() => null);
    const updates = {};

    const fields = {
      name: 120,
      organizationName: 160,
      organizationType: 80,
      phone: 40,
      province: 120,
      district: 120,
      municipality: 120,
      website: 300,
    };
    for (const [field, maxLength] of Object.entries(fields)) {
      if (Object.prototype.hasOwnProperty.call(body || {}, field)) {
        updates[field] = clean(body[field], maxLength);
      }
    }

    // Off or on the public pages. The account itself works as before.
    if (typeof body?.hidden === "boolean") updates.organizationHidden = body.hidden;

    const requestedStatus = body?.status === undefined ? undefined : String(body.status).toUpperCase();
    if (requestedStatus !== undefined) {
      if (!ORGANIZER_STATUSES.includes(requestedStatus)) {
        throw new APIError("Invalid organiser status", 400, "VALIDATION_ERROR");
      }
      updates.status = requestedStatus;
    }

    const resultingPhone = updates.phone === undefined ? String(organizer.phone || "").trim() : updates.phone;
    const onlyVisibility = Object.keys(updates).join() === "organizationHidden";
    if (!resultingPhone && !onlyVisibility && (requestedStatus === undefined || requestedStatus === "APPROVED")) {
      throw new APIError("A phone number is required before this organiser account can be activated or saved", 400, "ORGANIZER_PHONE_REQUIRED");
    }
    if (updates.name !== undefined && !updates.name) {
      throw new APIError("Contact name is required", 400, "VALIDATION_ERROR");
    }
    if (updates.organizationName !== undefined && !updates.organizationName) {
      throw new APIError("Organisation name is required", 400, "VALIDATION_ERROR");
    }
    if (!Object.keys(updates).length) {
      throw new APIError("Choose an organiser detail or status to update", 400, "VALIDATION_ERROR");
    }

    const statusChanged = updates.status !== undefined && updates.status !== organizer.status;
    const setUpdates = { ...updates };
    delete setUpdates.$inc;
    const updated = await User.findOneAndUpdate(
      { _id: organizer._id, role: "ORGANIZER" },
      statusChanged ? { $set: setUpdates, $inc: { authVersion: 1 } } : { $set: setUpdates },
      { new: true, runValidators: true }
    );
    if (statusChanged || updates.organizationHidden !== undefined) ["/", "/organisations", `/organisations/${params.id}`].forEach((path) => revalidatePath(path));
    return successResponse(200, "Organiser updated", { organiser: safe(updated) });
  }
);

export const DELETE = defineRoute(
  { roles: ["SUPER_ADMIN"], errorMessage: "Failed to delete organiser" },
  async ({ params }) => {
    const organizer = await findOrganizer(params.id);
    const organizerId = organizer._id;
    const [events, notices, rounds, invitations, trainings, talentRequests, talentOpportunities] = await Promise.all([
      Event.countDocuments({ $or: [{ createdBy: organizerId }, { ownerId: organizerId }] }),
      EventNotice.countDocuments({ createdBy: organizerId }),
      EventRound.countDocuments({ createdBy: organizerId }),
      EventSchoolInvitation.countDocuments({ createdBy: organizerId }),
      Training.countDocuments({ $or: [{ createdBy: organizerId }, { organizer: organizerId }] }),
      TalentDiscoveryRequest.countDocuments({ organizer: organizerId }),
      TalentOpportunity.countDocuments({ organizer: organizerId }),
    ]);

    const blockers = [
      ["events", events],
      ["event notices", notices],
      ["event rounds", rounds],
      ["school invitations", invitations],
      ["training records", trainings],
      ["talent discovery requests", talentRequests],
      ["talent opportunities", talentOpportunities],
    ].filter(([, count]) => count > 0);

    if (blockers.length) {
      throw new APIError(
        "This organiser has linked records (" +
          blockers.map(([label, count]) => count + " " + label).join(", ") +
          "). Deactivate the account instead so its history is preserved.",
        409,
        "ORGANIZER_HAS_LINKED_DATA"
      );
    }

    await User.deleteOne({ _id: organizerId, role: "ORGANIZER" });
    return successResponse(200, "Organiser deleted", { id: String(organizerId) });
  }
);
