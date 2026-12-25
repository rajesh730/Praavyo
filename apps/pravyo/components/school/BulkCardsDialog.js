"use client";
/* eslint-disable react-hooks/set-state-in-effect -- this effect hydrates the selected card data. */

import { readJson } from "@/lib/client/readJson";
import { useCallback, useEffect, useState } from "react";
import { TriangleAlert as FaExclamationTriangle } from "lucide-react";
import Modal from "@/components/shared/Modal";

/**
 * Generate Parent Access Cards for a whole grade, a selection, or the school.
 *
 * A bulk run is **non-destructive**: it gives a Parent ID to guardians who have
 * none and reprints the existing one for everybody else. Nothing a school does
 * here can lock a family out, which is why this dialog no longer carries the
 * warnings it used to — under the old one-time-PIN design every run silently
 * killed the previous batch of cards.
 *
 * Already-connected guardians stay excluded by default, but now purely to save
 * paper. Including them is a reprint, not a reset.
 */
export default function BulkCardsDialog({
  grades,
  selectedStudentIds,
  onClose,
}) {
  const [grade, setGrade] = useState("");
  const [includeActivated, setIncludeActivated] = useState(false);
  const [preview, setPreview] = useState(null);
  const [loading, setLoading] = useState(true);
  const [generating, setGenerating] = useState(false);
  const [error, setError] = useState("");

  const usingSelection = selectedStudentIds?.length > 0;

  const loadPreview = useCallback(async () => {
    if (usingSelection) {
      // A selection is already explicit; the count is what the user ticked.
      setPreview(null);
      setLoading(false);
      return;
    }

    setLoading(true);
    setError("");
    try {
      const url = new URL(
        "/api/school/guardians/cards",
        window.location.origin
      );
      if (grade) url.searchParams.set("grade", grade);

      const res = await fetch(url.toString(), { cache: "no-store" });
      const json = await readJson(res);
      if (!res.ok) throw new Error(json.message || "Could not preview");
      setPreview(json.data);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, [grade, usingSelection]);

  useEffect(() => {
    loadPreview();
  }, [loadPreview]);

  const generate = async () => {
    setGenerating(true);
    setError("");
    try {
      const res = await fetch("/api/school/guardians/cards", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...(usingSelection
            ? { studentIds: selectedStudentIds }
            : grade
              ? { grade }
              : { scope: "ALL" }),
          includeActivated,
        }),
      });
      const json = await readJson(res);
      if (!res.ok) throw new Error(json.message || "Could not generate cards");

      if (!json.data.cards?.length) {
        throw new Error(
          "No cards to print for this selection. Everyone here is already connected."
        );
      }

      // Hand the batch to the print page in memory. PINs must not travel in a
      // URL, and the print page must not be able to re-issue on refresh.
      window.sessionStorage.setItem(
        "pravyo.cardBatch",
        JSON.stringify(json.data)
      );
      window.open("/school/guardians/cards", "_blank", "noopener");
      onClose();
    } catch (err) {
      setError(err.message);
    } finally {
      setGenerating(false);
    }
  };

  const willPrint = usingSelection
    ? selectedStudentIds.length
    : includeActivated
      ? preview?.total
      : preview?.needCard;

  return (
    <Modal
      title="Print parent access cards"
      about="Parents scan the card to sign in."
      size="md"
      onClose={onClose}
      footer={(
        <button type="button" onClick={generate} disabled={generating || loading || willPrint === 0} className="btn btn-primary">
          {generating ? "Making cards…" : `Make ${willPrint ?? 0} card${willPrint === 1 ? "" : "s"}`}
        </button>
      )}
    >
      {usingSelection ? (
        <p className="font-semibold text-ink">{selectedStudentIds.length} student{selectedStudentIds.length === 1 ? "" : "s"} chosen</p>
      ) : (
        <label className="block">
          <span className="label">Which class?</span>
          <select value={grade} onChange={(event) => setGrade(event.target.value)} className="input w-full">
            <option value="">All students</option>
            {grades.map((g) => (
              <option key={g._id} value={g.originalValue || g._id}>{g.name}</option>
            ))}
          </select>
        </label>
      )}

      {loading ? (
        <div className="skeleton mt-3 h-10" />
      ) : preview ? (
        <p className="mt-3 text-sm text-ink">
          <strong>{preview.needCard}</strong> need a card
          {preview.alreadyActivated > 0 && <>&nbsp;· <strong>{preview.alreadyActivated}</strong> already signed in</>}
        </p>
      ) : null}

      {(preview?.alreadyActivated > 0 || usingSelection) && (
        <label className="mt-3 flex cursor-pointer items-start gap-3 rounded-control border border-line p-3">
          <input type="checkbox" checked={includeActivated} onChange={(event) => setIncludeActivated(event.target.checked)} className="mt-0.5 h-5 w-5 shrink-0" />
          <span className="text-sm text-ink">
            Also print for guardians who are already signed in
            <span className="block text-muted">The card they have now keeps working.</span>
          </span>
        </label>
      )}

      {error && <p role="alert" className="mt-3 rounded-control bg-danger-soft px-3 py-2 text-sm text-danger">{error}</p>}

      <p className="mt-3 flex items-start gap-2 rounded-control bg-warning-soft px-3 py-2 text-sm text-warning">
        <FaExclamationTriangle aria-hidden size={16} className="mt-0.5 shrink-0" />
        <span>A card opens that child&apos;s record. Give each one to the guardian named on it.</span>
      </p>
    </Modal>
  );
}
