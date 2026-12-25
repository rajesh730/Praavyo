"use client";

import { Archive, MailCheck, SquarePen } from "lucide-react";
import OptionsMenu from "@pravyo/ui/optionsMenu";
import { NoticeRow } from "@/components/notices/NoticeFeed";
import { gradeRangeText } from "@/lib/academics/gradeRange";
import { platformAudienceText } from "@/lib/notices/platformAudience";

const KIND = { EVENT: "Event", HOLIDAY: "Holiday", SHOWCASE: "Showcase" };

export const isUrgent = (notice) => notice.type === "URGENT" || notice.priority === "URGENT";
/** The day on its calendar leaf: sent, or for a draft last changed. */
export const noticeDay = (notice) => notice.publishedAt || notice.updatedAt || notice.createdAt;

/** Who gets it: "Students + Parents · Grades 1–3", "Teachers · All grades". */
export function sentTo(notice, platform = false) {
  if (platform) return platformAudienceText(notice.targetAudience) || "Nobody chosen";
  const { students, teachers, parents } = notice.targetAudience || {};
  const who = [students && "Students", teachers && "Teachers", parents && "Parents"].filter(Boolean).join(" + ") || "Nobody chosen";
  const families = notice.targetStudents?.length || 0;
  const reach = families ? `${families} chosen ${families === 1 ? "family" : "families"}` : gradeRangeText(notice.grades) || "All grades";
  return `${who}\u00a0· ${reach}`;
}

/**
 * One notice that was sent from here, or a draft. Tapping it shows the whole
 * message; what can be done with it is behind the three dots.
 * `until`: "Until Nov 11", when it stops showing by itself.
 */
export function SentNoticeRow({ notice, platform = false, until = "", open, onToggle, onEdit, onArchive, onReceipts }) {
  const draft = notice.status === "DRAFT";
  const urgent = isUrgent(notice);
  const families = (notice.targetStudents || []).filter((student) => student?.name)
    .map(({ name, grade }) => (grade ? `${name} (${grade})` : name));
  const about = [KIND[notice.type], !urgent && notice.priority === "HIGH" && "High priority", sentTo(notice, platform), until].filter(Boolean).join("\u00a0· ");
  const details = [families.join(", "), !platform && notice.visibility === "PUBLIC" && "Also on your school website"].filter(Boolean);
  return (
    <NoticeRow
      notice={{ ...notice, id: notice._id, message: notice.content, publishedAt: noticeDay(notice), isRead: true, isNew: false }}
      about={about}
      draft={draft}
      urgent={urgent && !draft}
      open={open}
      onToggle={onToggle}
      details={details.map((text) => <p key={text} className="mt-2 text-sm text-muted">{text}</p>)}
      menu={(
        <OptionsMenu
          label={`Options for ${notice.title}`}
          title={notice.title}
          options={[
            { label: "Edit", icon: SquarePen, onSelect: onEdit },
            onReceipts && !platform && notice.targetAudience?.parents && !draft && { label: "Who has read it", icon: MailCheck, onSelect: onReceipts },
            { label: "Archive", icon: Archive, onSelect: onArchive, danger: true },
          ]}
        />
      )}
    />
  );
}
