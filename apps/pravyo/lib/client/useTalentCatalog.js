"use client";

import { useMemo, useState } from "react";
import useAnswer from "@/lib/client/useAnswer";

/** The talents to choose from, and `add(category, item)` for one just added, so it can be chosen at once. */
export default function useTalentCatalog() {
  const { answer, error } = useAnswer("/api/talent-discovery/categories");
  const [added, setAdded] = useState([]);
  const categories = useMemo(() => (answer?.data?.categories || []).map((row) => {
    const fresh = added.filter(([category, item]) => category === row.value && !row.items.includes(item)).map(([, item]) => item);
    if (fresh.length === 0) return row;
    // "Other …" stays the last choice.
    const last = row.items.findIndex((item) => /^other\b/i.test(item));
    const place = last === -1 ? row.items.length : last;
    return { ...row, items: [...row.items.slice(0, place), ...fresh, ...row.items.slice(place)], addedItems: [...(row.addedItems || []), ...fresh] };
  }), [answer, added]);
  return { categories, error, add: (category, item) => setAdded((current) => [...current, [category, item]]) };
}
