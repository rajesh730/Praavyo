"use client";

import { useState } from "react";
import Link from "next/link";
import { RefreshCw } from "lucide-react";
import { formatDate, formatTime } from "@pravyo/core/nepaliDate";
import { Meter, PeriodBars, number } from "@/components/admin/PeriodChart";
import FactList from "@/components/shared/FactList";
import AlertBanner from "@/components/ui/AlertBanner";
import useAnswer from "@/lib/client/useAnswer";
import useCalendarPreference from "@/lib/client/useCalendarPreference";
import { PERIODS, spanName } from "@/lib/shared/periods";

/**
 * The numbers of one span. The first of each group is its total; those marked
 * `alone` are not a part of it, so they get no bar beside the others.
 */
const GROUPS = [
  [["visitors", "Visitors (devices)"], ["visitorsSignedIn", "Signed in"], ["visitorsSignedOut", "Not signed in"], ["onPhone", "Phone or tablet"], ["onComputer", "Computer"], ["onApp", "With the app", "alone"], ["pages", "Pages opened", "alone"]],
  [["registered", "New registrations"], ["newSchools", "Schools"], ["newSchoolStudents", "Students added by a school"], ["newAloneStudents", "Students who joined alone"], ["newTeachers", "Teachers"], ["newParents", "Parents, first sign-in"], ["newOrganisers", "Organisers"]],
  [["signedInPeople", "People who signed in"], ["signIns", "Sign-ins", "alone"], ["failedSignIns", "Failed sign-ins", "alone"]],
  [["used", "People who used Praavyo"], ["usedStudents", "Students"], ["usedTeachers", "Teachers"], ["usedParents", "Parents"], ["usedSchoolAdmins", "School admins"], ["usedOrganisers", "Organisers"], ["schoolsActive", "Schools active", "alone"]],
  [[null, "Work done"], ["writing", "Writing posted"], ["eventsJoined", "Events joined"], ["results", "Results published"], ["certificates", "Certificates issued"], ["notices", "Notices sent"]],
];
const CHARTS = [["visitors", "Visitors"], ["registered", "New registrations"], ["signedInPeople", "People who signed in"], ["used", "People who used Praavyo"]];
const ONLINE = [["Students", "STUDENT"], ["Teachers", "TEACHER"], ["Parents", "PARENT"], ["School admins", "SCHOOL_ADMIN"], ["Organisers", "ORGANIZER"], ["Schools online", "schools"]];

function Online({ online, at, calendar, loading, onRefresh }) {
  return (
    <section className="card p-4" aria-labelledby="online-now">
      <div className="flex items-start justify-between gap-3">
        <div>
          <h2 id="online-now" className="text-sm font-semibold text-muted">Online now</h2>
          <p className="text-3xl font-bold text-ink">{number(online.total)}</p>
        </div>
        <div className="flex shrink-0 items-center gap-2">
          <span className="text-xs text-muted">{formatTime(at, calendar)}</span>
          <button type="button" className="btn-icon" aria-label="Refresh" title="Refresh" disabled={loading} onClick={onRefresh}><RefreshCw aria-hidden /></button>
        </div>
      </div>
      <p className="text-sm text-body">{number(online.signedIn)} signed in&nbsp;· {number(online.signedOut)} not signed in</p>
      <FactList className="mt-3 max-sm:grid-cols-2" facts={ONLINE.map(([name, key]) => [name, number(online[key])])} />
    </section>
  );
}

const SINCE = (day, calendar) => formatDate(new Date(`${day}T12:00:00+05:45`), calendar);

/** Who has the app, of everyone who signed in since it is counted. */
function AppUsers({ app, calendar }) {
  return (
    <section className="card p-4" aria-labelledby="have-app">
      <h2 id="have-app" className="text-sm font-semibold text-muted">Devices with the app</h2>
      <p className="text-3xl font-bold text-ink">{number(app.devices)}</p>
      <p className="text-sm text-body">Counted since {SINCE(app.since, calendar)}, when it is installed or opened</p>
      <FactList className="mt-3" facts={ONLINE.filter(([, key]) => app.people[key]).map(([name, key]) => [name, `${number(app.people[key].app)} of ${number(app.people[key].all)}`])} />
    </section>
  );
}

/** The numbers of the chosen span, and in grey those of the one before. */
function SpanNumbers({ span, before, title, beforeTitle }) {
  return (
    <section aria-labelledby="span-numbers">
      <div className="mb-2 flex flex-wrap items-baseline justify-between gap-x-3">
        <h2 id="span-numbers" className="text-base font-semibold text-ink">{title}</h2>
        <p className="text-sm text-muted">Grey: {beforeTitle}</p>
      </div>
      <div className="gap-3 md:columns-2 xl:columns-3">
        {GROUPS.map(([[total, title], ...rows]) => {
          const most = Math.max(...rows.map(([key, , alone]) => (alone ? 0 : span[key] || 0)));
          return (
            <dl key={title} className="card mx-0 mb-3 mt-0 break-inside-avoid space-y-2 p-4 text-sm">
              <Line name={title} value={span[total]} before={before[total]} beforeTitle={beforeTitle} isTotal known={Boolean(total)} />
              {rows.map(([key, name, alone]) => (
                <div key={key}>
                  <Line name={name} value={span[key]} before={before[key]} beforeTitle={beforeTitle} known />
                  {!alone && <Meter value={span[key]} most={most} />}
                </div>
              ))}
            </dl>
          );
        })}
      </div>
    </section>
  );
}

function Line({ name, value, before, beforeTitle, isTotal = false, known }) {
  return (
    <div className={`flex items-baseline gap-2 ${isTotal ? "text-base font-semibold text-ink" : "text-body"}`}>
      <dt className="min-w-0 flex-1">{name}</dt>
      {known && <dd className={`m-0 tabular-nums text-ink ${isTotal ? "text-xl font-bold" : "font-medium"}`}>{number(value)}</dd>}
      {known && <dd className="m-0 w-12 shrink-0 text-right text-sm font-normal tabular-nums text-muted"><span className="sr-only">{beforeTitle}: </span>{number(before)}</dd>}
    </div>
  );
}

function Attention({ quietSchools, failures }) {
  if (!quietSchools && !failures) return null;
  return (
    <section className="card divide-y divide-line text-sm text-body" aria-label="Needs attention">
      {quietSchools > 0 && (
        <p className="p-4"><strong className="text-ink">{number(quietSchools)} {quietSchools === 1 ? "school has" : "schools have"} not used Praavyo for 7 days.</strong> <Link className="font-semibold text-brand" href="/admin/activity?tab=last-seen">See last sign-ins</Link></p>
      )}
      {failures && (
        <p className="p-4"><strong className="text-ink">{number(failures.today)} failed sign-ins today</strong>, usually {number(failures.usual)}. <Link className="font-semibold text-brand" href="/admin/activity?tab=sign-ins">See sign-ins</Link></p>
      )}
    </section>
  );
}

/** Everything the answer says. `spans` holds one more than is drawn, to compare the first with. */
export function UpdateNumbers({ kind, data, calendar, loading = false, onRefresh }) {
  const [measure, setMeasure] = useState(CHARTS[0][0]);
  const [picked, setPicked] = useState(null);
  const { spans, visitsSince } = data;
  const last = spans.length - 1;
  const found = spans.findIndex(({ start }) => start === picked);
  const place = found > 0 ? found : last;
  const [span, before] = [spans[place], spans[place - 1]];
  const name = CHARTS.find(([key]) => key === measure)[1];
  const full = spanName(kind, span, calendar);
  return (
    <div className="space-y-4" aria-busy={loading}>
      <Online online={data.online} at={data.at} calendar={calendar} loading={loading} onRefresh={onRefresh} />
      <AppUsers app={data.app} calendar={calendar} />
      <Attention quietSchools={data.quietSchools} failures={data.failures} />
      <section className="card space-y-4 p-4" aria-label={PERIODS[kind].each}>
        <select aria-label="What to show" className="w-64 max-sm:w-full" value={measure} onChange={(event) => setMeasure(event.target.value)}>
          {CHARTS.map(([key, label]) => <option key={key} value={key}>{label}</option>)}
        </select>
        <PeriodBars kind={kind} spans={spans.slice(1).map((one) => ({ ...one, value: one[measure] }))} name={name} chosen={span.start} onChoose={setPicked} calendar={calendar} />
      </section>
      <SpanNumbers
        span={span}
        before={before}
        title={place === last ? PERIODS[kind].now : full}
        beforeTitle={place === last ? PERIODS[kind].before : spanName(kind, before, calendar)}
      />
      {(!visitsSince || visitsSince > spans[0].start) && (
        <p className="text-center text-xs text-muted">{visitsSince ? `Visits are counted since ${SINCE(visitsSince, calendar)}` : "No visits counted yet"}</p>
      )}
    </div>
  );
}

/** Super Admin → Updates: `kind` is a key of PERIODS. */
export default function UpdatesPanel({ kind }) {
  const { calendar } = useCalendarPreference();
  const { answer, error, loading, again } = useAnswer(`/api/admin/updates?period=${kind}&calendar=${calendar}`);
  return (
    <div className="space-y-4">
      <h1 className="sr-only">{PERIODS[kind].label} update</h1>
      {error && <AlertBanner type="error" message={error} />}
      {!answer && !error && <div className="card space-y-3 p-4">{[1, 2, 3, 4].map((line) => <div key={line} className="skeleton h-10 w-full" />)}</div>}
      {answer && <UpdateNumbers kind={kind} data={answer} calendar={calendar} loading={loading} onRefresh={again} />}
    </div>
  );
}
