import { trainingWords } from "@/lib/freeTraining/training";
import styles from "./FreeTraining.module.css";

const COLOURS = ["#fbab00", "#d92a25", "#ffffff", "#5cc8ff"];
const CONFETTI = Array.from({ length: 18 }, (_, i) => ({ left: `${(i * 37 + 5) % 97}%`, background: COLOURS[i % 4], animationDelay: `${(i * 0.17) % 1.6}s` }));

/** The offer, drawn the same in the pop-up and on the training's page. */
export default function TrainingPoster({ language = "en", as: Title = "h2" }) {
  const words = trainingWords(language);
  // Nepali letters join, so a Nepali word moves as one.
  const letters = language === "ne" ? [words.free] : [...words.free];
  return (
    <div className={styles.poster}>
      <div className={styles.rays} aria-hidden="true" />
      {CONFETTI.map((style, i) => <i key={i} className={styles.confetti} style={style} aria-hidden="true" />)}
      <span className={styles.event}>{words.event}</span>
      <Title className={styles.title}>{words.title}</Title>
      <p className={styles.free} data-long={language === "ne" || undefined} aria-label={words.free}>
        {letters.map((letter, i) => <span key={i} aria-hidden="true" style={{ animationDelay: `${i * 0.09}s` }}>{letter}</span>)}
      </p>
      <p className={styles.ribbon}>{words.forWhom}</p>
      <p className={styles.seats}>{words.onlySeats}</p>
    </div>
  );
}
