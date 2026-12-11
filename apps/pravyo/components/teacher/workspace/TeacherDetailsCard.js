'use client';

import { useState } from 'react';
import { useSession } from 'next-auth/react';
import { Pencil } from 'lucide-react';
import Input from '@/components/ui/Input';
import { Initials } from './ui';

/**
 * The teacher's own details, with an editor for name, email and phone
 * (/api/teacher/profile). Shared by My Profile on the dashboard and by My
 * Journey, which a teacher who left every school still opens.
 *
 * `rows` adds read-only lines after the teacher's own (designation, school);
 * `children` renders at the bottom of the card (e.g. Switch school).
 */
export default function TeacherDetailsCard({ teacher: loaded, subtitle, rows = [], note, onSaved, children }) {
  const { update: refreshSession } = useSession();
  // Saved details show at once, before the parent's reload comes back.
  const [saved, setSaved] = useState(null);
  const teacher = { ...loaded, ...saved };
  const [editing, setEditing] = useState(false);
  const [form, setForm] = useState({ name: '', email: '', phone: '' });
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState({ type: '', text: '' });

  const startEditing = () => {
    setForm({ name: teacher.name || '', email: teacher.email || '', phone: teacher.phone || '' });
    setMessage({ type: '', text: '' });
    setEditing(true);
  };

  const saveDetails = async (event) => {
    event.preventDefault();
    setBusy(true);
    setMessage({ type: '', text: '' });
    try {
      const response = await fetch('/api/teacher/profile', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(form),
      });
      const payload = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(payload.message || 'Your details could not be saved.');
      setSaved(payload.data?.teacher || form);
      setEditing(false);
      setMessage({ type: 'success', text: 'Your details are saved.' });
      // New name in the header, and fresh data for the page.
      await refreshSession?.({});
      onSaved?.();
    } catch (reason) {
      setMessage({ type: 'error', text: reason.message });
    } finally {
      setBusy(false);
    }
  };

  const details = [
    ['Name', teacher.name],
    ['Username', teacher.username],
    ['Email', teacher.email],
    ['Phone', teacher.phone],
    ...rows,
  ].filter(([, value]) => value);

  return (
    <section className="rounded-card border border-line-strong bg-surface p-4 shadow-card">
      <div className="flex items-center gap-3">
        <Initials name={teacher.name} large />
        <div className="min-w-0">
          <h2 className="truncate font-semibold text-ink">{teacher.name}</h2>
          <p className="truncate text-sm font-semibold text-muted">{subtitle || 'Teacher'}</p>
        </div>
      </div>

      {editing ? (
        <form onSubmit={saveDetails} className="mt-4 space-y-3 border-t border-line pt-4">
          <Input label="Full name" name="name" value={form.name} maxLength={120} required disabled={busy}
            autoComplete="name" onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))} />
          <Input label="Email" name="email" type="email" value={form.email} required disabled={busy}
            autoComplete="email" onChange={(e) => setForm((f) => ({ ...f, email: e.target.value }))} />
          <Input label="Phone" name="phone" type="tel" value={form.phone} maxLength={30} disabled={busy}
            autoComplete="tel" onChange={(e) => setForm((f) => ({ ...f, phone: e.target.value }))} />
          {message.type === 'error' && <p className="text-sm text-danger">{message.text}</p>}
          <div className="flex gap-2">
            <button type="submit" disabled={busy} className="btn btn-primary btn-sm flex-1">
              {busy ? 'Saving...' : 'Save details'}
            </button>
            <button type="button" disabled={busy} onClick={() => setEditing(false)} className="btn btn-secondary btn-sm">
              Cancel
            </button>
          </div>
        </form>
      ) : (<>
        <dl className="mt-4 divide-y divide-line border-t border-line">
          {details.map(([label, value]) => (
            <div key={label} className="grid grid-cols-[6.5rem_minmax(0,1fr)] gap-2 py-2.5 text-sm">
              <dt className="text-2xs font-semibold uppercase leading-5 text-muted">{label}</dt>
              <dd className="break-words font-semibold text-ink">{value}</dd>
            </div>
          ))}
        </dl>

        {message.type === 'success' && (
          <p className="mt-3 rounded-control bg-success-soft px-3 py-2 text-sm text-ink">{message.text}</p>
        )}
        <button type="button" onClick={startEditing} className="btn btn-secondary btn-sm mt-3 inline-flex w-full items-center justify-center gap-1.5">
          <Pencil aria-hidden size={16} /> Edit name, email or phone
        </button>
        {note && (
          <p className="mt-3 rounded-control bg-surface-2 px-3 py-2 text-xs font-semibold text-muted">{note}</p>
        )}
      </>)}
      {children}
    </section>
  );
}
