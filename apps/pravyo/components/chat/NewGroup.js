"use client";

import { useState } from "react";
import ListSearch from "@/components/shared/ListSearch";
import Modal from "@/components/shared/Modal";
import PersonPhoto from "@/components/profile/PersonPhoto";
import { NAME_LETTERS } from "@/lib/chat/chatRules";

export const matching = (people, search) => people.filter(({ name }) => name.toLowerCase().includes(search.trim().toLowerCase()));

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

/** A new group. `start(body)` makes and opens it, or throws why not. */
export default function NewGroup({ classmates, start, onClose }) {
  const [name, setName] = useState("");
  const [picked, setPicked] = useState([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const make = async () => {
    setBusy(true);
    setError("");
    try {
      await start({ name, people: picked });
    } catch (reason) {
      setError(reason.message);
      setBusy(false);
    }
  };
  return (
    <Modal
      title="Make a group" size="sm" keepOpen={busy || Boolean(name)} onClose={onClose}
      footer={<button type="button" disabled={busy || !name.trim() || picked.length < 2} onClick={make} className="btn btn-primary w-full">{busy ? "Making…" : "Make group"}</button>}
    >
      {error && <p role="alert" className="mb-2 text-sm font-medium text-danger">{error}</p>}
      <label className="label" htmlFor="group-name">Name of the group</label>
      <input id="group-name" className="input mb-4 w-full" maxLength={NAME_LETTERS} value={name} onChange={(event) => setName(event.target.value)} placeholder="Science project" />
      <p className="label">Choose at least 2 friends</p>
      <PickPeople people={classmates} picked={picked} onPick={setPicked} />
    </Modal>
  );
}
