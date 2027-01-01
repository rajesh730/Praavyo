"use client";

import { useState } from "react";
import { useSession } from "next-auth/react";
import { Link2, MessageCircle, MessagesSquare, Newspaper } from "lucide-react";
import SendInMessage from "@/components/chat/SendInMessage";
import Modal from "@/components/shared/Modal";
import { sendJson } from "@/lib/client/sendJson";

/** The address that is given away: anyone can open public writing, the rest asks to sign in. */
export const shareAddress = (id, everyone) => (everyone ? `/writings/${id}` : `/student/school-wall/${id}`);

function Choice({ icon: Icon, title, about, ...button }) {
  return (
    <button type="button" {...button} className="flex min-h-14 w-full items-center gap-3 rounded-control border border-line px-3.5 py-2.5 text-left transition-colors hover:bg-surface-2 disabled:opacity-60">
      <Icon aria-hidden size={20} className="shrink-0 text-brand" />
      <span className="min-w-0 flex-1">
        <strong className="block font-semibold text-ink">{title}</strong>
        {about && <span className="block text-sm text-muted">{about}</span>}
      </span>
    </button>
  );
}

/** Where to share a piece of writing. `onWall`: this student can put it on their school's Wall; `shared`: already there. */
export default function ShareSheet({ id, title, writerName, everyone, onWall = false, shared = false, onClose, onShared }) {
  const { data: session } = useSession();
  const [sending, setSending] = useState(false);
  const [said, setSaid] = useState("");
  const [busy, setBusy] = useState(false);
  const [isShared, setIsShared] = useState(shared);
  const address = () => `${window.location.origin}${shareAddress(id, everyone)}`;

  const wall = async () => {
    setBusy(true);
    try {
      await sendJson("POST", `/api/writing-social/${id}`, { action: isShared ? "UNSHARE" : "SHARE" });
      setSaid(isShared ? "Taken off." : "It is on top of the Wall now.");
      setIsShared(!isShared);
      onShared?.();
    } catch (reason) {
      setSaid(reason.message);
    } finally {
      setBusy(false);
    }
  };
  const send = async () => {
    const text = `“${title}” by ${writerName}`;
    try {
      if (navigator.share) return await navigator.share({ title, text, url: address() });
      window.open(`https://wa.me/?text=${encodeURIComponent(`${text}\n${address()}`)}`, "_blank", "noopener,noreferrer");
    } catch { /* They closed the phone's own list. */ }
    return undefined;
  };
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(address());
      setSaid("Link copied.");
    } catch {
      setSaid(address());
    }
  };

  if (sending) return <SendInMessage writing={id} title={title} onBack={() => setSending(false)} onClose={onClose} />;
  return (
    <Modal title="Share this writing" size="sm" onClose={onClose}>
      <div className="space-y-2">
        {session?.user?.role === "STUDENT" && session.user.messages && <Choice icon={MessagesSquare} title="Send in Messages" about="To your friends on Praavyo" onClick={() => setSending(true)} />}
        {onWall && <Choice icon={Newspaper} title={isShared ? "Take my share off the Wall" : "Share on the Wall"} about={isShared ? "" : `With ${writerName}'s name on it`} disabled={busy} onClick={wall} />}
        <Choice icon={MessageCircle} title="Send by WhatsApp or Viber" about="To your family or friends" onClick={send} />
        <Choice icon={Link2} title="Copy link" onClick={copy} />
        {!everyone && <p className="pt-1 text-sm text-muted">Only students of this school can open it, after signing in.</p>}
        <p aria-live="polite" className="min-h-5 text-sm font-medium text-ink [overflow-wrap:anywhere]">{said}</p>
      </div>
    </Modal>
  );
}
