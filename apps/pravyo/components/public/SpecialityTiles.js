import { BookOpen, Calculator, Camera, ChefHat, Code, Crown, Drama, Drum, Dumbbell, FlaskConical, Guitar, HeartPulse, Languages, Mic, Music, Palette, Piano, Star, Trophy } from "lucide-react";

// Organisations type their own words, so the first match gives the picture and anything else a star.
const PICTURES = [
  [/guitar|ukulele|violin|sarangi|sitar/i, Guitar],
  [/keyboard|piano|harmonium/i, Piano],
  [/tabla|madal|drum|percussion|dholak/i, Drum],
  [/vocal|sing|voice|speech|speaking|debate|anchor/i, Mic],
  [/zumba|yoga|aerobic|fitness/i, HeartPulse],
  [/gym|karate|taekwondo|martial/i, Dumbbell],
  [/flute|bansuri|music|band|danc/i, Music],
  [/drama|theat|acting/i, Drama],
  [/\bart\b|\barts\b|paint|draw|craft|design/i, Palette],
  [/photo|film|video/i, Camera],
  [/chess/i, Crown],
  [/cod(e|ing)|computer|robot|program/i, Code],
  [/math|abacus/i, Calculator],
  [/science/i, FlaskConical],
  [/language|english|nepali/i, Languages],
  [/read|writ|book|quiz|spelling/i, BookOpen],
  [/cook|bak(e|ing)/i, ChefHat],
  [/sport|football|cricket|basketball|volleyball|swim/i, Trophy],
];

/** What an organisation is good at, each with a picture. */
export function SpecialityGrid({ names = [] }) {
  return (
    <ul className="m-0 grid list-none grid-cols-2 gap-2 p-0 sm:grid-cols-4">
        {names.map((name) => {
          const Picture = PICTURES.find(([words]) => words.test(name))?.[1] || Star;
          return (
            <li key={name} className="flex min-w-0 items-center gap-2 rounded-control bg-surface-2 p-2">
              <span className="grid h-9 w-9 shrink-0 place-items-center rounded-control bg-brand-soft text-brand"><Picture size={18} strokeWidth={1.75} aria-hidden="true" /></span>
              <span className="min-w-0 break-words text-sm font-semibold text-ink">{name}</span>
            </li>
          );
        })}
      </ul>
  );
}

/** The same as a part of its public profile. */
export default function SpecialityTiles({ names = [] }) {
  if (names.length === 0) return null;
  return (
    <section className="card p-4 sm:p-5">
      <h2 className="mb-3">Speciality</h2>
      <SpecialityGrid names={names} />
    </section>
  );
}
