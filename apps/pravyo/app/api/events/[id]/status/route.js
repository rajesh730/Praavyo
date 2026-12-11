import { NextResponse } from "next/server";
import { requireApiSession } from "@/lib/authz";
import connectDB from "@/lib/db";
import Event from "@/models/Event";
import { runAfterResponse } from "@/lib/afterResponse";
import { notifyOrganizerEventUpdate, syncEventSchoolInvitations } from "@/lib/eventInvitations";
import { publishEventRealtimeUpdate } from "@/lib/eventRealtime";
import { ensureEventNotice } from "@/lib/eventNotices";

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
    const { status } = await req.json().catch(() => ({}));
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

    event.status = status;
    if (event.eventScope === "PLATFORM") {
      event.visibility = status === "APPROVED" && event.ownerType !== "ORGANIZER" ? "PUBLIC" : "INVITED";
      if (status !== "APPROVED") event.featuredOnLanding = false;
    }
    await event.save();

    if (event.eventScope === "PLATFORM" && role === "SUPER_ADMIN") {
      await syncEventSchoolInvitations(event._id, { createdBy: session.user.id });
      if (event.ownerType === "ORGANIZER" && ["APPROVED", "REJECTED"].includes(status)) {
        runAfterResponse(() =>
          notifyOrganizerEventUpdate(event, {
            kind: status === "APPROVED" ? "REVIEW_APPROVED" : "REVIEW_REJECTED",
          })
        );
      }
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
    console.error("Error updating event status:", error);
    return NextResponse.json({ error: "Internal Server Error" }, { status: 500 });
  }
}
