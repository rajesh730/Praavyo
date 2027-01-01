"use client";

import { useState } from "react";
import { ListFilter, Search } from "lucide-react";
import useIsPhone from "@pravyo/ui/useIsPhone";
import useShowMore from "@pravyo/ui/showMore";
import { DistrictSelect, ProvinceSelect } from "@/components/location/NepalLocationFields";
import { useNotification } from "@/components/notifications/NotificationSystem";
import OpenStudent from "@/components/organizer/OpenStudent";
import EmptyState from "@/components/shared/EmptyState";
import Modal from "@/components/shared/Modal";
import TalentPicker from "@/components/talent/TalentPicker";
import AlertBanner from "@/components/ui/AlertBanner";
import LoadingState from "@/components/ui/LoadingState";
import { buildGradeLabels } from "@/lib/academics/schoolGrades";
import { sendJson } from "@/lib/client/sendJson";
import useAnswer from "@/lib/client/useAnswer";
import useTalentCatalog from "@/lib/client/useTalentCatalog";
import { provinceOfDistrict } from "@/lib/location/nepalLocations";
import { plural } from "@/lib/shared/plural";

const EVERYONE = { category: "", item: "", province: "", district: "", grade: "" };
const listed = (...parts) => parts.filter(Boolean).join(", ");

function HiddenStudent({ match, onInvite }) {
  return (
    <li className="p-4">
      <p className="font-semibold text-ink">{listed("Student", match.gradeBand)}</p>
      {match.school && <p className="text-sm text-muted">{listed(match.school.name, match.school.district)}</p>}
      <div className="mt-2 flex flex-wrap gap-2">
        {(match.talentAreas || []).map((area) => (
          <button key={`${area.category}:${area.item}`} type="button" className="btn btn-secondary btn-sm" onClick={() => onInvite({ match, ...area })}>Invite for {area.item}</button>
        ))}
      </div>
    </li>
  );
}

/** Students without a school are named; the others stay hidden until they and their school say yes. */
export function TalentResults({ found, onInvite }) {
  const { matches = [], openStudents = [], total = 0 } = found;
  const [shown, more] = useShowMore([...openStudents.map((student) => ({ student })), ...matches.map((match) => ({ match }))]);
  if (shown.length === 0) return <div className="card"><EmptyState icon={Search} title="No student found" description="Try fewer filters." /></div>;
  return (
    <section aria-label="Students found" className="space-y-3">
      <p className="text-sm text-muted">
        <strong className="text-ink">{plural(total, "student")}</strong> {matches.length > 0 && "Names stay hidden until the school and the student agree."}
      </p>
      <ul className="card m-0 list-none divide-y divide-line overflow-hidden p-0">
        {shown.map(({ student, match }) => (student ? <OpenStudent key={student.id} student={student} /> : <HiddenStudent key={match.id} match={match} onInvite={onInvite} />))}
      </ul>
      {more}
    </section>
  );
}

export function InviteForm({ chosen, onClose }) {
  const say = useNotification();
  const [title, setTitle] = useState("");
  const [message, setMessage] = useState("");
  const [sending, setSending] = useState(false);
  const [error, setError] = useState("");
  const { match, category, item } = chosen;

  async function send(event) {
    event.preventDefault();
    setSending(true);
    setError("");
    try {
      await sendJson("POST", "/api/talent-discovery/requests", { profileId: match.id, category, item, opportunityTitle: title, message });
      say.success("Sent to Praavyo. Then the school and the student decide.");
      onClose();
    } catch (failure) {
      setError(failure.message);
      setSending(false);
    }
  }

  return (
    <Modal
      size="md"
      keepOpen
      title={`Invite for ${item}`}
      about={listed("Student", match.gradeBand, match.school?.name)}
      onClose={onClose}
      footer={<button type="submit" form="invite-student" disabled={sending} className="btn btn-primary max-sm:w-full">{sending ? "Sending…" : "Send for approval"}</button>}
    >
      <form id="invite-student" onSubmit={send} className="space-y-4">
        <div>
          <label htmlFor="invite-title" className="label">What are you offering?</label>
          <input id="invite-title" className="input w-full" maxLength={140} value={title} onChange={(event) => setTitle(event.target.value)} placeholder="Example: Singing audition" required autoFocus />
        </div>
        <div>
          <label htmlFor="invite-message" className="label">Message <span className="font-normal text-muted">(optional)</span></label>
          <textarea id="invite-message" className="input w-full" rows={3} maxLength={800} value={message} onChange={(event) => setMessage(event.target.value)} />
        </div>
        {error && <AlertBanner type="error" title="Not sent" message={error} />}
      </form>
    </Modal>
  );
}

/** Where an organisation looks for students: the talent first, then where and which grade. */
export default function FindTalent() {
  const isPhone = useIsPhone();
  const { categories } = useTalentCatalog();
  const [search, setSearch] = useState(EVERYONE);
  const [open, setOpen] = useState(false);
  const [inviting, setInviting] = useState(null);
  const inUse = Object.entries(search).filter(([, value]) => value);
  const narrowed = [search.province, search.district, search.grade].filter(Boolean).length;
  const { answer, error, loading } = useAnswer(`/api/talent-discovery/search?${new URLSearchParams(inUse)}`);
  const set = (patch) => setSearch((current) => ({ ...current, ...patch }));

  return (
    <div className="space-y-4">
      <h1 className="sr-only">Find talent</h1>
      <div className="card grid gap-3 p-4 sm:grid-cols-2 lg:grid-cols-5">
        <TalentPicker categories={categories} value={{ category: search.category, item: search.item }} onChange={set} emptyCategoryLabel="All categories" emptyTalentLabel="All talents" />
        {(!isPhone || open) && (
          <>
            <label>
              <span className="label">Province</span>
              <ProvinceSelect value={search.province} emptyLabel="All provinces" onChange={(province) => set({ province, district: province && provinceOfDistrict(search.district) !== province ? "" : search.district })} />
            </label>
            <label>
              <span className="label">District</span>
              <DistrictSelect value={search.district} province={search.province} emptyLabel="All districts" onChange={(district) => set({ district, province: district ? provinceOfDistrict(district) : search.province })} />
            </label>
            <label>
              <span className="label">Grade</span>
              <select className="input w-full" value={search.grade} onChange={(event) => set({ grade: event.target.value })}>
                <option value="">All grades</option>
                {buildGradeLabels().map((grade) => <option key={grade} value={grade}>{grade}</option>)}
              </select>
            </label>
          </>
        )}
        {(isPhone || inUse.length > 0) && (
          <div className="flex gap-2 sm:col-span-full">
            {isPhone && (
              <button type="button" onClick={() => setOpen(!open)} aria-expanded={open} className={`btn flex-1 ${narrowed ? "btn-soft" : "btn-secondary"}`}>
                <ListFilter aria-hidden /> Filters {narrowed > 0 && <span className="badge badge-brand">{narrowed}</span>}
              </button>
            )}
            {inUse.length > 0 && <button type="button" onClick={() => setSearch(EVERYONE)} className="btn btn-ghost">Clear</button>}
          </div>
        )}
      </div>

      {error && <AlertBanner type="error" title="The search did not work" message={error} />}
      {answer?.data ? (
        <div className={loading ? "opacity-60" : ""} aria-busy={loading}><TalentResults found={answer.data} onInvite={setInviting} /></div>
      ) : !error && <LoadingState title="Looking for students" message="" />}
      {inviting && <InviteForm chosen={inviting} onClose={() => setInviting(null)} />}
    </div>
  );
}
