import { portfolioKindLabel } from "@/lib/portfolio/portfolioKinds";

function monthYear(value) {
  if (!value) return "";
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? "" : date.toLocaleDateString("en", { month: "short", year: "numeric" });
}

const line = (parts) => parts.filter(Boolean).join("\u00a0· ");

/**
 * The portfolio or CV as it is downloaded. Every direct child is one block that
 * downloadA4Pages (packages/cas/lib/client/a4Pages.js) can move to the next A4
 * page, so keep the blocks flat. Sizes are in px: the PDF is the same from a
 * phone and a computer.
 */
export default function PortfolioSheet({ data, entries, mode }) {
  const { profile, schools, certificates } = data;
  return (
    <section id="portfolio-export-sheet" className="card bg-white p-5 text-ink sm:p-8">
      <div className="border-b border-line pb-[16px]">
        <p className="text-[12px] font-semibold text-muted">Praavyo {mode === "cv" ? "CV" : "Portfolio"}</p>
        <h2 className="mt-[4px] text-[30px] font-semibold leading-tight">{profile.name}</h2>
        {profile.subject && <p className="mt-[4px] text-[14px] text-muted">{profile.subject}</p>}
        {profile.qualification && <p className="text-[14px] text-muted">{profile.qualification}</p>}
      </div>

      {schools.length > 0 && <Heading>Experience and school history</Heading>}
      {schools.map((school, index) => (
        <Row key={`${school.school}-${index}`} title={school.school} details={line([school.designation, school.employmentType, school.grade, school.academicYear, monthYear(school.joinedAt)])} />
      ))}

      {certificates.length > 0 && <Heading>Training certificates</Heading>}
      {certificates.map((certificate) => (
        <Row key={`${certificate.title}-${certificate.code}`} title={certificate.title} details={line([certificate.school, certificate.duration, monthYear(certificate.trainedOn)])} />
      ))}

      <Heading>Selected portfolio entries</Heading>
      {entries.length === 0 && <p className="mt-[8px] text-[14px] text-muted">No entries selected.</p>}
      {entries.map((entry) => (
        <div key={entry.id} className="mt-[12px] border-l-2 border-brand pl-[12px]">
          <p className="text-[16px] font-semibold">{entry.title}</p>
          <p className="text-[14px] text-muted">{line([portfolioKindLabel(entry), entry.organisation, monthYear(entry.startDate), entry.trust === "VERIFIED" ? "Verified" : "Self-added"])}</p>
          {entry.description && <p data-a4-text className="mt-[4px] whitespace-pre-line text-[14px]">{entry.description}</p>}
          {entry.skills.length > 0 && <p className="mt-[4px] text-[12px] text-muted">Skills: {entry.skills.join(", ")}</p>}
        </div>
      ))}

      <p className="mt-[20px] border-t border-line pt-[12px] text-[12px] text-muted">Generated from Praavyo. Self-added and verified entries are labelled honestly.</p>
    </section>
  );
}

function Heading({ children }) {
  return <h3 data-a4-keep="" className="mt-[20px] text-[18px] font-semibold">{children}</h3>;
}

function Row({ title, details }) {
  return <p className="mt-[8px] text-[14px]"><strong>{title}</strong>{details && <span className="text-muted"> — {details}</span>}</p>;
}
