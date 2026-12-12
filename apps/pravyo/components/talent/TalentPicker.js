"use client";

import { useMemo, useState } from "react";
import { Plus } from "lucide-react";

const ADD_NEW = "__add_new_talent__";
const fold = (value) => String(value || "").replace(/\s+/g, " ").trim().toLowerCase();

/**
 * Talent category + talent, from the live catalogue
 * (GET /api/talent-discovery/categories).
 *
 * With `allowAdd`, the talent list ends with "Add a new talent…": the name is
 * checked against every category while typing (so "Singing" is offered from
 * Music instead of being added again under Dance), then saved with
 * POST /api/talent-discovery/talents and selected. `onCatalogAdd(category,
 * item)` lets the page put the new talent into its catalogue copy.
 *
 * `value` is { category, item }; `onChange` receives the next value.
 */
export default function TalentPicker({
  categories = [],
  value,
  onChange,
  onCatalogAdd,
  allowAdd = false,
  required = false,
  categoryLabel = "Talent category",
  talentLabel = "Talent",
  emptyCategoryLabel = "Choose category",
  emptyTalentLabel = "Choose talent",
}) {
  const [adding, setAdding] = useState(false);
  const [draft, setDraft] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [conflict, setConflict] = useState(null);

  const activeCategory = categories.find((row) => row.value === value.category) || null;

  // Existing talents whose names contain what is being typed, any category.
  const similar = useMemo(() => {
    const needle = fold(draft);
    if (needle.length < 2) return [];
    const rows = [];
    for (const category of categories) {
      for (const item of category.items || []) {
        if (/^other\b/i.test(item)) continue;
        const name = fold(item);
        if (name.includes(needle) || (needle.length >= 4 && needle.includes(name))) {
          rows.push({ category: category.value, categoryLabel: category.label, item, exact: name === needle });
        }
      }
    }
    return rows.sort((a, b) => Number(b.exact) - Number(a.exact)).slice(0, 6);
  }, [categories, draft]);

  const closeAdd = () => {
    setAdding(false);
    setDraft("");
    setError("");
    setConflict(null);
  };

  const choose = (category, item) => {
    onChange({ category, item });
    closeAdd();
  };

  const save = async () => {
    setSaving(true);
    setError("");
    setConflict(null);
    try {
      const res = await fetch("/api/talent-discovery/talents", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ category: value.category, label: draft }),
      });
      const data = await res.json().catch(() => ({}));
      if (res.status === 409 && data.details?.existing) {
        setConflict({ ...data.details.existing, message: data.message });
        return;
      }
      if (!res.ok) throw new Error(data.message || "The talent could not be added.");
      const { category, item } = data.data || {};
      onCatalogAdd?.(category, item);
      choose(category, item);
    } catch (saveError) {
      setError(saveError.message);
    } finally {
      setSaving(false);
    }
  };

  return (
    <>
      <label>
        <span className="label">{categoryLabel}</span>
        <select
          className="input w-full"
          value={value.category}
          onChange={(event) => {
            closeAdd();
            onChange({ category: event.target.value, item: "" });
          }}
          required={required}
        >
          <option value="">{emptyCategoryLabel}</option>
          {categories.map((row) => (
            <option key={row.value} value={row.value}>
              {row.label}
            </option>
          ))}
        </select>
      </label>
      <label>
        <span className="label">{talentLabel}</span>
        <select
          className="input w-full"
          value={adding ? ADD_NEW : value.item}
          onChange={(event) => {
            if (event.target.value === ADD_NEW) {
              setAdding(true);
              onChange({ category: value.category, item: "" });
              return;
            }
            closeAdd();
            onChange({ category: value.category, item: event.target.value });
          }}
          disabled={!activeCategory}
          required={required && !adding}
        >
          <option value="">{activeCategory ? emptyTalentLabel : "Choose category first"}</option>
          {activeCategory?.items?.map((item) => (
            <option key={item} value={item}>
              {item}
              {activeCategory.addedItems?.includes(item) ? " (added by organisers)" : ""}
            </option>
          ))}
          {allowAdd && activeCategory && <option value={ADD_NEW}>+ Add a new talent…</option>}
        </select>
      </label>

      {adding && activeCategory && (
        <div className="rounded-card border border-brand-line bg-brand-soft p-4 sm:col-span-2 lg:col-span-full">
          <p className="text-sm font-semibold text-ink">New talent in {activeCategory.label}</p>
          <p className="mt-1 text-xs text-muted">
            It is added for everyone: schools and students can choose it on their talent profiles too.
          </p>
          <div className="mt-3 flex flex-col gap-2 sm:flex-row">
            <input
              className="input w-full"
              value={draft}
              onChange={(event) => {
                setDraft(event.target.value);
                setError("");
                setConflict(null);
              }}
              onKeyDown={(event) => {
                if (event.key === "Enter") {
                  event.preventDefault();
                  if (draft.trim().length >= 2 && !saving) save();
                }
              }}
              placeholder="Example: Madal, Sarangi, Beatboxing"
              maxLength={60}
              autoFocus
            />
            <div className="flex shrink-0 gap-2">
              <button type="button" className="btn btn-primary inline-flex items-center gap-2" disabled={saving || draft.trim().length < 2} onClick={save}>
                <Plus aria-hidden size={16} />
                {saving ? "Adding..." : "Add talent"}
              </button>
              <button type="button" className="btn btn-secondary" onClick={closeAdd}>
                Cancel
              </button>
            </div>
          </div>
          {similar.length > 0 && (
            <div className="mt-3">
              <p className="text-xs font-semibold text-muted">Already in the list. Use one of these instead?</p>
              <div className="mt-2 flex flex-wrap gap-2">
                {similar.map((row) => (
                  <button
                    key={`${row.category}:${row.item}`}
                    type="button"
                    className={`badge ${row.exact ? "badge-brand" : "badge-neutral"}`}
                    onClick={() => choose(row.category, row.item)}
                  >
                    {row.item} · {row.categoryLabel}
                  </button>
                ))}
              </div>
            </div>
          )}
          {conflict && (
            <div className="mt-3 rounded-control border border-warning-line bg-warning-soft p-3 text-sm text-ink">
              <p>{conflict.message}</p>
              <button type="button" className="btn btn-secondary btn-sm mt-2" onClick={() => choose(conflict.category, conflict.item)}>
                Use {conflict.item} ({conflict.categoryLabel})
              </button>
            </div>
          )}
          {error && <p className="mt-2 text-sm font-semibold text-danger">{error}</p>}
        </div>
      )}
    </>
  );
}
