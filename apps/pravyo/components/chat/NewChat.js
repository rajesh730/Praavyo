"use client";

import { useState } from "react";
import { Users } from "lucide-react";
import ListSearch from "@/components/shared/ListSearch";
import Modal from "@/components/shared/Modal";
import PersonPhoto from "@/components/profile/PersonPhoto";
import { NAME_LETTERS } from "@/lib/chat/chatRules";

const matching = (people, search) => people.filter(({ name }) => name.toLowerCase().includes(search.trim().toLowerCase()));

/** Classmates with a box to tick. */
export function PickPeople({ people, picked, onPick }) {
  const [search, setSearch] = useState("");
  const shown = matching(people, search);
  const turn = (id) => onPick(picked.includes(id) ? picked.filter((one) => one !== id) : [...picked, id]);
  return (
    <div>
      {people.length > 8 && <div className="mb-2"><ListSearch label="Search a friend" search={search} onSearch={setSearch} onClear={() => setSearch("")} /></div>}
      <ul className="m-0 list-none divide-y divide-line p-0">
        {shown.map(({ id, name }) => (
          <li key={id}>
            <label className="flex min-h-12 cursor-pointer items-center gap-3 py-1.5 text-ink">
              <PersonPhoto name={name} size={36} />
              <span className="min-w-0 flex-1 [overflow-wrap:anywhere]">{name}</span>
              <input type="checkbox" checked={picked.includes(id)} onChange={() => turn(id)} className="h-5 w-5" />
            </label>
          </li>
        ))}
      </ul>
      {shown.length === 0 && <p className="py-4 text-center text-sm text-muted">Nobody found</p>}
    </div>
  );
}

/** Whom to write to: one classmate, or a new group. `start(body)` opens the chat, or throws why not. */
export default function NewChat({ classmates, start, onClose, group: startWithGroup = false }) {
  const [group, setGroup] = useState(startWithGroup);
  const [search, setSearch] = useState("");
  const [name, setName] = useState("");
  const [picked, setPicked] = useState([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const go = async (body) => {
    setBusy(true);
    setError("");
    try {
      await start(body);
    } catch (reason) {
      setError(reason.message);
      setBusy(false);
    }
  };
  const problem = error && <p role="alert" className="mb-2 text-sm font-medium text-danger">{error}</p>;

  if (group) {
    return (
      <Modal
        title="New group" size="sm" keepOpen={busy || Boolean(name)} onClose={onClose}
        footer={<button type="button" disabled={busy || !name.trim() || picked.length < 2} onClick={() => go({ name, people: picked })} className="btn btn-primary w-full">{busy ? "Making…" : "Make group"}</button>}
      >
        {problem}
        <label className="label" htmlFor="group-name">Name of the group</label>
        <input id="group-name" className="input mb-4 w-full" maxLength={NAME_LETTERS} value={name} onChange={(event) => setName(event.target.value)} placeholder="Science project" />
        <p className="label">Choose at least 2 friends</p>
        <PickPeople people={classmates} picked={picked} onPick={setPicked} />
      </Modal>
    );
  }

  const shown = matching(classmates, search);
  return (
    <Modal title="New message" size="sm" keepOpen={busy} onClose={onClose}>
      {problem}
      {classmates.length > 1 && (
        <button type="button" onClick={() => setGroup(true)} className="mb-2 flex min-h-12 w-full items-center gap-3 rounded-control py-1.5 text-left font-semibold text-brand-strong hover:bg-surface-2">
          <span className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-brand-soft"><Users aria-hidden size={18} /></span> Make a group
        </button>
      )}
      {classmates.length > 8 && <ListSearch label="Search a friend" search={search} onSearch={setSearch} onClear={() => setSearch("")} />}
      <ul className="m-0 list-none divide-y divide-line p-0">
        {shown.map((person) => (
          <li key={person.id}>
            <button type="button" disabled={busy} onClick={() => go({ person: person.id })} className="flex min-h-12 w-full items-center gap-3 py-1.5 text-left text-ink hover:bg-surface-2">
              <PersonPhoto name={person.name} size={36} /><span className="min-w-0 flex-1 [overflow-wrap:anywhere]">{person.name}</span>
            </button>
          </li>
        ))}
      </ul>
      {shown.length === 0 && <p className="py-4 text-center text-sm text-muted">{classmates.length ? "Nobody found" : "Nobody else from your class is on Praavyo yet."}</p>}
    </Modal>
  );
}
