import Link from "next/link";
import { notFound } from "next/navigation";
import connectDB from "@/lib/infrastructure/db";
import CertificatePrintActions from "@/components/certificates/CertificatePrintActions";
import CertificateSheet from "@/components/certificates/CertificateSheet";
import CertificateViewport from "@/components/certificates/CertificateViewport";
import { STUDENT_KHOJ_PATH } from "@/lib/khoj/khoj";
import { findCertificate } from "@/lib/khoj/words";

export const dynamic = "force-dynamic";
export const metadata = { title: "Praavyo Khoj certificate", robots: { index: false } };

/** Opened by its code, which cannot be guessed. */
export default async function KhojCertificatePage({ params }) {
  await connectDB();
  const found = await findCertificate((await params).code);
  if (!found) notFound();
  const certificate = { khoj: found, certificateRecipientName: found.name, certificateCode: found.code, certificateIssuedAt: found.issuedAt };
  return (
    <main className="certificate-print-page min-h-screen bg-surface-2 px-4 py-8 text-ink print:min-h-0 print:bg-surface print:p-0">
      <div className="mx-auto w-full max-w-[794px] print:max-w-none">
        <div className="mb-6 flex flex-wrap items-center justify-between gap-4 print:hidden">
          <Link href={`${STUDENT_KHOJ_PATH}?tab=mine`} className="text-sm font-semibold text-ink">← Back to Khoj</Link>
          <CertificatePrintActions fileName={`${found.name} - Praavyo Khoj`} />
        </div>
        <CertificateViewport><CertificateSheet achievement={certificate} /></CertificateViewport>
      </div>
    </main>
  );
}
