"use client";

import { useState } from "react";
import { Check, Copy, Download, Eye, EyeOff } from "lucide-react";
import Modal from "@/components/shared/Modal";

/** The login details of a new account, or of several, shown once to hand over. */
export default function CredentialsModal({ isOpen, credentials, onClose }) {
  const [hidden, setHidden] = useState(false);
  const [copied, setCopied] = useState("");
  const accounts = [credentials].flat().filter(Boolean);

  if (!isOpen || accounts.length === 0) return null;

  const detailsOf = (account) => [["Username", account.username], ["Email", account.email], ["Password", account.password]].filter(([, value]) => value);

  const copy = (value, id) => {
    navigator.clipboard?.writeText(value);
    setCopied(id);
    window.setTimeout(() => setCopied(""), 2000);
  };

  const download = () => {
    const text = accounts
      .map((account, index) => [`Account ${index + 1}`, account.name && `Name: ${account.name}`, ...detailsOf(account).map(([label, value]) => `${label}: ${value}`)].filter(Boolean).join("\n"))
      .join("\n\n");
    const link = document.createElement("a");
    link.href = `data:text/plain;charset=utf-8,${encodeURIComponent(`${text}\n\nIMPORTANT: Share securely and change password on first login.`)}`;
    link.download = `credentials-${Date.now()}.txt`;
    link.click();
  };

  return (
    <Modal
      title="Login details"
      size="md"
      keepOpen
      onClose={onClose}
      footer={(
        <>
          <button type="button" onClick={download} className="btn btn-secondary"><Download aria-hidden /> Download</button>
          <button type="button" onClick={onClose} className="btn btn-primary">Done</button>
        </>
      )}
    >
      <p className="mb-3 rounded-control bg-warning-soft px-3 py-2 text-sm text-warning">Share these privately. The password is not shown again.</p>
      <div className="list">
        {accounts.map((account, index) => (
          <div key={account.username || account.email || index} className="p-3">
            {accounts.length > 1 && <p className="mb-1 font-semibold text-ink">{account.name || `Account ${index + 1}`}</p>}
            <dl>
              {detailsOf(account).map(([label, value]) => {
                const id = `${label}-${index}`;
                const name = label.toLowerCase();
                return (
                  <div key={label} className="flex min-h-11 items-center gap-2">
                    <dt className="w-20 shrink-0 text-sm text-muted">{label}</dt>
                    <dd className="min-w-0 flex-1 break-all font-mono text-ink">{label === "Password" && hidden ? "••••••••" : value}</dd>
                    {label === "Password" && (
                      <button type="button" onClick={() => setHidden(!hidden)} className="btn-icon btn-ghost btn-sm" aria-label={hidden ? "Show password" : "Hide password"}>
                        {hidden ? <Eye aria-hidden /> : <EyeOff aria-hidden />}
                      </button>
                    )}
                    <button type="button" onClick={() => copy(value, id)} className="btn-icon btn-ghost btn-sm" aria-label={copied === id ? "Copied" : `Copy ${name}`}>
                      {copied === id ? <Check aria-hidden /> : <Copy aria-hidden />}
                    </button>
                  </div>
                );
              })}
            </dl>
          </div>
        ))}
      </div>
    </Modal>
  );
}
