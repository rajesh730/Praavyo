"use client";

import { useEffect, useRef, useState } from "react";
import { Check, X } from "lucide-react";

const Both = ({ text, small = "text-sm" }) => (
  <span className="min-w-0 flex-1 [overflow-wrap:anywhere]">
    <span className="block font-semibold">{text.en}</span>
    <span lang="ne" className={`block ${small} opacity-80`}>{text.ne}</span>
  </span>
);

/** A question after a lesson. After an answer it says why. `next`: what the button then says. */
export default function LessonQuestion({ question, next, onAnswer, onGo }) {
  const [chosen, setChosen] = useState(null);
  const box = useRef(null);
  const go = useRef(null);
  const answered = chosen !== null;
  const right = chosen === question.right;
  useEffect(() => { (answered ? go : box).current?.focus({ preventScroll: true }); }, [answered]);

  const lookOf = (index) => {
    if (!answered) return "border-line bg-surface hover:border-brand";
    if (index === question.right) return "border-success bg-success-soft";
    return index === chosen ? "border-danger bg-danger-soft" : "border-line bg-surface opacity-60";
  };
  return (
    <section ref={box} tabIndex={-1} aria-label="Question" className="absolute inset-x-0 bottom-0 z-10 max-h-[85%] overflow-y-auto overscroll-contain rounded-t-card bg-surface p-4 pb-[max(1rem,env(safe-area-inset-bottom))] text-ink shadow-pop outline-none">
      <p className="flex text-lg leading-snug"><Both text={question.ask} small="text-base" /></p>
      <ul className="m-0 mt-3 grid list-none gap-2 p-0">
        {question.choices.map((choice, index) => (
          <li key={choice.en}>
            <button type="button" disabled={answered} onClick={() => { setChosen(index); onAnswer(index === question.right); }} className={`flex min-h-12 w-full items-center gap-2 rounded-control border-2 px-3 py-1.5 text-left text-ink ${lookOf(index)}`}>
              <Both text={choice} />
              {answered && index === question.right && <Check aria-label="Right answer" className="shrink-0 text-success" />}
              {answered && index === chosen && !right && <X aria-label="Your answer" className="shrink-0 text-danger" />}
            </button>
          </li>
        ))}
      </ul>
      {answered && (
        <div role="status" className="mt-3">
          <p className={`font-bold ${right ? "text-success" : "text-ink"}`}>{right ? "Yes!" : "Not this one."}</p>
          <p className="flex text-sm"><Both text={question.why} /></p>
        </div>
      )}
      {answered && <button ref={go} type="button" onClick={onGo} className="btn btn-primary mt-3 w-full">{next}</button>}
    </section>
  );
}
