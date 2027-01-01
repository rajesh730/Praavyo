"use client";

import { useState } from "react";
import { showMessage } from "@pravyo/ui/dialogs";
import useAnswer from "@/lib/client/useAnswer";
import { sendJson } from "@/lib/client/sendJson";

/** Likes and comments of one piece. `act(body)` does one thing and reads everything again. */
export default function useWritingSocial(id) {
  const address = `/api/writing-social/${id}`;
  const { answer, error, again } = useAnswer(address);
  const [busy, setBusy] = useState(false);
  const act = async (body) => {
    setBusy(true);
    try {
      await sendJson("POST", address, body);
      again();
      return true;
    } catch (reason) {
      await showMessage({ title: "That did not work", message: reason.message });
      return false;
    } finally {
      setBusy(false);
    }
  };
  return { social: answer?.data, error, again, busy, act };
}
