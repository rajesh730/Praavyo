"use client";

import { useState } from "react";
import { ArrowLeft, BadgeCheck, BellRing, ChevronDown, Link2, Lock, Pencil, Presentation, Printer, RotateCcw, Send, Trash2, Undo2, Unlock } from "lucide-react";
import DatePickerField from "@pravyo/cas/components/ui/DatePickerField";
import { isoOfDate } from "@pravyo/cas/components/ui/NepaliCalendar";
import ListTabs from "@pravyo/ui/listTabs";
import OptionsMenu from "@pravyo/ui/optionsMenu";
import useShowMore from "@pravyo/ui/showMore";
import { useNotification } from "@/components/notifications/NotificationSystem";
import ExpandableStoryText from "@/components/public/ExpandableStoryText";
import EmptyState from "@/components/shared/EmptyState";
import ListSearch from "@/components/shared/ListSearch";
import ParticipantTable from "@/components/trainings/ParticipantTable";
import AlertBanner from "@/components/ui/AlertBanner";
import ConfirmDialog from "@/components/ui/ConfirmDialog";
import LoadingState from "@/components/ui/LoadingState";
import { gradeRangeText } from "@/lib/academics/gradeRange";
import { copyLink } from "@/lib/client/copyLink";
import { sendJson } from "@/lib/client/sendJson";
import useAnswer from "@/lib/client/useAnswer";
import useCalendarPreference from "@/lib/client/useCalendarPreference";
import { describeAudience } from "@/lib/location/nepalLocations";
import { formatDate } from "@/lib/shared/nepaliDate";
import { plural } from "@/lib/shared/plural";
import { SCHOOL_STAGE, TRAINING_STATUS, facts, isLiveTraining, personWord, some, trainingFor } from "@/lib/trainings/trainingLabels";

/** Fewer schools than this are found faster by looking. */
const SEARCH_FROM = 10;
const sum = (rows, count) => rows.reduce((total, row) => total + count(row), 0);

/** What a training is and where it stands: the next step as a button, the rest behind "More". `onAsk`: asks before it is done. */
export function TrainingHead({ training, organizer = false, calendar, busy = "", onEdit, onAsk, onReopen, onCopied }) {
  const { status, host } = training;
  const { label, tone } = TRAINING_STATUS[status];
  const live = isLiveTraining(training);
  const next = {
    DRAFT: ["Publish", Send, () => onAsk({ kind: "publish" }), "btn-primary"],
    PENDING: ["Edit", Pencil, onEdit, "btn-secondary"],
    REJECTED: ["Correct and send again", Pencil, onEdit, "btn-primary"],
    PUBLISHED: ["Close registration", Lock, () => onAsk({ kind: "close" }), "btn-secondary"],
    CLOSED: ["Reopen registration", Unlock, onReopen, "btn-secondary"],
  };
  const [text, Icon, act, look] = next[status];
  const options = [
    act !== onEdit && { label: organizer && live ? "Change the last day" : "Edit", icon: Pencil, onSelect: onEdit },
    live && !host.isOrganizer && { label: "Copy public link", icon: Link2, onSelect: async () => { if (await copyLink(`/trainings/${training.id}`)) onCopied(); } },
    !(organizer && live) && { label: "Delete", icon: Trash2, danger: true, onSelect: () => onAsk({ kind: "delete" }) },
  ].filter(Boolean);

  return (
    <section className="card p-4 sm:p-5 lg:flex lg:items-start lg:gap-6">
      <div className="min-w-0 flex-1 space-y-2 text-sm">
        <h2 className="break-words">{training.title}</h2>
        <p className="flex flex-wrap items-center gap-x-2 gap-y-1 text-muted">
          <span className={`badge badge-${tone}`}>{label}</span>
          {facts(trainingFor(training), training.duration)}
        </p>
        {status === "PENDING" && <p className="text-ink">Schools hear about it once Praavyo approves.</p>}
        {status === "REJECTED" && <p className="text-ink"><strong>Praavyo asks:</strong> {training.reviewReason || "Please check the details."}</p>}
        {training.registrationDeadline && <p className="text-muted">Last day to register: <span lang={calendar === "BS" ? "ne" : undefined}>{formatDate(training.registrationDeadline, calendar)}</span></p>}
        {host.isOrganizer && <p className="text-muted">{facts(!organizer && `By ${host.name}`, `Schools: ${describeAudience(training.targeting || {})}`)}</p>}
        {training.description && <ExpandableStoryText text={training.description} limit={40} />}
      </div>
      <div className="mt-3 flex shrink-0 gap-2 max-lg:[&>.btn]:flex-1 lg:mt-0">
        <button type="button" disabled={Boolean(busy)} onClick={act} className={`btn ${look}`}><Icon aria-hidden /> {text}</button>
        {options.length > 0 && <OptionsMenu label={`More for ${training.title}`} title={training.title} options={options} className="btn-icon btn-secondary" />}
      </div>
    </section>
  );
}

/** One school: its name and how far it is, and the one step that is due. */
function SchoolLine({ row, training, calendar, busy, onAsk, onRemind }) {
  const [open, setOpen] = useState(false);
  const { label, tone } = SCHOOL_STAGE[row.status] || SCHOOL_STAGE.REGISTERED;
  const marked = row.status !== "REGISTERED";
  const sendBack = { label: "Send back", icon: Undo2, onSelect: () => onAsk({ kind: "return", row }) };
  const options = { SUBMITTED: row.presentCount > 0 && [sendBack], COMPLETED: [{ label: "Undo certificates", icon: RotateCcw, danger: true, onSelect: () => onAsk({ kind: "undo", row }) }] }[row.status];
  return (
    <li className="p-3.5 sm:p-4 lg:flex lg:items-center lg:gap-6">
      <div className="min-w-0 flex-1">
        <button type="button" onClick={() => setOpen(!open)} aria-expanded={open} className="flex w-full items-start gap-3 text-left">
          <span className="min-w-0 flex-1 text-sm text-muted">
            <span className="block break-words text-base font-semibold text-ink">{row.schoolName || "School"}</span>
            <span className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1">
              <span className={`badge badge-${tone}`}>{label}</span>
              {facts(plural(row.participantCount, personWord(training)), row.wholeGrades.length > 0 && `whole of ${gradeRangeText(row.wholeGrades)}`, marked && row.presentCount > 0 && `${row.presentCount} present`, marked && row.absentCount > 0 && `${row.absentCount} absent`)}
            </span>
            {marked && row.trainingDate && <span className="mt-1 block">Trained on <span lang={calendar === "BS" ? "ne" : undefined}>{formatDate(row.trainingDate, calendar)}</span></span>}
            {!marked && row.returnReason && <span className="mt-1 block text-ink"><strong>Sent back:</strong> {row.returnReason}</span>}
          </span>
          <ChevronDown className={`mt-1 shrink-0 text-muted transition-transform ${open ? "rotate-180" : ""}`} aria-hidden />
        </button>
        {open && <div className="mt-3"><ParticipantTable participants={row.participants} certificates={row.certificates} teachers={training.audience === "TEACHERS"} /></div>}
      </div>
      <div className="mt-3 flex shrink-0 gap-2 max-lg:[&>.btn]:flex-1 lg:mt-0">
        {row.status === "REGISTERED" && <button type="button" disabled={busy === row.id} onClick={() => onRemind(row)} className="btn btn-secondary btn-sm"><BellRing aria-hidden /> Remind school</button>}
        {row.status === "SUBMITTED" && (row.presentCount > 0
          ? <button type="button" disabled={Boolean(busy)} onClick={() => onAsk({ kind: "issue", row, date: isoOfDate(row.trainingDate ? new Date(row.trainingDate) : new Date()) })} className="btn btn-primary btn-sm"><BadgeCheck aria-hidden /> Issue {plural(row.presentCount, "certificate")}</button>
          : <button type="button" disabled={Boolean(busy)} onClick={sendBack.onSelect} className="btn btn-secondary btn-sm"><Undo2 aria-hidden /> Send back</button>)}
        {row.status === "COMPLETED" && row.certificates.length > 0 && <a href={`/certificates/bulk?ids=${row.certificates.map(({ id }) => id).join(",")}`} target="_blank" rel="noopener noreferrer" className="btn btn-secondary btn-sm"><Printer aria-hidden /> Print all</a>}
        {options && <OptionsMenu label={`More for ${row.schoolName}`} title={row.schoolName} options={options} disabled={Boolean(busy)} className="btn-icon btn-secondary btn-sm" />}
      </div>
    </li>
  );
}

/** The schools that registered, and what each of them waits for. */
export function TrainingSchools({ training, registrations, ...actions }) {
  const [stage, setStage] = useState("ALL");
  const [search, setSearch] = useState("");
  const query = search.trim().toLowerCase();
  const matching = registrations.filter((row) => (stage === "ALL" || row.status === stage) && (row.schoolName || "").toLowerCase().includes(query));
  const [shown, more] = useShowMore(matching);

  if (registrations.length === 0) {
    return <div className="card"><EmptyState icon={Presentation} title={training.status === "DRAFT" ? "Publish it to let schools register" : "No school has registered yet"} /></div>;
  }
  const present = sum(registrations, (row) => (row.status === "REGISTERED" ? 0 : row.presentCount));
  const tabs = [["ALL", "All"], ...Object.entries(SCHOOL_STAGE).map(([key, { label }]) => [key, label])]
    .map(([key, label]) => ({ key, label, count: registrations.filter((row) => key === "ALL" || row.status === key).length }));
  return (
    <section className="space-y-3" aria-label="Schools">
      <p className="text-sm text-muted">
        {facts(
          plural(registrations.length, "school"),
          some(sum(registrations, (row) => row.participantCount), personWord(training)),
          present > 0 && `${present} present`,
          some(sum(registrations, (row) => row.certificates.length), "certificate"),
        )}
      </p>
      <ListTabs label="Schools by step" tabs={tabs} active={stage} onChange={setStage} />
      {registrations.length > SEARCH_FROM && <ListSearch label="Search school" search={search} onSearch={setSearch} onClear={() => setSearch("")} />}
      {shown.length === 0 ? <div className="card"><EmptyState icon={Presentation} title="No school here" /></div> : (
        <>
          <ul className="card m-0 list-none divide-y divide-line overflow-hidden p-0">
            {shown.map((row) => <SchoolLine key={row.id} row={row} training={training} {...actions} />)}
          </ul>
          {more}
        </>
      )}
    </section>
  );
}

/** What is asked before it is done, by kind: the words, and the request it sends. */
const QUESTIONS = {
  publish: () => ({ title: "Publish this training?", message: "Every school is told and can register.", confirmLabel: "Publish", tone: "info" }),
  close: ({ schools }) => ({ title: "Close registration?", message: schools ? "The registered schools are asked to send attendance after the training." : "No school can register until you open it again.", confirmLabel: "Close registration", tone: "info" }),
  delete: ({ schools }) => ({ title: "Delete this training?", message: `${schools ? "Every school's registration is removed too. " : ""}This cannot be undone.`, confirmLabel: "Delete training" }),
  issue: ({ row, training }) => ({ title: `Issue ${row.schoolName}'s certificates?`, message: `${plural(row.presentCount, personWord(training))} who came ${row.presentCount === 1 ? "gets" : "get"} a certificate from ${training.host.name}.${row.absentCount ? ` ${row.absentCount} absent ${row.absentCount === 1 ? "gets" : "get"} none.` : ""}`, confirmLabel: "Issue certificates", tone: "info" }),
  return: ({ row }) => ({ title: `Send the attendance back to ${row.schoolName}?`, message: "The school corrects it and sends it again.", confirmLabel: "Send back", tone: "info" }),
  undo: () => ({ title: "Undo these certificates?", message: "They are withdrawn. The school's attendance stays here, ready to issue again.", confirmLabel: "Withdraw certificates" }),
};

/** One training as whoever runs it sees it. `base`: the address trainings are read from and saved at. */
export default function TrainingDetail({ base, id, organizer, onBack, onEdit, onDeleted }) {
  const say = useNotification();
  const { calendar } = useCalendarPreference();
  const { answer, error, loading, again } = useAnswer(`${base}/${id}`);
  const [asking, setAsking] = useState(null); // { kind, row?, date?, reason? }
  const [busy, setBusy] = useState("");
  const training = answer?.data?.training;
  const registrations = answer?.data?.registrations || [];
  const ask = (patch) => setAsking((current) => ({ ...current, ...patch }));

  /** Sends it, says how it went and reads the training again. `done(reply)`: the words for the result. */
  const run = async (key, method, address, body, done) => {
    setBusy(key);
    try {
      say.success(done(await sendJson(method, `${base}/${id}${address}`, body)));
      again();
    } catch (failure) {
      say.error(failure.message);
    } finally {
      setBusy("");
      setAsking(null);
    }
  };
  const change = (action, done) => run(action, "PATCH", "", { action }, done);
  const forSchool = (row, body, done) => run(row.id, "POST", `/registrations/${row.id}`, body, done);

  const confirmed = {
    publish: () => change("publish", ({ data }) => (data?.schoolsNotified ? `Published. ${plural(data.schoolsNotified, "school")} told.` : "Published. Schools can register now.")),
    close: () => change("close", () => "Registration closed."),
    delete: async () => {
      setBusy("delete");
      try {
        await sendJson("DELETE", `${base}/${id}`);
        onDeleted();
      } catch (failure) {
        say.error(failure.message);
        setBusy("");
        setAsking(null);
      }
    },
    issue: ({ row, date }) => forSchool(row, { action: "complete", trainingDate: date }, ({ message }) => message || "Certificates issued."),
    return: ({ row, reason }) => forSchool(row, { action: "return", reason }, () => `Sent back to ${row.schoolName}.`),
    undo: ({ row }) => forSchool(row, { action: "reopen" }, () => "Certificates withdrawn."),
  };
  const question = asking && QUESTIONS[asking.kind]({ ...asking, training, schools: registrations.length });

  return (
    <div className="space-y-4">
      <button type="button" onClick={onBack} className="btn btn-ghost -ml-3"><ArrowLeft aria-hidden /> Trainings</button>
      {error && <AlertBanner type="error" title="The training could not be loaded" message={error} />}
      {loading && !training && <LoadingState title="Loading the training" message="" />}
      {training && (
        <>
          <TrainingHead
            training={training}
            organizer={organizer}
            calendar={calendar}
            busy={busy}
            onEdit={() => onEdit(training)}
            onAsk={setAsking}
            onReopen={() => change("reopen", () => "Schools can register again.")}
            onCopied={() => say.success("Link copied.")}
          />
          {!["PENDING", "REJECTED"].includes(training.status) && (
            <TrainingSchools training={training} registrations={registrations} calendar={calendar} busy={busy} onAsk={setAsking} onRemind={(row) => forSchool(row, { action: "remind" }, ({ message }) => message || "The school was reminded.")} />
          )}
        </>
      )}

      <ConfirmDialog
        open={Boolean(question)}
        {...question}
        busy={Boolean(busy)}
        confirmDisabled={asking?.kind === "return" && (asking.reason || "").trim().length < 3}
        onClose={() => setAsking(null)}
        onConfirm={() => confirmed[asking.kind](asking)}
      >
        {asking?.kind === "issue" && (
          <div className="mt-3">
            <label htmlFor="trained-on" className="label">Trained on</label>
            <DatePickerField id="trained-on" value={asking.date} onChange={(date) => ask({ date })} calendar={calendar} clearable={false} max={isoOfDate(new Date())} />
          </div>
        )}
        {asking?.kind === "return" && (
          <div className="mt-3">
            <label htmlFor="return-reason" className="label">What should they correct?</label>
            <textarea id="return-reason" className="input w-full" rows={3} maxLength={500} value={asking.reason || ""} onChange={(event) => ask({ reason: event.target.value })} placeholder="Example: Asha came. Please mark her present." autoFocus />
          </div>
        )}
      </ConfirmDialog>
    </div>
  );
}
