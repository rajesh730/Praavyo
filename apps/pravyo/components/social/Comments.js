"use client";

import { useState } from "react";
import { Flag, Trash2 } from "lucide-react";
import OptionsMenu from "@pravyo/ui/optionsMenu";
import { askConfirm } from "@pravyo/ui/dialogs";
import Modal from "@/components/shared/Modal";
import PersonPhoto from "@/components/profile/PersonPhoto";
import { MAX_WORDS, READY_SENTENCES, REPORT_REASONS } from "@/lib/writing/kindWords";

/** One comment, with its own options. */
export function CommentRow({ comment, writerName = "", options = [], children }) {
  return (
    <li className="flex gap-3">
      <PersonPhoto name={comment.name} size={36} />
      <div className="min-w-0 flex-1">
        <div className="rounded-card bg-surface-2 px-3.5 py-2">
          <p className="text-sm text-muted"><strong className="text-ink">{comment.name}</strong> {comment.about}</p>
          <p className="break-words text-ink">{comment.text}</p>
        </div>
        {comment.mine && !comment.shown && <p className="mt-1 text-sm text-muted">{writerName} reads it first.</p>}
        {children}
      </div>
      {options.length > 0 && <OptionsMenu label={`Options for the comment by ${comment.name}`} title="Comment" options={options} className="btn-icon btn-ghost btn-sm" />}
    </li>
  );
}

/** What is wrong with a comment. It is hidden as soon as this is sent. */
export function ReportSheet({ onSend, onClose, busy }) {
  const [reason, setReason] = useState(REPORT_REASONS[0]);
  return (
    <Modal title="What is wrong with it?" size="sm" onClose={onClose} footer={<button type="button" disabled={busy} onClick={() => onSend(reason)} className="btn btn-danger w-full">Report</button>}>
      <fieldset className="m-0 border-0 p-0">
        <legend className="sr-only">What is wrong with it?</legend>
        {REPORT_REASONS.map((text) => (
          <label key={text} className="flex min-h-11 items-center gap-3 text-ink">
            <input type="radio" name="reason" checked={reason === text} onChange={() => setReason(text)} /> {text}
          </label>
        ))}
      </fieldset>
      <p className="mt-2 text-sm text-muted">It is hidden at once and checked. Nobody is told that it was you.</p>
    </Modal>
  );
}

function OwnWords({ writerName, needsYes, busy, onSend, onClose }) {
  const [text, setText] = useState("");
  return (
    <Modal title={`Your comment to ${writerName}`} size="sm" keepOpen={Boolean(text)} onClose={onClose} footer={<button type="button" disabled={busy || text.trim().length < 2} onClick={() => onSend(text)} className="btn btn-primary w-full">{needsYes ? `Send to ${writerName}` : "Send"}</button>}>
      <textarea className="input" rows={4} maxLength={MAX_WORDS} aria-label="Your comment" value={text} onChange={(event) => setText(event.target.value)} />
      {needsYes && <p className="mt-2 text-sm text-muted">{writerName} reads it first. Others see it when {writerName} says yes.</p>}
    </Modal>
  );
}

/** The comments under one piece, and what this reader can say. `act(body)` sends, and resolves to true when it worked. */
export default function Comments({ social, teacher = false, busy, act }) {
  const [reporting, setReporting] = useState("");
  const [writing, setWriting] = useState(false);
  const { comments, writerName } = social;
  const said = new Set(comments.filter(({ mine }) => mine).map(({ text }) => text));
  const takeBack = async (id) => {
    if (await askConfirm({ title: "Delete your comment?", confirmLabel: "Delete", tone: "danger" })) await act({ action: "TAKE_BACK", commentId: id });
  };
  if (social.commentsOff) return <p className="text-sm text-muted">{social.writer ? "You turned comments off." : "Comments are off."}</p>;
  return (
    <>
      <h2 className="mb-3">Comments</h2>
      {comments.length > 0 ? (
        <ul className="m-0 list-none space-y-3 p-0">
          {comments.map((comment) => (
            <CommentRow
              key={comment.id}
              comment={comment}
              writerName={writerName}
              options={[comment.mine ? { label: "Delete", icon: Trash2, danger: true, onSelect: () => takeBack(comment.id) } : { label: "Report", icon: Flag, danger: true, onSelect: () => setReporting(comment.id) }]}
            />
          ))}
        </ul>
      ) : (
        <p className="text-sm text-muted">{social.writer ? "No comments yet." : "Be the first to say something kind."}</p>
      )}
      {social.canComment && (
        <>
          <p className="mb-2 mt-5 font-medium text-ink">Say something kind</p>
          <div className="flex flex-wrap gap-2">
            {READY_SENTENCES.filter((text) => !said.has(text)).map((text) => (
              <button key={text} type="button" disabled={busy} onClick={() => act({ action: "COMMENT", text, ready: true })} className="min-h-10 rounded-full border border-line-strong bg-surface px-3.5 py-2 text-sm font-medium text-ink transition-colors hover:bg-surface-2">{text}</button>
            ))}
          </div>
          {social.ownWords && <button type="button" onClick={() => setWriting(true)} className="mt-4 flex min-h-11 w-full items-center rounded-full border border-line-strong px-4 text-left text-muted">Write your own words</button>}
        </>
      )}
      {reporting && <ReportSheet busy={busy} onClose={() => setReporting("")} onSend={async (reason) => { if (await act({ action: "REPORT", commentId: reporting, reason })) setReporting(""); }} />}
      {writing && <OwnWords writerName={writerName} needsYes={!teacher} busy={busy} onClose={() => setWriting(false)} onSend={async (text) => { if (await act({ action: "COMMENT", text })) setWriting(false); }} />}
    </>
  );
}
