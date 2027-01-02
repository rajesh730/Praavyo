"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { MessageCircle } from "lucide-react";
import { showMessage } from "@pravyo/ui/dialogs";
import { MESSAGES_PATH } from "@/lib/chat/chatRules";
import { sendJson } from "@/lib/client/sendJson";

/**
 * Message, on every student's profile (owner, 2027-01-02). `why`: what to say
 * when these two may not write to each other, instead of hiding the button.
 * The server checks it again when the chat opens.
 */
export default function MessageButton({ person, why = "" }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const open = async () => {
    if (why) return showMessage({ title: why });
    setBusy(true);
    try {
      router.push(`${MESSAGES_PATH}?chat=${(await sendJson("POST", "/api/student/messages", { person })).data.id}`);
    } catch (reason) {
      await showMessage({ title: reason.message });
    }
    setBusy(false);
  };
  return <button type="button" disabled={busy} onClick={open} className="btn btn-secondary btn-sm inline-flex items-center gap-2"><MessageCircle aria-hidden size={17} /> Message</button>;
}
