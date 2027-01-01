"use client";

import { useState } from "react";
import { showMessage } from "@pravyo/ui/dialogs";
import useAnswer from "@/lib/client/useAnswer";
import { sendJson } from "@/lib/client/sendJson";
import { CommentRow } from "./Comments";

/** Comments somebody reported, hidden until the school (or Praavyo) decides. Nothing when there are none. */
export default function ReportedComments() {
  const { answer, again } = useAnswer("/api/reported-comments");
  const [busy, setBusy] = useState(false);
  const comments = answer?.data?.comments || [];
  if (!comments.length) return null;
  const decide = async (id, action) => {
    setBusy(true);
    try {
      await sendJson("POST", "/api/reported-comments", { id, action });
    } catch (reason) {
      await showMessage({ title: "That did not work", message: reason.message });
    } finally {
      setBusy(false);
      again();
    }
  };
  return (
    <section className="card p-4">
      <h2 className="mb-3">Reported comments</h2>
      <ul className="m-0 list-none space-y-4 p-0">
        {comments.map((comment) => (
          <CommentRow key={comment.id} comment={comment}>
            <p className="mt-1 text-sm text-muted">Under “{comment.title}”. {comment.reason}.</p>
            <div className="mt-2 flex flex-wrap gap-2">
              <button type="button" disabled={busy} onClick={() => decide(comment.id, "REMOVE")} className="btn btn-danger btn-sm">Delete it</button>
              <button type="button" disabled={busy} onClick={() => decide(comment.id, "KEEP")} className="btn btn-secondary btn-sm">It is fine</button>
            </div>
          </CommentRow>
        ))}
      </ul>
    </section>
  );
}
