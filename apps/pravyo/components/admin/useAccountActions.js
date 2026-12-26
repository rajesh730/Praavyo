"use client";

import { useState } from "react";
import CredentialsModal from "@/components/auth/CredentialsModal";
import { useNotification } from "@/components/notifications/NotificationSystem";
import AlertBanner from "@/components/ui/AlertBanner";
import ConfirmDialog from "@/components/ui/ConfirmDialog";
import { ACCOUNT_ACTIONS, askAbout } from "@/lib/admin/accounts";
import { sendJson } from "@/lib/client/sendJson";
import EditAccountDialog from "./EditAccountDialog";

/**
 * What Super Admin does to an account. It asks first; a refusal is said in the
 * question itself, and the result in a short message, because the top of the
 * page is out of sight from a row.
 *
 * `ask(action, account)` and `edit(row)` open the box; draw `boxes` once.
 * `onSaved(id, patch)`: what changed on the saved row. `onDeleted(id)`.
 */
export default function useAccountActions(kind, { onSaved, onDeleted }) {
  const say = useNotification();
  const [asking, setAsking] = useState(null);
  const [editing, setEditing] = useState(null);
  const [credentials, setCredentials] = useState(null);

  const confirm = async () => {
    const { action, account } = asking;
    const { status, change = { status }, done } = ACCOUNT_ACTIONS[action];
    setAsking({ ...asking, busy: true, error: "" });
    try {
      if (action === "RESET") {
        const reply = await sendJson(...kind.requests.reset(account.id));
        setCredentials({ name: account.name, email: account.email, ...reply.data.credentials });
      } else if (action === "DELETE") {
        await sendJson(...kind.requests.remove(account.id));
        onDeleted(account.id);
      } else {
        await sendJson(...kind.requests.status(account.id), change);
        onSaved(account.id, change);
      }
      setAsking(null);
      if (action !== "RESET") say.success(`${account.name} ${done}.`);
    } catch (error) {
      // An account with real records is never deleted, however often it is tried.
      setAsking({ action, account, busy: false, error: error.message, blocked: /_HAS_LINKED_DATA$/.test(error.code || "") });
    }
  };

  const boxes = (
    <>
      <ConfirmDialog
        open={Boolean(asking)}
        {...(asking && askAbout(asking.action, kind, asking.account))}
        busy={Boolean(asking?.busy)}
        confirmDisabled={Boolean(asking?.blocked)}
        onClose={() => setAsking(null)}
        onConfirm={confirm}
      >
        {asking?.error && <AlertBanner type="error" message={asking.error} className="mt-3" />}
      </ConfirmDialog>
      {editing && (
        <EditAccountDialog
          kind={kind}
          row={editing}
          onClose={() => setEditing(null)}
          onSaved={(id, saved) => {
            onSaved(id, saved);
            setEditing(null);
            say.success("Details saved.");
          }}
        />
      )}
      <CredentialsModal isOpen={Boolean(credentials)} credentials={credentials} onClose={() => setCredentials(null)} />
    </>
  );

  return { ask: (action, account) => setAsking({ action, account }), edit: setEditing, boxes };
}
