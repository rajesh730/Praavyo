/** What an organisation is good at, as labels. */
export default function Specialities({ names = [], className = "" }) {
  if (names.length === 0) return null;
  return (
    <ul aria-label="Speciality" className={`m-0 flex list-none flex-wrap gap-2 p-0 ${className}`}>
      {names.map((name) => <li key={name} className="badge badge-brand">{name}</li>)}
    </ul>
  );
}
