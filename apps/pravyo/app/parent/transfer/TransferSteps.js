/** Where a transfer stands: the current school lets go, a school is chosen, it admits the child. */
export function TransferSteps({ step, t }) {
  return (
    <ol className="steps">
      {[1, 2, 3].map((number) => (
        <li key={number} className={step > number ? "is-done" : step === number ? "is-now" : undefined} aria-current={step === number ? "step" : undefined}>
          {t(`transfer.step${number}`)}
        </li>
      ))}
    </ol>
  );
}
