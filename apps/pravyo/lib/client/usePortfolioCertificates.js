"use client";

import { useCallback, useEffect, useState } from "react";
import { readJson } from "@/lib/client/readJson";

export const PORTFOLIO_CHANGED = "praavyo:portfolio-changed";
/** Tell every open portfolio part that an entry was added or removed. */
export const announcePortfolioChange = () => window.dispatchEvent(new Event(PORTFOLIO_CHANGED));

async function call(options) {
  const response = await fetch("/api/portfolio/certificates", { cache: "no-store", ...options });
  const payload = await readJson(response);
  if (!response.ok) throw new Error(payload?.message || "Your certificates could not be loaded.");
  return payload.data;
}

/** The owner's certificates with `added`, and `add(ids)` to put them in the portfolio. */
export default function usePortfolioCertificates() {
  const [certificates, setCertificates] = useState(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    let live = true;
    const load = () => call()
      .then((data) => live && setCertificates(data.certificates))
      .catch((reason) => live && setError(reason.message));
    load();
    window.addEventListener(PORTFOLIO_CHANGED, load);
    return () => { live = false; window.removeEventListener(PORTFOLIO_CHANGED, load); };
  }, []);

  const add = useCallback(async (certificateIds) => {
    setBusy(true);
    setError("");
    try {
      await call({ method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ certificateIds }) });
      announcePortfolioChange();
      return true;
    } catch (reason) {
      setError(reason.message);
      return false;
    } finally {
      setBusy(false);
    }
  }, []);

  return { certificates, error, busy, add };
}
