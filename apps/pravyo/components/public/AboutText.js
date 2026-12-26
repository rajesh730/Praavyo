/** What an organisation wrote about itself: the first paragraph leads. */
export default function AboutText({ text }) {
  return (
    <div className="space-y-3 text-body">
      {text.split(/\n\s*\n/).map((part, at) => <p key={at} className={`whitespace-pre-line break-words ${at === 0 ? "text-lg text-ink" : ""}`}>{part}</p>)}
    </div>
  );
}
