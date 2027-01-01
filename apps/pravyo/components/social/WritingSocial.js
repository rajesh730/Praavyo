"use client";

import useWritingSocial from "@/lib/client/useWritingSocial";
import Comments from "./Comments";
import LikeBar from "./LikeBar";

/** Under a piece that is open to read: like, share, and the comments. Nothing while it cannot load, so the text stands alone. */
export default function WritingSocial({ id, teacher = false }) {
  const { social, again, busy, act } = useWritingSocial(id);
  if (!social) return null;
  return (
    <section aria-label="Likes and comments" className="card mx-auto max-w-3xl overflow-hidden">
      <div className="-mt-px">
        <LikeBar id={id} title={social.title} writerName={social.writerName} social={{ ...social, own: social.writer }} commentsHref="#comments" onChange={again} />
      </div>
      <div id="comments" className="scroll-mt-20 border-t border-line p-4 sm:p-5">
        <Comments social={social} teacher={teacher} busy={busy} act={act} />
      </div>
    </section>
  );
}
