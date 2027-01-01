"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Check, Images } from "lucide-react";
import { CareerPicture } from "@/components/career/CareerPage";
import EmptyState from "@/components/shared/EmptyState";
import AlertBanner from "@/components/ui/AlertBanner";
import LoadingState from "@/components/ui/LoadingState";
import { sendJson } from "@/lib/client/sendJson";
import useAnswer from "@/lib/client/useAnswer";
import { MAX_BEST } from "@/lib/students/career";
import { PROFILE_PATH } from "@/lib/students/studentScreens";

function Picker({ items, start }) {
  const router = useRouter();
  const [chosen, setChosen] = useState(start);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const full = chosen.length >= MAX_BEST;

  const save = async () => {
    setBusy(true);
    setError("");
    try {
      await sendJson("PATCH", "/api/student/career", { best: chosen });
      router.push(PROFILE_PATH);
    } catch (reason) {
      setError(reason.message);
      setBusy(false);
    }
  };

  return (
    <div className="space-y-4">
      <p className="text-body">Choose up to {MAX_BEST}. People see these first, in the order you choose.</p>
      <div className="grid grid-cols-2 gap-3 md:grid-cols-3">
        {items.map((item) => {
          const at = chosen.indexOf(item.key);
          return (
            <button key={item.key} type="button" aria-pressed={at >= 0} disabled={busy || (at < 0 && full)}
              onClick={() => setChosen((now) => (at >= 0 ? now.filter((key) => key !== item.key) : [...now, item.key]))}
              className={`relative flex flex-col overflow-hidden rounded-card border bg-surface text-left transition-colors disabled:opacity-50 ${at >= 0 ? "border-brand ring-1 ring-brand" : "border-line hover:border-brand-line"}`}>
              <CareerPicture itemKey={item.key} url={item.image} />
              {at >= 0 && <span className="absolute right-2 top-2 flex h-7 min-w-7 items-center justify-center gap-0.5 rounded-full bg-brand px-1.5 text-sm font-semibold text-white"><Check aria-hidden size={14} />{at + 1}</span>}
              <span className="block p-3 [overflow-wrap:anywhere]"><span className="block text-xs text-muted">{item.type}</span><span className="line-clamp-2 font-semibold text-ink">{item.title}</span></span>
            </button>
          );
        })}
      </div>
      {error && <AlertBanner type="error" message={error} />}
      <button type="button" onClick={save} disabled={busy} className="btn btn-primary max-sm:w-full">{busy ? "Saving..." : "Save"}</button>
    </div>
  );
}

/** Up to three things people see first, chosen from what is already there. */
export default function BestWorkPicker() {
  const { answer, error } = useAnswer("/api/student/career");
  if (error) return <AlertBanner type="error" message={error} />;
  if (!answer) return <LoadingState title="Loading your work" />;
  const { canBeBest, chosenBest } = answer.data.page;
  if (!canBeBest.length) return <div className="card"><EmptyState icon={Images} title="Nothing to choose yet" description="Your projects, writing and certificates come here." /></div>;
  return <Picker items={canBeBest} start={chosenBest} />;
}
