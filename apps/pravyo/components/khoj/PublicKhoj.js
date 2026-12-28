"use client";

import Link from "next/link";
import { useSession } from "next-auth/react";
import { ArrowLeft } from "lucide-react";
import KhojFeed from "@/components/khoj/KhojFeed";
import PublicShareButton from "@/components/public/PublicShareButton";
import { KHOJ_PATH, STUDENT_KHOJ_PATH } from "@/lib/khoj/khoj";

/** The camp for everyone: one link for students, families and visitors. */
export default function PublicKhoj() {
  const { data: session, status } = useSession();
  const role = session?.user?.role;
  return (
    <main className="min-h-dvh bg-surface-2 px-4 py-4 text-ink sm:py-6">
      <div className="mx-auto mb-3 flex max-w-2xl items-center justify-between gap-3">
        <Link href="/" className="inline-flex min-h-10 items-center gap-2 text-sm font-semibold text-brand-strong"><ArrowLeft aria-hidden /> Praavyo</Link>
        <PublicShareButton href={KHOJ_PATH} className="btn btn-secondary btn-sm" />
      </div>
      <KhojFeed>
        {role === "STUDENT" && <Link href={STUDENT_KHOJ_PATH} className="btn btn-primary w-full">Save a word</Link>}
        {status === "unauthenticated" && (
          <div className="grid gap-2 sm:grid-cols-2">
            <Link href="/student/login?next=khoj" className="btn btn-primary w-full">Sign in and save a word</Link>
            <Link href="/student/register" className="btn btn-secondary w-full">Join Praavyo</Link>
          </div>
        )}
      </KhojFeed>
    </main>
  );
}
