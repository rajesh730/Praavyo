import { countdownTarget, digits, timeLeft, trainingWords } from "@/lib/freeTraining/training";
import styles from "./FreeTraining.module.css";

/** What happens next, when, and how long until then. */
export default function TrainingCountdown({ phase, now, language = "en" }) {
  const words = trainingWords(language);
  const text = words[phase];
  const target = countdownTarget(phase);
  if (!text) return null;
  const left = target && now ? timeLeft(target, now) : null;
  return (
    <div className="text-center">
      <p className="text-lg font-bold text-ink">{text.lead}</p>
      {left && (
        <>
          <p className="mb-2 mt-1 text-body">{text.count}</p>
          <div className={styles.count} role="timer">
            {["days", "hours", "minutes", "seconds"].map((unit) => (
              <span key={unit}><b>{digits(String(left[unit]).padStart(2, "0"), language)}</b>{words[unit]}</span>
            ))}
          </div>
        </>
      )}
      <p className="mt-3 font-semibold text-ink">{text.when}</p>
    </div>
  );
}
