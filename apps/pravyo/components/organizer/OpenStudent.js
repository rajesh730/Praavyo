import ContactParentButton from "@/components/public/ContactParentButton";

/** No school, and a public profile: open it, or call the parent. */
export default function OpenStudent({ student }) {
  return (
    <li className="p-4">
      <p className="font-semibold text-ink">{[student.name, student.grade].filter(Boolean).join(", ")}</p>
      <p className="text-sm text-muted">{student.talents.join(", ")}</p>
      <div className="mt-2 flex flex-wrap items-start gap-2">
        <a href={`/students/${student.id}`} target="_blank" rel="noopener noreferrer" className="btn btn-secondary btn-sm">See profile</a>
        <ContactParentButton studentId={student.id} />
      </div>
    </li>
  );
}
