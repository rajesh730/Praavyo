import AppDate from "@/components/common/AppDate";

const some = (count, one, many = `${one}s`) => (count > 0 ? `${count} ${count === 1 ? one : many}` : "");

function Part({ title, children }) {
  return (
    <section className="border-t border-line pt-3">
      <h2 className="text-sm font-semibold text-muted">{title}</h2>
      {children}
    </section>
  );
}

/**
 * The page a school sends home on paper: what the child did this year, and a
 * notice that needs an answer. A sheet in a school bag is read by whoever
 * picks it up, so it has no Parent ID, phone number or other guardian.
 */
export default function ParentSummarySheet({ summary: { child, counts, recentAchievement, recentWritings, importantNotice } }) {
  const done = [some(counts.achievements, "achievement"), some(counts.writings, "piece of writing", "pieces of writing"), some(counts.events, "event")].filter(Boolean).join("\u00a0· ");
  return (
    <article className="card mx-auto max-w-2xl space-y-4 p-5 print:max-w-none print:border-0 print:p-0">
      <header>
        <p className="text-sm text-muted">{child.schoolName}</p>
        <h1 className="text-xl font-semibold text-ink">{child.name}</h1>
        <p className="text-sm text-muted">{child.grade}</p>
      </header>
      <p className="font-semibold text-ink">{done || "Nothing recorded yet this year"}</p>
      {recentAchievement && (
        <Part title="Latest achievement">
          <p className="font-semibold text-ink">{recentAchievement.title}</p>
          <p className="text-sm text-muted">{recentAchievement.eventTitle && `${recentAchievement.eventTitle}\u00a0· `}<AppDate value={recentAchievement.date} /></p>
        </Part>
      )}
      {recentWritings.length > 0 && (
        <Part title="Latest writing">
          {recentWritings.map((writing) => (
            <p key={`${writing.title}-${writing.date}`} className="text-ink">{writing.title} <span className="text-sm text-muted">· <AppDate value={writing.date} /></span></p>
          ))}
        </Part>
      )}
      {importantNotice && (
        <Part title="Please read">
          <p className="font-semibold text-ink">{importantNotice.title}</p>
          <p className="whitespace-pre-line text-ink">{importantNotice.preview}</p>
          {(importantNotice.requiresConsent || importantNotice.actionDeadline) && (
            <p className="mt-1 font-semibold text-ink">
              Please answer the school{importantNotice.actionDeadline && <> by <AppDate value={importantNotice.actionDeadline} /></>}.
            </p>
          )}
        </Part>
      )}
      <footer className="border-t border-line pt-3 text-sm text-muted">
        <p>See everything in Praavyo. If you have no Parent Card, ask the school office.</p>
        <p lang="ne">सबै विवरण Praavyo मा हेर्न सकिन्छ। कार्ड छैन भने विद्यालयमा सम्पर्क गर्नुहोस्।</p>
      </footer>
    </article>
  );
}
