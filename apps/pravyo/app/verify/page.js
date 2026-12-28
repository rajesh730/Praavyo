import Link from "next/link";
import connectDB from "@/lib/infrastructure/db";
import Achievement from "@/models/Achievement";
import { getActiveCertificateFilter } from "@/lib/events/certificates";
import { findCertificate as findKhojCertificate } from "@/lib/khoj/words";
import { formatPlacementLabel } from "@/lib/events/results";
import { findRetiredCertificateCode } from "@/lib/events/certificateRevocation";
import PublicSiteNav from "@/components/public/PublicSiteNav";
import AppDate from "@/components/common/AppDate";
import { ArrowRight as FaArrowRight, CircleCheck as FaCheckCircle, Shield as FaShieldAlt, CircleX as FaTimesCircle } from "lucide-react";
import "@/models/Event";
import "@/models/Student";
import "@/models/PerformanceProgram";
import "@/models/Training";
import { ORGANIZER_FIELDS, trainingHost } from "@/lib/trainings/trainingHost";

export const dynamic = "force-dynamic";

export const metadata = {
  title: "Verify a Certificate",
  description:
    "Confirm the authenticity of a Praavyo certificate using its certificate code.",
};

async function verifyCode(rawCode) {
  const code = String(rawCode || "").trim().toUpperCase();
  if (!code) return { state: "EMPTY" };

  await connectDB();

  const khoj = await findKhojCertificate(code);
  if (khoj) {
    return {
      state: "VALID",
      code,
      certificate: { recipient: khoj.name, placement: khoj.level, isTeam: false, event: `Praavyo Khoj: ${khoj.words} old words of Nepal`, school: "", issuedAt: khoj.issuedAt, certificateUrl: `/khoj/certificate/${code}` },
    };
  }

  const achievement = await Achievement.findOne({
    certificateCode: code,
    ...getActiveCertificateFilter(),
  })
    .select(
      "certificateCode certificateUrl certificateIssuedAt placement title recipientType teamName certificateRecipientName performanceTitle"
    )
    .populate("student", "name grade")
    .populate("school", "schoolName")
    .populate("event", "title date resultsPublished")
    .populate("program", "title certificatesPublishedAt")
    .populate({ path: "training", select: "title ownerType organizer", populate: { path: "organizer", select: ORGANIZER_FIELDS } })
    .lean();

  // A training certificate exists only once its host completed the school's
  // training, so its being active is enough.
  const published = achievement?.training
    ? true
    : achievement?.program
      ? Boolean(achievement.program.certificatesPublishedAt)
      : Boolean(achievement?.event?.resultsPublished);
  if (!achievement || !published) {
    // A code that was revoked or replaced says so, with the reason, instead
    // of reading like a typo (lib/certificateRevocation.js).
    const retired = await findRetiredCertificateCode(code);
    if (retired) {
      return {
        state: retired.kind === "REPLACED" ? "REPLACED" : "REVOKED",
        code,
        retired: {
          recipient: retired.recipientName || "",
          title: retired.title || "",
          reason: retired.reason || "",
          retiredAt: retired.retiredAt,
        },
      };
    }
    return { state: "INVALID", code };
  }

  const recipient =
    achievement.certificateRecipientName ||
    achievement.teamName ||
    achievement.student?.name ||
    "Recipient";

  return {
    state: "VALID",
    code,
    certificate: {
      recipient,
      placement: achievement.training
        ? `${trainingHost(achievement.training)}\u00a0· Training participant${String(achievement.recipientType).toUpperCase() === "TEACHER" ? "\u00a0· Teacher" : ""}`
        : achievement.program
          ? `Performer\u00a0· ${achievement.performanceTitle || "Performance"}`
          : formatPlacementLabel(achievement.placement),
      isTeam: String(achievement.recipientType || "STUDENT").toUpperCase() === "TEAM",
      event: achievement.training?.title || achievement.program?.title || achievement.event?.title || achievement.title || "Event",
      school: achievement.school ? achievement.school.schoolName || "School" : "",
      issuedAt: achievement.certificateIssuedAt,
      certificateUrl: achievement.certificateUrl || "",
    },
  };
}

function Field({ label, value }) {
  return (
    <div className="card p-3">
      <p className="text-2xs font-semibold text-muted">
        {label}
      </p>
      <p className="mt-1 text-sm font-semibold text-ink">{value || "—"}</p>
    </div>
  );
}

export default async function VerifyCertificatePage({ searchParams }) {
  const resolved = await searchParams;
  const code = resolved?.code || "";
  // `embed=1`: opened from a signed-in dashboard's viewer, which has its own
  // close button — the public site's navigation stays out of it.
  const isEmbedded = resolved?.embed === "1";
  const result = await verifyCode(code);

  return (
    <main className={`min-h-screen bg-surface-2 text-ink ${isEmbedded ? "pb-6" : "pb-24"}`}>
      {!isEmbedded && <PublicSiteNav active="home" />}

      <div className="mx-auto max-w-2xl px-4 py-6 sm:px-6">
        <div className="text-center">
          <span className="mx-auto flex h-14 w-14 items-center justify-center rounded-card bg-brand-soft text-2xl text-brand">
            <FaShieldAlt />
          </span>
          <h1 className="mt-4 text-3xl font-semibold text-ink">
            Verify a Certificate
          </h1>
          <p className="mx-auto mt-2 max-w-md text-sm leading-6 text-muted">
            Enter the certificate code (for example{" "}
            <span className="font-semibold text-ink">EGT-2026-BE3C57</span>) printed
            on the certificate to confirm it was issued and verified by Praavyo.
          </p>
        </div>

        {/* GET form — no client JS required */}
        <form action="/verify" method="get" className="mt-4 flex flex-col gap-3 sm:flex-row">
          {isEmbedded && <input type="hidden" name="embed" value="1" />}
          <input
            type="text"
            name="code"
            defaultValue={code}
            placeholder="Enter certificate code"
            autoComplete="off"
            className="input flex-1"
          />
          <button
            type="submit"
            className="btn btn-primary inline-flex items-center justify-center gap-2 transition-colors"
          >
            Verify
          </button>
        </form>

        {result.state === "VALID" && (
          <section className="card mt-4 overflow-hidden">
            <div className="flex items-center gap-3 border-b border-success-line bg-success-soft px-5 py-4">
              <FaCheckCircle className="text-xl text-success" />
              <div>
                <p className="text-sm font-semibold text-success">
                  Verified certificate
                </p>
                <p className="text-xs font-semibold text-success">
                  Code {result.code} is authentic and was issued by Praavyo.
                </p>
              </div>
            </div>
            <div className="grid gap-3 p-4 sm:grid-cols-2">
              <Field
                label={result.certificate.isTeam ? "Team" : "Recipient"}
                value={result.certificate.recipient}
              />
              <Field label="Position" value={result.certificate.placement} />
              <Field label="Event" value={result.certificate.event} />
              {result.certificate.school && <Field label="School" value={result.certificate.school} />}
              <Field label="Issued On" value={<AppDate value={result.certificate.issuedAt} />} />
              <Field label="Certificate Code" value={result.code} />
            </div>
            {result.certificate.certificateUrl && (
              <div className="border-t border-line px-5 py-4">
                <Link
                  href={
                    isEmbedded
                      ? `${result.certificate.certificateUrl}${result.certificate.certificateUrl.includes("?") ? "&" : "?"}embed=1`
                      : result.certificate.certificateUrl
                  }
                  className="inline-flex items-center gap-2 text-sm font-semibold text-brand"
                >
                  View the certificate
                  <FaArrowRight />
                </Link>
              </div>
            )}
          </section>
        )}

        {(result.state === "REVOKED" || result.state === "REPLACED") && (
          <section className="mt-4 rounded-card border border-danger-line bg-danger-soft p-4">
            <div className="flex items-start gap-3">
              <FaTimesCircle className="mt-0.5 text-xl text-danger" />
              <div>
                <p className="text-sm font-semibold text-danger">
                  {result.state === "REPLACED" ? "This certificate was replaced" : "This certificate was revoked"}
                </p>
                <p className="mt-1 text-sm leading-6 text-danger">
                  {result.state === "REPLACED"
                    ? <>Code <span className="font-semibold">{result.code}</span> is no longer valid: a corrected certificate was issued under a new code. Ask the holder for the new certificate.</>
                    : <>Code <span className="font-semibold">{result.code}</span> is no longer valid. It was withdrawn by its issuer.</>}
                </p>
              </div>
            </div>
            <div className="mt-3 grid gap-3 sm:grid-cols-2">
              {result.retired.recipient && <Field label="Was issued to" value={result.retired.recipient} />}
              {result.retired.title && <Field label="Certificate" value={result.retired.title} />}
              <Field label={result.state === "REPLACED" ? "Replaced on" : "Revoked on"} value={<AppDate value={result.retired.retiredAt} />} />
              {result.retired.reason && <Field label="Reason" value={result.retired.reason} />}
            </div>
          </section>
        )}

        {result.state === "INVALID" && (
          <section className="mt-4 flex items-start gap-3 rounded-card border border-danger-line bg-danger-soft p-4">
            <FaTimesCircle className="mt-0.5 text-xl text-danger" />
            <div>
              <p className="text-sm font-semibold text-danger">
                No verified certificate found
              </p>
              <p className="mt-1 text-sm leading-6 text-danger">
                We couldn&apos;t find an issued certificate for code{" "}
                <span className="font-semibold">{result.code}</span>. Check the code and
                try again — it may be mistyped, or the results may not be published
                yet.
              </p>
            </div>
          </section>
        )}
      </div>
    </main>
  );
}
