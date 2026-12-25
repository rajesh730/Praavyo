"use client";

/** Small form pieces shared by the steps of the event editor. */

export function Field({ name, label, optional = false, problem, hint, wide = false, children }) {
  return (
    <div className={wide ? "sm:col-span-2" : ""}>
      <label htmlFor={`event-${name}`} className="label">
        {label} {optional && <span className="font-normal text-muted">(optional)</span>}
      </label>
      {children}
      {problem ? (
        <p id={`event-${name}-problem`} role="alert" className="mt-1 text-sm text-danger">{problem}</p>
      ) : (
        hint && <p className="mt-1 text-sm text-muted">{hint}</p>
      )}
    </div>
  );
}

/** One choice out of a few, each with a line saying what it means. */
export function ChoiceList({ label, options, value, onChange, disabled = false, columns = "sm:grid-cols-2" }) {
  return (
    <fieldset className="m-0 min-w-0 border-0 p-0 sm:col-span-2" disabled={disabled}>
      <legend className="label">{label}</legend>
      <div className={`grid gap-2 ${columns}`}>
        {options.map(([key, name, help]) => {
          const on = value === key;
          return (
            <button
              key={key}
              type="button"
              aria-pressed={on}
              onClick={() => onChange(key)}
              className={`flex min-h-13 items-center gap-3 rounded-control border px-3 py-2.5 text-left transition-colors disabled:opacity-60 ${on ? "border-brand bg-brand-soft" : "border-line-strong bg-surface hover:bg-surface-2"}`}
            >
              <span className={`grid h-5 w-5 shrink-0 place-items-center rounded-full border-2 ${on ? "border-brand" : "border-line-strong"}`} aria-hidden>
                {on && <span className="h-2.5 w-2.5 rounded-full bg-brand" />}
              </span>
              <span className="min-w-0">
                <span className="block text-sm font-semibold text-ink">{name}</span>
                {help && <span className="block text-xs text-muted">{help}</span>}
              </span>
            </button>
          );
        })}
      </div>
    </fieldset>
  );
}

export function ReviewCard({ title, rows, onEdit }) {
  return (
    <section className="rounded-card border border-line">
      <header className="flex items-center justify-between border-b border-line py-1 pl-4 pr-1.5">
        <h3 className="text-base">{title}</h3>
        <button type="button" className="btn btn-ghost" onClick={onEdit} aria-label={`Change ${title.toLowerCase()}`}>Change</button>
      </header>
      <dl className="m-0 divide-y divide-line px-4">
        {rows.map(([name, value]) => (
          <div key={name} className="flex gap-3 py-2.5 text-sm">
            <dt className="w-32 shrink-0 text-muted">{name}</dt>
            <dd className="m-0 min-w-0 whitespace-pre-line break-words font-medium text-ink">{value}</dd>
          </div>
        ))}
      </dl>
    </section>
  );
}

/**
 * "Teachers who manage this event": the chosen teachers see Manage Event on
 * their dashboard and can run rounds, participants and results. Everyone else
 * only sees the event listed.
 */
export function EventManagersPicker({ teachers, selected, onToggle, query, onQuery }) {
  const needle = query.trim().toLowerCase();
  const shown = teachers.filter(
    (teacher) =>
      !needle ||
      [teacher.name, teacher.username, teacher.designation]
        .filter(Boolean)
        .some((value) => value.toLowerCase().includes(needle))
  );

  return (
    <fieldset className="m-0 min-w-0 border-0 p-0 sm:col-span-2">
      <legend className="label">
        Teachers who manage it <span className="font-normal text-muted">(optional, {selected.length} chosen)</span>
      </legend>
      <p className="mb-2 text-sm text-muted">Leave this empty to manage the event yourself.</p>
      {teachers.length === 0 ? (
        <p className="text-sm text-muted">No active teachers at your school yet.</p>
      ) : (
        <div className="rounded-control border border-line-strong">
          {teachers.length > 8 && (
            <div className="border-b border-line p-2">
              <input
                type="search"
                value={query}
                onChange={(event) => onQuery(event.target.value)}
                onKeyDown={(event) => event.key === "Enter" && event.preventDefault()}
                placeholder="Search teachers"
                aria-label="Search teachers"
                className="input w-full"
              />
            </div>
          )}
          <ul className="m-0 max-h-64 list-none divide-y divide-line overflow-y-auto p-0 px-3">
            {shown.map((teacher) => {
              const id = String(teacher._id);
              return (
                <li key={id}>
                  <label className="flex min-h-12 cursor-pointer items-center gap-3 py-2 text-sm">
                    <input type="checkbox" checked={selected.includes(id)} onChange={() => onToggle(id)} />
                    <span className="min-w-0 flex-1">
                      <span className="block truncate font-medium text-ink">{teacher.name}</span>
                      {(teacher.designation || teacher.username) && (
                        <span className="block truncate text-xs text-muted">
                          {[teacher.designation, teacher.username].filter(Boolean).join("\u00a0· ")}
                        </span>
                      )}
                    </span>
                  </label>
                </li>
              );
            })}
            {shown.length === 0 && <li className="py-3 text-sm text-muted">No teacher matches “{query}”.</li>}
          </ul>
        </div>
      )}
    </fieldset>
  );
}
