import Achievement from "@/models/Achievement";
import KhojWord from "@/models/KhojWord";
import SchoolMagazineArticle from "@/models/SchoolMagazineArticle";
import PortfolioEntry from "@pravyo/db/models/PortfolioEntry";
import "@/models/Event";
import { isPrize, isResultOut } from "@/lib/events/certificates";
import { CAMP } from "@/lib/khoj/khoj";
import { addUp } from "@/lib/points/points";

/** One student's points now: { total, parts: [{ id, count, points }] }. */
export async function studentPoints(studentId) {
  const [words, writing, records, portfolio] = await Promise.all([
    KhojWord.countDocuments({ camp: CAMP, removedAt: null, student: studentId }),
    SchoolMagazineArticle.countDocuments({ authorStudent: studentId, isDeleted: { $ne: true }, $or: [{ isPublished: true }, { status: "APPROVED" }] }),
    Achievement.find({ student: studentId })
      .select("placement event certificateUrl certificateIssuedAt certificateRevokedAt certificateState")
      .populate("event", "resultsPublished")
      .lean(),
    // A Praavyo certificate put in the portfolio already counts as its event.
    PortfolioEntry.countDocuments({ student: studentId, ownerType: "STUDENT", isDeleted: { $ne: true }, certificate: null, "verification.status": "VERIFIED" }),
  ]);
  const out = records.filter(isResultOut);
  return addUp({ words, writing, events: out.length, prizes: out.filter(isPrize).length, portfolio });
}
