"use client";

import { readJson } from "@/lib/client/readJson";
import { useCallback, useEffect, useState } from "react";
import { Check, ChevronDown, Copy as FiCopy, Download, Plus as FiPlus, Trash2 as FiTrash2 } from "lucide-react";
import AppDate from "@/components/common/AppDate";
import { GENERAL_INQUIRY_FIELDS, HONEYPOT_FIELD, admissionFields } from "@/lib/admissions/inquiryForms";
import { KEY_PLACEHOLDER, WEBSITE_API_ENDPOINTS, websiteApiGuide } from "@/lib/public/websiteApiGuide";
import { askConfirm, showMessage } from "@pravyo/ui/dialogs";

/** The websites connected now. A key that was disconnected is not listed any more. */
export function WebsiteKeys({ keys, onRevoke, disabled = false }) {
  const active = keys.filter((key) => !key.revokedAt);
  if (!active.length) return null;
  return (
    <div className="mt-5">
      <h3 className="label">Connected websites</h3>
      <ul className="m-0 list-none divide-y divide-line rounded-card border border-line p-0">
        {active.map((key) => (
          <li key={key._id} className="flex items-center gap-3 py-2 pl-4 pr-1.5">
            <span className="min-w-0 flex-1">
              <span className="block break-words text-sm font-semibold text-ink">{key.name}</span>
              <span className="block text-xs text-muted">
                Key ending {key.lastFour}
                {"\u00a0· "}
                {key.lastUsedAt ? <>Last used <AppDate value={key.lastUsedAt} /></> : <>Added <AppDate value={key.createdAt} /></>}
              </span>
            </span>
            <button type="button" onClick={() => onRevoke(key._id)} disabled={disabled} className="btn-icon btn-ghost shrink-0 text-muted" aria-label={`Disconnect ${key.name}`}>
              <FiTrash2 aria-hidden />
            </button>
          </li>
        ))}
      </ul>
    </div>
  );
}

function FieldTable({ title, fields }) {
  return (
    <div className="mt-4 overflow-hidden rounded-card border border-line-strong">
      <p className="border-b border-line-strong bg-surface px-4 py-2 text-sm font-semibold text-ink">{title}</p>
      <table className="phone-rows w-full text-left text-xs">
        <thead className="bg-surface-2 text-muted">
          <tr>
            {["Field", "Label", "Type", "Required", "Rules"].map((head) => <th key={head} className="px-3 py-2 font-semibold">{head}</th>)}
          </tr>
        </thead>
        <tbody className="divide-y divide-line">
          {fields.map((field) => {
            const rules = [
              field.minLength ? `min ${field.minLength}` : "",
              field.maxLength ? `max ${field.maxLength}` : "",
              field.options ? field.options.join(" / ") : "",
            ].filter(Boolean).join("\u00a0· ");
            return (
              <tr key={field.name}>
                <td data-cell="main" className="px-3 py-2"><code className="font-semibold text-ink">{field.name}</code></td>
                <td data-label="Label" className="px-3 py-2 text-ink">{field.label}</td>
                <td data-label="Type" className="px-3 py-2 text-body">{field.type}</td>
                <td data-label="Required" className="px-3 py-2 text-body">{field.required ? "Yes" : "No"}</td>
                {rules ? <td data-label="Rules" className="px-3 py-2 text-muted">{rules}</td> : <td className="max-sm:hidden" />}
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}

export default function WebsiteApiKeysPanel() {
  const [keys, setKeys] = useState([]);
  const [name, setName] = useState("Official school website");
  const [newKey, setNewKey] = useState("");
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [downloading, setDownloading] = useState(false);
  const [message, setMessage] = useState("");
  const [keyError, setKeyError] = useState("");
  const [origin, setOrigin] = useState("");

  const load = useCallback(async () => {
    try {
      const response = await fetch("/api/school/settings/api-keys", {
        cache: "no-store",
      });
      const json = await readJson(response);
      if (!response.ok) throw new Error(json.message || "Could not load API keys");
      setKeys(json.data || []);
    } catch (error) {
      setMessage(error.message);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    const timer = setTimeout(() => {
      setOrigin(window.location.origin);
      void load();
    }, 0);
    return () => clearTimeout(timer);
  }, [load]);

  const apiBase = `${origin || "https://www.praavyo.com"}/api/v1/website`;
  const exampleKey = newKey || KEY_PLACEHOLDER;
  const envExample = `PRAAVYO_API_URL=${apiBase}\nPRAAVYO_API_KEY=${exampleKey}`;
  const curlExample = `curl "${apiBase}/notices?page=1&limit=10" \\\n  -H "Authorization: Bearer ${exampleKey}"`;
  const javascriptExample = `const response = await fetch(
  \`\${process.env.PRAAVYO_API_URL}/notices?page=1&limit=10\`,
  {
    headers: {
      Authorization: \`Bearer \${process.env.PRAAVYO_API_KEY}\`,
    },
  }
);

if (!response.ok) throw new Error(\`Praavyo API: \${response.status}\`);
const { data } = await readJson(response);
console.log(data.items);`;
  const inquiryExample = `// On your website's server, when the contact or admission form is sent:
await fetch(\`\${process.env.PRAAVYO_API_URL}/inquiries\`, {
  method: "POST",
  headers: {
    Authorization: \`Bearer \${process.env.PRAAVYO_API_KEY}\`,
    "Content-Type": "application/json",
    "X-Visitor-IP": visitorIp, // the visitor's IP, for fair rate limits
  },
  body: JSON.stringify({
    type: "GENERAL", // or "ADMISSION"
    name: "Sita Sharma",
    email: "sita@gmail.com",
    phone: "9841234567",
    subject: "School bus routes",
    message: "Does the school bus come to Baneshwor?",
  }),
});

// Admission (always accepted; while closed it is for next year and the
// answer is { data: { forNextYear: true } }):
// { type: "ADMISSION", studentName, grade, guardianName, phone,
//   dateOfBirth?, gender?, previousSchool?, guardianRelation?,
//   email?, address?, message? }
// Build both forms from GET /forms so the fields always match.`;

  const fullGuide = websiteApiGuide({ apiBase, apiKey: exampleKey });

  const create = async () => {
    setBusy(true);
    setKeyError("");
    setNewKey("");
    try {
      const response = await fetch("/api/school/settings/api-keys", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name }),
      });
      const json = await readJson(response);
      if (!response.ok) throw new Error(json.message || "Could not create API key");
      setNewKey(json.data.apiKey);
      await load();
    } catch (error) {
      setKeyError(error.message);
    } finally {
      setBusy(false);
    }
  };

  const revoke = async (id) => {
    if (!(await askConfirm({ title: "Disconnect this website?", message: "It stops getting news and sending inquiries.", confirmLabel: "Disconnect", tone: "danger" }))) return;
    setBusy(true);
    setMessage("");
    try {
      const response = await fetch(`/api/school/settings/api-keys/${id}`, {
        method: "DELETE",
      });
      const json = await readJson(response);
      if (!response.ok) throw new Error(json.message || "Could not revoke API key");
      await load();
      setMessage("Website disconnected.");
    } catch (error) {
      setMessage(error.message);
    } finally {
      setBusy(false);
    }
  };

  // The developer kit: manual, OpenAPI spec, .env and example clients. Uses
  // the key created just now, or asks the server to create one for it.
  const downloadKit = async () => {
    setDownloading(true);
    setMessage("");
    try {
      const response = await fetch("/api/school/settings/api-kit", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(newKey ? { apiKey: newKey } : {}),
      });
      if (!response.ok) {
        const json = await response.json().catch(() => ({}));
        throw new Error(json.message || "The API kit could not be prepared.");
      }
      const blob = await response.blob();
      const disposition = response.headers.get("Content-Disposition") || "";
      const fileName = disposition.match(/filename="([^"]+)"/)?.[1] || "praavyo-api.zip";
      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url;
      link.download = fileName;
      document.body.appendChild(link);
      link.click();
      link.remove();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
      setMessage("Kit downloaded. Send it privately to the person who makes your website.");
      if (!newKey) await load();
    } catch (error) {
      setMessage(error.message);
    } finally {
      setDownloading(false);
    }
  };

  return (
    <section className="card p-4 sm:p-5">
      <h2 className="text-lg">Connect your school website</h2>
      <p className="mt-0.5 max-w-2xl text-sm text-muted">
        Download the kit and send it privately to the person who makes your website. It holds your school&apos;s secret key.
      </p>
      <button type="button" onClick={downloadKit} disabled={downloading} className="btn btn-primary mt-4 w-full sm:w-auto">
        <Download aria-hidden /> {downloading ? "Preparing…" : "Download API kit"}
      </button>
      {message ? <p className="mt-3 text-sm font-medium text-ink" role="status">{message}</p> : null}
      {loading ? <div className="skeleton mt-5 h-14 w-full" /> : <WebsiteKeys keys={keys} onRevoke={revoke} disabled={busy} />}

      <details className="group mt-5 border-t border-line pt-1">
        <summary className="flex min-h-11 cursor-pointer list-none items-center justify-between gap-3 font-semibold text-ink [&::-webkit-details-marker]:hidden">
          For your website developer
          <ChevronDown className="h-5 w-5 shrink-0 text-muted transition-transform group-open:rotate-180" aria-hidden />
        </summary>
        <p className="text-sm text-muted">The kit already has all of this. Keep the key on the website&apos;s server, never in browser code.</p>

        <div className="mt-4 flex flex-col gap-2 sm:flex-row sm:items-end">
          <label className="min-w-0 flex-1">
            <span className="label">Another key, for a second website</span>
            <input value={name} onChange={(event) => setName(event.target.value)} maxLength={80} className="input w-full" />
          </label>
          <button type="button" onClick={create} disabled={busy || !name.trim()} className="btn btn-secondary">
            <FiPlus aria-hidden /> {busy ? "Please wait…" : "Create API key"}
          </button>
        </div>
        {keyError ? <p role="alert" className="mt-3 text-sm text-danger">{keyError}</p> : null}
        {newKey ? (
          <div className="mt-4 rounded-card border border-warning-line bg-warning-soft p-4">
            <p className="text-sm font-semibold text-warning">Copy this key now. It is shown only once.</p>
            <div className="mt-2 flex gap-2">
              <input readOnly value={newKey} aria-label="New API key" className="input min-w-0 flex-1" />
              <CopyButton text={newKey} label="Copy API key" className="btn-icon btn-soft shrink-0" />
            </div>
          </div>
        ) : null}

        <div className="mt-4">
          <CopyButton text={fullGuide} className="btn btn-secondary max-sm:w-full">Copy complete guide</CopyButton>

          <InfoBlock title="API base URL" value={apiBase} />

          <div className="mt-4 overflow-hidden rounded-card border border-line-strong">
            <div className="border-b border-line-strong bg-surface px-4 py-3">
              <p className="text-sm font-semibold text-ink">Available endpoints</p>
              <p className="mt-0.5 text-xs text-muted">
                Add <code>?page=1&amp;limit=12</code> to list endpoints. Maximum 25.
              </p>
            </div>
            {WEBSITE_API_ENDPOINTS.map(([resource, label, detail]) => {
              const endpoint = `${apiBase}/${resource}`;
              return (
                <div
                  key={resource}
                  className="flex items-center gap-3 border-b border-line-strong px-4 py-3 last:border-0"
                >
                  <div className="min-w-0 flex-1">
                    <p className="text-xs text-muted">{label}</p>
                    <code className="block truncate text-xs text-ink">GET {endpoint}</code>
                    {detail ? <code className="block truncate text-xs text-muted">GET {endpoint}/&lt;id&gt;</code> : null}
                  </div>
                  <CopyButton text={endpoint} label={`Copy ${label} endpoint`} />
                </div>
              );
            })}
            <div className="flex items-center gap-3 px-4 py-3">
              <div className="min-w-0 flex-1">
                <p className="text-xs text-muted">Send a general or admission inquiry</p>
                <code className="block truncate text-xs text-ink">POST {apiBase}/inquiries</code>
              </div>
              <CopyButton text={`${apiBase}/inquiries`} label="Copy inquiries endpoint" />
            </div>
          </div>

          <CodeBlock title="1. Website server environment (.env)" code={envExample} />
          <CodeBlock title="2. Test with cURL" code={curlExample} />
          <CodeBlock title="3. Server-side JavaScript (read)" code={javascriptExample} />
          <FieldTable title="General inquiry form (GET /forms → general)" fields={GENERAL_INQUIRY_FIELDS} />
          <FieldTable
            title="Admission form (GET /forms → admission; grade options are your school's grades)"
            fields={admissionFields(["Your grades"])}
          />
          <p className="mt-2 text-xs text-muted">
            Also send a hidden field named <code>{HONEYPOT_FIELD}</code>, left empty (spam trap). While admissions are
            closed the form stays on the website with the notice from <code>GET /admission</code>, and applications are
            taken for next year.
          </p>

          <CodeBlock title="4. Send an inquiry or admission application" code={inquiryExample} />

          <p className="mt-4 text-xs leading-5 text-muted">
            The key tells Praavyo which school it is, so requests need no school ID. Only public content is returned. The
            one thing a website can send is POST /inquiries, which arrives in your Inquiries as “Through website”.
          </p>
        </div>
      </details>
    </section>
  );
}

/** Copies `text`, and says so on the button itself. */
function CopyButton({ text, label, children, className = "btn-icon btn-ghost shrink-0" }) {
  const [copied, setCopied] = useState(false);
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      showMessage({ title: "Copy this", value: text });
    }
  };
  return (
    <button type="button" onClick={copy} className={className} aria-label={label}>
      {copied ? <Check aria-hidden /> : <FiCopy aria-hidden />}
      {children && (copied ? "Copied" : children)}
    </button>
  );
}

function InfoBlock({ title, value }) {
  return (
    <div className="mt-4 flex items-center gap-3 rounded-card border border-line-strong bg-surface py-2 pl-4 pr-1.5">
      <div className="min-w-0 flex-1">
        <p className="text-xs font-semibold text-subtle">{title}</p>
        <code className="mt-1 block break-all text-xs text-ink">{value}</code>
      </div>
      <CopyButton text={value} label={`Copy ${title}`} />
    </div>
  );
}

function CodeBlock({ title, code }) {
  return (
    <div className="mt-4 overflow-hidden rounded-card border border-line-strong">
      <div className="flex items-center justify-between bg-surface px-4 py-2">
        <p className="text-xs font-semibold text-ink">{title}</p>
        <CopyButton text={code} label={`Copy ${title}`} />
      </div>
      <pre className="overflow-x-auto bg-surface p-4 text-xs leading-5 text-ink">
        <code>{code}</code>
      </pre>
    </div>
  );
}
