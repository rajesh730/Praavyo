"use client";

import { useState } from "react";
import Link from "next/link";
import { ChartNoAxesColumn, MessageSquareText, Share2, ThumbsUp } from "lucide-react";
import { showMessage } from "@pravyo/ui/dialogs";
import { sendJson } from "@/lib/client/sendJson";
import { likeLine } from "@/lib/writing/kindWords";
import ShareSheet from "./ShareSheet";

const BUTTON = "btn btn-ghost w-full min-w-0 px-2";

/**
 * Like, Comment and Share under one piece of writing. `social`: { liked,
 * names, likes, everyone, own, canShareOnWall, shared }. `commentsHref`: where
 * the comments are. The writer has "Likes and comments" instead of Like.
 */
export default function LikeBar({ id, title, writerName, social, commentsHref, onChange }) {
  const [liked, setLiked] = useState(Boolean(social.liked));
  const [seen, setSeen] = useState(social.liked);
  const [busy, setBusy] = useState(false);
  const [sharing, setSharing] = useState(false);
  // The server's newer answer wins over what was tapped here before.
  if (seen !== social.liked) { setSeen(social.liked); setLiked(Boolean(social.liked)); }

  const like = async () => {
    const next = !liked;
    setLiked(next);
    setBusy(true);
    try {
      await sendJson("POST", `/api/writing-social/${id}`, { action: next ? "LIKE" : "UNLIKE" });
      onChange?.();
    } catch (reason) {
      setLiked(!next);
      await showMessage({ title: "That did not work", message: reason.message });
    } finally {
      setBusy(false);
    }
  };
  // What was tapped here counts at once.
  const line = likeLine({ ...social, liked, likes: (social.likes || 0) - (social.liked ? 1 : 0) + (liked ? 1 : 0) });

  return (
    <div className="border-t border-line">
      {line && <p className="px-4 pt-2 text-sm text-muted">{line}</p>}
      <div className="grid grid-cols-3 p-1">
        {social.own ? (
          <Link href={`/student/writing/${id}/readers`} className={BUTTON}><ChartNoAxesColumn aria-hidden /> Likes</Link>
        ) : (
          <button type="button" onClick={like} disabled={busy} aria-pressed={liked} className={`${BUTTON} ${liked ? "!text-brand-strong" : ""}`}>
            <ThumbsUp aria-hidden fill={liked ? "currentColor" : "none"} /> {liked ? "Liked" : "Like"}
          </button>
        )}
        <Link href={commentsHref} className={BUTTON}><MessageSquareText aria-hidden /> Comment</Link>
        <button type="button" onClick={() => setSharing(true)} className={BUTTON}><Share2 aria-hidden /> Share</button>
      </div>
      {sharing && (
        <ShareSheet id={id} title={title} writerName={writerName} everyone={social.everyone} onWall={Boolean(social.canShareOnWall) && !social.own} shared={Boolean(social.shared)} onShared={onChange} onClose={() => setSharing(false)} />
      )}
    </div>
  );
}
