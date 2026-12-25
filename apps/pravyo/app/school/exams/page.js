import Link from "next/link";
import { ChevronRight, ClipboardCheck, FileSpreadsheet } from "lucide-react";
import DashboardLayout from "@/components/layout/DashboardLayout";
import PageHeader from "@/components/ui/PageHeader";

export const dynamic = "force-dynamic";

/**
 * Schools can open CAS and Internal Exam workspaces from this chooser.
 */
const OPTIONS = [
  {
    href: "/school/cas/assessment",
    icon: ClipboardCheck,
    title: "CAS",
    grades: "Grades 1–5",
  },
  {
    href: "/school/internal-exam/marks",
    icon: FileSpreadsheet,
    title: "Internal Exam",
    grades: "Grades 1–10",
  },
];

export default function ExamsPage() {
  return (
    <DashboardLayout>
      <PageHeader
        title="Exams"
      />
      <div className="grid gap-4 md:grid-cols-2">
        {OPTIONS.map(({ href, icon: Icon, title, grades }) => (
          <Link key={href} href={href} className="card group flex items-center gap-4 p-5 transition hover:border-brand">
            <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-card bg-brand-soft text-brand">
              <Icon aria-hidden />
            </span>
            <span className="min-w-0 flex-1">
              <span className="block text-lg font-semibold text-ink group-hover:text-brand">{title}</span>
              <span className="block text-sm text-muted">{grades}</span>
            </span>
            <ChevronRight aria-hidden className="shrink-0 text-muted" />
          </Link>
        ))}
      </div>
    </DashboardLayout>
  );
}
