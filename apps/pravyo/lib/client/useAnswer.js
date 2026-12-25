"use client";

import { useCallback, useEffect, useState } from "react";
import { sendJson } from "@/lib/client/sendJson";

/**
 * What an address answers, asked again whenever the address changes.
 *
 *   const { answer, error, loading, again } = useAnswer(`/api/…?page=${page}`);
 *
 * The last `answer` stays in sight while the next one is `loading`. `again()`
 * asks the same address once more. `wait`: how long to hold back, for an
 * address that changes while someone is typing.
 */
export default function useAnswer(address, { wait = 0 } = {}) {
  const [round, setRound] = useState(0);
  // With the question it belongs to: another question means it is still loading.
  const [reply, setReply] = useState({});
  const question = `${round} ${address}`;

  useEffect(() => {
    let live = true;
    const timer = setTimeout(() => {
      sendJson("GET", address)
        .then((answer) => ({ answer }), (reason) => ({ error: reason.message }))
        .then((next) => live && setReply({ ...next, question }));
    }, wait);
    return () => { live = false; clearTimeout(timer); };
  }, [address, question, wait]);

  return { answer: reply.answer, error: reply.error, loading: reply.question !== question, again: useCallback(() => setRound((now) => now + 1), []) };
}
