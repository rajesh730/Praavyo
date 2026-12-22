import { NextResponse } from "next/server";
import { requireApiSession } from "@/lib/auth/authz";
import connectDB from "@/lib/infrastructure/db";
import Event from "@/models/Event";
import { APIError } from "@/lib/infrastructure/apiResponse";
import { decideReview } from "@/lib/talent/organizerReviews";
import { syncEventSchoolInvitations } from "@/lib/events/eventInvitations";
import { publishEventRealtimeUpdate } from "@/lib/events/eventRealtime";
import { ensureEventNotice } from "@/lib/events/eventNotices";

export async function PUT(req, { params }) {
  try {
    const { session, error: authError } = await requireApiSession();
    if (authError) return authError;
    if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

    const role = session.user.role;
    if (!["SCHOOL_ADMIN", "SUPER_ADMIN"].includes(role)) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }

    const { id } = await params;
    const { status, reason } = await req.json().catch(() => ({}));
    if (!["PENDING", "APPROVED", "REJECTED"].includes(status)) {
      return NextResponse.json({ error: "Invalid status" }, { status: 400 });
    }

    await connectDB();
    const event = await Event.findById(id);
    if (!event) return NextResponse.json({ error: "Event not found" }, { status: 404 });

    if (event.eventScope === "PLATFORM") {
      if (role !== "SUPER_ADMIN") {
        return NextResponse.json({ error: "Only Praavyo admin can review platform events" }, { status: 403 });
      }
    } else if (role !== "SUPER_ADMIN" && String(event.school) !== String(session.user.id)) {
      return NextResponse.json({ error: "You cannot update this school event" }, { status: 403 });
    }

    // An organisation's event is decided once, through the shared review gate.
    if (event.ownerType === "ORGANIZER") {
      if (status === "PENDING") {
        return NextResponse.json({ error: "Approve or reject this event" }, { status: 400 });
      }
      const decided = await decideReview({
        kind: "EVENT",
        id,
        decision: status === "APPROVED" ? "APPROVE" : "REJECT",
        reason,
        session,
        request: req,
      });
      return NextResponse.json(decided);
    }

    event.status = status;
    if (event.eventScope === "PLATFORM") {
      event.visibility = status === "APPROVED" ? "PUBLIC" : "INVITED";
      if (status !== "APPROVED") event.featuredOnLanding = false;
    }
    await event.save();

    if (event.eventScope === "PLATFORM" && role === "SUPER_ADMIN") {
      await syncEventSchoolInvitations(event._id, { createdBy: session.user.id });
    }

    if (event.eventScope === "SCHOOL" && status === "APPROVED") {
      await ensureEventNotice({
        event,
        schoolId: event.school,
        authorId: session.user.id,
        title: `New school event: ${event.title}`,
        content: "Your school has published a new event. Open Student Events to view the details and follow updates.",
      });
    }

    publishEventRealtimeUpdate("event-status-updated", { event });
    return NextResponse.json(event);
  } catch (error) {
    if (error instanceof APIError) return NextResponse.json({ error: error.message }, { status: error.status });
    console.error("Error updating event status:", error);
    return NextResponse.json({ error: "Internal Server Error" }, { status: 500 });
  }
}
