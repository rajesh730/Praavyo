"use client";

import { useState } from "react";

/**
 * A long list in parts, so a phone is not asked to scroll through all of it:
 *
 *   const [shown, more] = useShowMore(rows);
 *
 * `shown`: the first `step` rows. `more`: the button for the next ones, or
 * nothing when all are shown. `say`: its words in another language.
 */
export default function useShowMore(rows, step = 20, say = (count) => `Show ${count} more`) {
  const [limit, setLimit] = useState(step);
  const left = rows.length - limit;
  const more = left > 0 ? (
    <button type="button" onClick={() => setLimit(limit + step)} className="btn btn-secondary mt-3 w-full">
      {say(Math.min(step, left))}
    </button>
  ) : null;
  return [rows.slice(0, limit), more];
}
