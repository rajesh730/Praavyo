/* eslint-disable @next/next/no-img-element -- pictures come from runtime media addresses. */
import Link from "next/link";
import { ArrowUpRight, Award, BadgeCheck, Check, Feather, Gem, PencilLine, Plus, School, UserCheck } from "lucide-react";
import AppDate from "@/components/common/AppDate";
import AppPeriod from "@/components/common/AppPeriod";
import PersonPhoto from "@/components/profile/PersonPhoto";
import ExpandableStoryText from "@/components/public/ExpandableStoryText";
import WritingContent from "@/components/writing/WritingContent";
import { PROFILE_PATH } from "@/lib/students/studentScreens";
import FollowNumbers from "@/components/connections/FollowNumbers";
import { CONNECTIONS_PATH } from "@/lib/chat/followRules";
import CareerCover from "./CareerCover";
import ProfileIdLine from "./ProfileIdLine";

/**
 * A student's career page. The student and the visitor see this same page;
 * `owner` only adds the small edit and add buttons.
 */
const ORIGINS = {
  SCHOOL: ["Issued by school", "badge-brand", School],
  PRAAVYO: ["Issued by Praavyo", "badge-brand", Award],
  ORGANISER: ["Issued by organiser", "badge-brand", Award],
  SELF: ["Added by student", "badge-neutral", null],
};

function Origin({ item, owner }) {
  if (item.waiting) return <span className="badge badge-warning text-xs">Waiting for teacher</span>;
  if (item.origin === "VERIFIED") {
    return <span className="badge badge-success inline-flex items-center gap-1 text-xs"><Check aria-hidden size={12} /> {item.byTeacher ? "Verified by teacher" : "Verified"}</span>;
  }
  const [label, tone, Icon] = ORIGINS[item.origin] || ORIGINS.SELF;
  return <span className={`badge ${tone} inline-flex items-center gap-1 text-xs`}>{Icon && <Icon aria-hidden size={12} />} {owner && item.origin === "SELF" ? "Added by me" : label}</span>;
}

/** An edit or add button in the corner of a part, for the owner only. */
function Tool({ href, label, icon: Icon }) {
  return (
    <Link href={`${PROFILE_PATH}/${href}`} aria-label={label} title={label} className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-control text-body transition-colors hover:bg-surface-2 hover:text-brand-strong">
      <Icon aria-hidden size={19} />
    </Link>
  );
}

function Part({ id, title, tool, children }) {
  return (
    <section id={id} aria-labelledby={`${id}-title`} className="card scroll-mt-20 p-4 sm:p-5">
      <div className="flex min-h-10 items-center justify-between gap-2">
        <h2 id={`${id}-title`}>{title}</h2>
        {tool}
      </div>
      <div className="mt-1">{children}</div>
    </section>
  );
}

/** The first few, and the rest behind one button. */
function Rows({ items, first = 5, row, className = "divide-y divide-line" }) {
  const rest = items.slice(first);
  return (
    <>
      <div className={className}>{items.slice(0, first).map(row)}</div>
      {rest.length > 0 && (
        <details className="group mt-3 border-t border-line pt-1">
          <summary className="flex min-h-11 cursor-pointer list-none items-center justify-center font-semibold text-brand-strong group-open:hidden [&::-webkit-details-marker]:hidden">Show {rest.length} more</summary>
          <div className={`${className} group-open:pt-2`}>{rest.map(row)}</div>
        </details>
      )}
    </>
  );
}

/** First letters of the place: a quiet stand-in for its logo. */
function Mark({ name }) {
  const letters = String(name || "").trim().split(/\s+/).filter(Boolean).slice(0, 2).map((word) => Array.from(word)[0]?.toUpperCase()).join("");
  return <span aria-hidden className="flex h-11 w-11 shrink-0 items-center justify-center rounded-control bg-brand-soft font-semibold text-brand-strong">{letters || <Award size={20} />}</span>;
}

const LINK = "inline-flex min-h-10 items-center gap-1 text-sm font-semibold text-brand-strong";

function Links({ item }) {
  const links = [[item.url, "View certificate"], [item.link, "Open link"], [item.videoUrl, "Watch video"]].filter(([href]) => href);
  if (!links.length) return null;
  return (
    <p className="flex flex-wrap gap-x-4">
      {links.map(([href, label]) => <a key={label} href={href} target="_blank" rel="noreferrer nofollow" className={LINK}>{label} <ArrowUpRight aria-hidden size={15} /></a>)}
    </p>
  );
}

const Pictures = ({ item }) => item.images.length > 0 && (
  <div className="mt-3 flex flex-wrap gap-2">
    {item.images.map((url) => <a key={url} href={url} target="_blank" rel="noreferrer"><img src={url} alt={item.title} loading="lazy" className="h-24 w-36 rounded-control object-cover" /></a>)}
  </div>
);

const Skills = ({ item }) => item.skills?.length > 0 && (
  <p className="mt-2 flex items-start gap-1.5 text-sm text-ink"><Gem aria-hidden size={15} className="mt-0.5 shrink-0 text-brand" /> {item.skills.join(", ")}</p>
);

/** A role, an activity or a certificate. */
function Record({ item, owner, ongoing = false }) {
  const when = item.date ? <AppDate value={item.date} /> : (item.start || item.end) && <AppPeriod start={item.start} end={item.end} endWords={ongoing ? "now" : ""} />;
  return (
    <article className="flex gap-3 py-4 first:pt-2 last:pb-1">
      <Mark name={item.by || item.title} />
      <div className="min-w-0 flex-1 [overflow-wrap:anywhere]">
        <h3 className="font-semibold text-ink">{item.title}</h3>
        {item.by && <p className="text-sm text-body">{item.by}</p>}
        {when && <p className="text-sm text-muted">{when}</p>}
        {item.text && <p className="mt-2 whitespace-pre-line text-body">{item.text}</p>}
        <Skills item={item} />
        <Pictures item={item} />
        <div className="mt-2"><Origin item={item} owner={owner} /></div>
        <Links item={item} />
      </div>
    </article>
  );
}

function Project({ item, owner }) {
  return (
    <article className="grid gap-3 py-4 first:pt-2 last:pb-1 sm:grid-cols-[11rem_minmax(0,1fr)] sm:gap-4">
      {item.images[0]
        ? <a href={item.images[0]} target="_blank" rel="noreferrer"><img src={item.images[0]} alt={item.title} loading="lazy" className="aspect-[16/10] w-full rounded-control object-cover" /></a>
        : <span aria-hidden className="hidden aspect-[16/10] w-full items-center justify-center rounded-control bg-surface-2 text-subtle sm:flex"><Gem size={26} /></span>}
      <div className="min-w-0 [overflow-wrap:anywhere]">
        <h3 className="font-semibold text-ink">{item.title}</h3>
        {(item.by || item.start || item.end) && <p className="text-sm text-muted">{item.by}{item.by && (item.start || item.end) && "\u00a0· "}{(item.start || item.end) && <AppPeriod start={item.start} end={item.end} />}</p>}
        {item.text && <p className="mt-2 whitespace-pre-line text-body">{item.text}</p>}
        <Skills item={item} />
        {item.images.length > 1 && <Pictures item={{ ...item, images: item.images.slice(1) }} />}
        <div className="mt-2"><Origin item={item} owner={owner} /></div>
        <Links item={item} />
      </div>
    </article>
  );
}

/** A picture, or a calm stand-in, so a row of cards stays level. */
export function CareerPicture({ itemKey, url }) {
  if (url) return <img src={url} alt="" loading="lazy" className="aspect-[16/10] w-full object-cover" />;
  const Icon = itemKey.startsWith("writing:") ? Feather : itemKey.startsWith("award:") ? Award : Gem;
  return <span aria-hidden className="flex aspect-[16/10] w-full shrink-0 items-center justify-center bg-brand-soft text-brand"><Icon size={28} /></span>;
}

function WritingCard({ item }) {
  const body = (
    <>
      <CareerPicture itemKey={item.key} url={item.images[0]} />
      <span className="block p-3 [overflow-wrap:anywhere]">
        <span className="line-clamp-2 font-semibold text-ink">{item.title}</span>
        <span className="mt-0.5 block text-sm text-muted">{item.by}{item.by && item.date && "\u00a0· "}{item.date && <AppDate value={item.date} />}</span>
      </span>
    </>
  );
  const box = "block overflow-hidden rounded-card border border-line bg-surface";
  if (item.url) return <Link href={item.url} className={`${box} transition-colors hover:border-brand-line`}>{body}</Link>;
  return (
    <article className={box}>
      {body}
      <details className="px-3 pb-3">
        <summary className="min-h-10 cursor-pointer font-semibold text-brand-strong">Read</summary>
        <WritingContent content={item.content} className="mt-1 text-ink" />
      </details>
    </article>
  );
}

/** Best work opens where it is shown in full, further down the same page. */
function BestCard({ item }) {
  const section = item.key.startsWith("writing:") ? "#writing" : item.key.startsWith("award:") ? "#certificates" : item.kind === "PROJECT" ? "#projects" : item.kind === "OTHER" ? "#activities" : "#roles";
  const href = item.url || (item.key.startsWith("entry:") ? item.images[0] : "") || section;
  return (
    <a href={href} {...(href.startsWith("#") || item.key.startsWith("writing:") ? {} : { target: "_blank", rel: "noreferrer" })} className="block overflow-hidden rounded-card border border-line bg-surface transition-colors hover:border-brand-line">
      <CareerPicture itemKey={item.key} url={item.images[0]} />
      <span className="block p-3 [overflow-wrap:anywhere]">
        <span className="block text-xs text-muted">{item.type || "Certificate"}</span>
        <span className="line-clamp-2 font-semibold text-ink">{item.title}</span>
        {item.by && <span className="line-clamp-1 text-sm text-muted">{item.by}</span>}
      </span>
    </a>
  );
}

const Aim = ({ label, children }) => (
  <div className="min-w-0 rounded-control bg-brand-soft px-3.5 py-3 [overflow-wrap:anywhere]">
    <p className="text-sm text-body">{label}</p>
    <p className="font-semibold text-ink">{children}</p>
  </div>
);

/** From today to the dream, as far as the student has planned it. */
export function Direction({ page, tool }) {
  const steps = [
    ...(page.plan.length && page.grade ? [{ label: "Now", text: page.grade }] : []),
    ...page.plan,
    ...(page.dreams.length ? [{ label: page.dreamLabel, text: page.dreams.join(", ") }] : []),
  ];
  // Alone, the dream is already said at the top of the page.
  if (!page.plan.length) return null;
  return (
    <section aria-labelledby="direction-title" className="card p-4">
      <div className="flex items-center justify-between gap-2"><h2 id="direction-title" className="text-base">{tool ? "My direction" : "Direction"}</h2>{tool}</div>
      <ol className="m-0 mt-2 list-none p-0">
        {steps.map((step, index) => (
          <li key={step.label} className="relative pb-4 pl-7 last:pb-0">
            {index < steps.length - 1 && <span aria-hidden className="absolute bottom-0 left-[5px] top-4 w-0.5 bg-line" />}
            <span aria-hidden className={`absolute left-0 top-1.5 h-3 w-3 rounded-full border-2 ${index ? "border-brand bg-surface" : "border-marigold bg-marigold"}`} />
            <span className="block text-sm text-muted">{step.label}</span>
            <span className="block font-semibold text-ink [overflow-wrap:anywhere]">{step.text}</span>
          </li>
        ))}
      </ol>
    </section>
  );
}

export default function CareerPage({ page, owner = false, signedIn = false, photoUrl, badge, actions, steps, aside, idNote }) {
  const edit = (href, label) => owner && <Tool href={href} label={label} icon={PencilLine} />;
  const add = (kind, label) => owner && <Tool href={`portfolio?add=${kind}`} label={label} icon={Plus} />;
  const where = [page.grade, page.school?.name].filter(Boolean).join(" at ");
  const direction = Direction({ page, tool: edit("direction", "Change my direction") || null });

  return (
    <div className={`grid items-start gap-4 ${aside || direction ? "lg:grid-cols-[minmax(0,1fr)_18rem]" : ""}`}>
      <div className="min-w-0 space-y-4">
        <section className="card overflow-hidden">
          <CareerCover className="h-24 w-full sm:h-40" />
          <div className="px-4 pb-4 sm:px-5 sm:pb-5">
            <div className="-mt-12 flex items-end justify-between gap-3 sm:-mt-16">
              <PersonPhoto name={page.name} url={photoUrl ?? page.photoUrl} size={112} className="border-4 border-surface" />
              {badge}
            </div>
            <div className="mt-2 [overflow-wrap:anywhere]">
                <h1>{page.name}</h1>
                {page.headline && <p className="mt-0.5 text-lg text-ink">{page.headline}</p>}
                {where && <p className="mt-0.5 text-muted">{page.school && !owner && !signedIn ? <>{page.grade && `${page.grade} at `}<Link href={`/schools/${page.school.id}`} className="hover:text-brand-strong hover:underline">{page.school.name}</Link></> : where}</p>}
                {page.profileId && <ProfileIdLine id={page.profileId} />}
                <FollowNumbers numbers={page.follow} hrefs={owner ? { followers: `${CONNECTIONS_PATH}?tab=followers`, following: `${CONNECTIONS_PATH}?tab=following` } : signedIn ? { followers: `/people/${page.id}/followers`, following: `/people/${page.id}/followers?tab=following` } : undefined} />
                {idNote && <p className="text-sm text-muted">{idNote}</p>}
            </div>
            {actions && <div className="mt-4 flex flex-wrap gap-2">{actions}</div>}
            {(page.dreams.length > 0 || page.lookingFor) && (
              <div className="mt-4 grid gap-3 sm:grid-cols-2">
                {page.dreams.length > 0 && <Aim label={page.dreamLabel}>{page.dreams.join(", ")}</Aim>}
                {page.lookingFor && <Aim label="I am looking for">{page.lookingFor}</Aim>}
              </div>
            )}
          </div>
        </section>

        {steps}

        {page.bio && <Part id="about" title="About" tool={edit("manage", "Change About me")}><div className="[overflow-wrap:anywhere]"><ExpandableStoryText text={page.bio} limit={120} /></div></Part>}

        {page.best.length > 0 && (
          <Part id="best" title="Best work" tool={edit("best", "Choose my best work")}>
            <div className="mt-1 grid gap-3 sm:grid-cols-3">{page.best.map((item) => <BestCard key={item.key} item={item} />)}</div>
          </Part>
        )}

        {page.roles.length > 0 && <Part id="roles" title="Roles and experience" tool={add("LEADERSHIP", "Add a role")}><Rows items={page.roles} row={(item) => <Record key={item.key} item={item} owner={owner} ongoing />} /></Part>}

        {page.education.length > 0 && (
          <Part id="education" title="Education" tool={owner && <Link href={`${PROFILE_PATH}/schools`} className={LINK}>Every year</Link>}>
            <Rows items={page.education} row={(school) => (
              <article key={`${school.id}-${school.firstGrade}`} className="flex gap-3 py-4 first:pt-2 last:pb-1">
                <Mark name={school.name} />
                <div className="min-w-0 [overflow-wrap:anywhere]">
                  <h3 className="font-semibold text-ink">{school.name}</h3>
                  <p className="text-sm text-body">{school.firstGrade === school.lastGrade ? school.lastGrade : `${school.firstGrade} to ${school.lastGrade}`}</p>
                  {(school.start || school.end) && <p className="text-sm text-muted"><AppPeriod start={school.start} end={school.current ? null : school.end} endWords={school.current ? "now" : ""} /></p>}
                </div>
              </article>
            )} />
          </Part>
        )}

        {page.awards.length > 0 && <Part id="certificates" title="Certificates and awards" tool={owner && <span className="flex items-center gap-1"><Link href={`${PROFILE_PATH}/certificates`} className={LINK}>Download</Link>{add("AWARD", "Add a certificate or award")}</span>}><Rows items={page.awards} row={(item) => <Record key={item.key} item={item} owner={owner} />} /></Part>}

        {page.projects.length > 0 && <Part id="projects" title="Projects" tool={add("PROJECT", "Add a project")}><Rows items={page.projects} first={4} row={(item) => <Project key={item.key} item={item} owner={owner} />} /></Part>}

        {page.skills.length > 0 && (
          <Part id="skills" title="Skills" tool={add("SKILL", "Add a skill")}>
            <Rows items={page.skills} first={6} row={(skill) => (
              <article key={skill.name} className="py-3 first:pt-2 last:pb-1 [overflow-wrap:anywhere]">
                <h3 className="font-semibold text-ink">{skill.name}</h3>
                {skill.text && <p className="text-sm text-body">{skill.text}</p>}
                {skill.proof.length > 0 && <p className="mt-1 flex items-start gap-1.5 text-sm text-body"><Award aria-hidden size={16} className="mt-0.5 shrink-0 text-accent" /> {skill.proof.join(", ")}</p>}
                {skill.teachers.map((name) => <p key={name} className="mt-1 flex items-start gap-1.5 text-sm text-body"><UserCheck aria-hidden size={16} className="mt-0.5 shrink-0 text-success" /> {name} has seen this</p>)}
                {skill.link && <a href={skill.link} target="_blank" rel="noreferrer nofollow" className={LINK}>Open link <ArrowUpRight aria-hidden size={15} /></a>}
              </article>
            )} />
          </Part>
        )}

        {page.recommendations.length > 0 && (
          <Part id="recommendations" title="Recommendations" tool={owner && <Tool href="recommendations" label="Change recommendations" icon={PencilLine} />}>
            <Rows items={page.recommendations} first={3} row={(item) => (
              <article key={item.id} className="flex gap-3 py-4 first:pt-2 last:pb-1">
                <PersonPhoto name={item.name} size={44} />
                <div className="min-w-0 [overflow-wrap:anywhere]">
                  <h3 className="font-semibold text-ink">{item.name}</h3>
                  <p className="text-sm text-muted">{item.about}{item.date && <>{"\u00a0· "}<AppDate value={item.date} mode="monthYear" /></>}</p>
                  <p className="mt-2 whitespace-pre-line text-ink">{item.text}</p>
                </div>
              </article>
            )} />
          </Part>
        )}

        {page.writings.length > 0 && <Part id="writing" title="Writing"><Rows items={page.writings} first={6} className="mt-1 grid gap-3 sm:grid-cols-2 xl:grid-cols-3" row={(item) => <WritingCard key={item.key} item={item} />} /></Part>}

        {page.activities.length > 0 && <Part id="activities" title="Other activities" tool={add("OTHER", "Add an activity")}><Rows items={page.activities} row={(item) => <Record key={item.key} item={{ ...item, by: item.by || item.type }} owner={owner} />} /></Part>}

        {!owner && page.awards.some((item) => item.url) && (
          <p className="flex items-center justify-center gap-2 px-4 text-center text-sm text-muted">
            <BadgeCheck aria-hidden size={16} className="shrink-0" />
            <span>Each certificate has a code. <Link href="/verify" className="font-semibold text-brand-strong">Check a certificate</Link></span>
          </p>
        )}
      </div>
      {(aside || direction) && <div className="min-w-0 space-y-4">{direction}{aside}</div>}
    </div>
  );
}
