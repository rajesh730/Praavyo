"use client";

import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import Link from "next/link";
import { ChevronRight } from "lucide-react";
import Modal from "@/components/shared/Modal";
import TrainingCountdown from "@/components/freeTraining/TrainingCountdown";
import TrainingPoster from "@/components/freeTraining/TrainingPoster";
import useNow from "@/components/freeTraining/useNow";
import { takePopupTurn } from "@/lib/client/popupTurn";
import { countdownTarget, digits, phaseAt, timeLeft, trainingPath, trainingWords } from "@/lib/freeTraining/training";
import styles from "./FreeTraining.module.css";

const SEEN_KEY = "praavyo:free-training-seen";

/** Once a day, and once more when registration opens. */
export const seenMark = (now, phase) => `${new Date(now + 20700000).toISOString().slice(0, 10)} ${phase}`;

function readSeen() {
  try { return window.localStorage.getItem(SEEN_KEY); } catch { return null; }
}
function rememberSeen(mark) {
  try { window.localStorage.setItem(SEEN_KEY, mark); } catch { /* Private mode: it opens again next time. */ }
}

/**
 * The free training on a person's first screen: a pop-up once a day, and a
 * strip with the countdown that stays. Both go away by themselves
 * (lib/freeTraining/training.js). The pop-up waits until no other box is open,
 * so it never covers the question about notifications.
 */
export default function FreeTrainingNotice({ language = "en" }) {
  const now = useNow();
  const [isOpen, setIsOpen] = useState(false);
  const phase = now ? phaseAt(now) : null;
  const shown = phase && phase !== "OVER";

  useEffect(() => {
    if (!shown) return undefined;
    const mark = seenMark(Date.now(), phase);
    if (readSeen() === mark) return undefined;
    const timer = window.setInterval(() => {
      if (!takePopupTurn()) return;
      window.clearInterval(timer);
      rememberSeen(mark);
      setIsOpen(true);
    }, 2500);
    return () => window.clearInterval(timer);
  }, [shown, phase]);

  if (!shown) return null;
  const words = trainingWords(language);
  const target = countdownTarget(phase);
  const left = target ? timeLeft(target, now) : null;
  const close = () => setIsOpen(false);

  return (
    <>
      <Link href={trainingPath(language)} className={`${styles.strip} cas-print-hide`}>
        <span className={styles.stripFree}>{words.free}</span>
        <span className={styles.stripText}>
          {words.title}
          <small>{left ? digits(`${words[phase].count} ${left.days} ${words.days} ${left.hours} ${words.hours} ${left.minutes} ${words.minutes}`, language) : words[phase].lead}</small>
        </span>
        <ChevronRight aria-hidden="true" size={20} />
      </Link>
      {/* On the body: the spacing between parts of a page would lift the box off the bottom. */}
      {isOpen && createPortal(
        <Modal bare keepOpen={false} size="sm" onClose={close} title={words.title}>
          <TrainingPoster language={language} />
          <div className="p-4 sm:p-5">
            <TrainingCountdown phase={phase} now={now} language={language} />
            <Link href={trainingPath(language)} onClick={close} className="btn btn-primary mt-4 w-full">{phase === "OPEN" ? words.grab : words.see}</Link>
            <button type="button" onClick={close} className="btn btn-ghost mt-2 w-full">{words.later}</button>
          </div>
        </Modal>,
        document.body
      )}
    </>
  );
}
