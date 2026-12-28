import { LEVELS, levelOf, nextLevel } from "@/lib/khoj/khoj";
import { plural } from "@/lib/shared/plural";
import styles from "./Khoj.module.css";

export const Letters = () => <div className={styles.letters} lang="ne" aria-hidden="true"><span>क</span><span>ख</span><span>ज्ञ</span></div>;

/** What Khoj is, how much is saved, and for a student how far they are. */
export default function KhojHero({ totals, me }) {
  const next = me && nextLevel(me.words);
  const from = me ? levelOf(me.words)?.words || 0 : 0;
  return (
    <section className={styles.hero}>
      <Letters />
      <h1 className="text-2xl">Praavyo <span className={styles.gold}>Khoj</span></h1>
      <p className="mt-1 max-w-md">Nepal&apos;s old words are disappearing. Ask your grandparents, and save one here.</p>
      {me ? (
        <div className="mt-4 max-w-md">
          <p className="font-semibold">{plural(me.words, "word")} saved, {me.points} points{me.level && `, ${me.level}`}</p>
          {next && <div className={styles.bar}><span style={{ width: `${Math.max(4, ((me.words - from) / (next.words - from)) * 100)}%` }} /></div>}
          <p className="text-sm">{next ? `${plural(next.words - me.words, "more word")} to become ${next.name}` : `You reached the highest level: ${LEVELS.at(-1).name}`}</p>
        </div>
      ) : null}
      {totals?.words > 0 && (
        <p className={styles.numbers}>
          <span><b>{totals.words}</b>{totals.words === 1 ? "word" : "words"}</span>
          <span><b>{totals.students}</b>{totals.students === 1 ? "student" : "students"}</span>
          <span><b>{totals.districts}</b>{totals.districts === 1 ? "district" : "districts"}</span>
        </p>
      )}
    </section>
  );
}
