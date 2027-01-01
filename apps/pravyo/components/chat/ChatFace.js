import { School, Users } from "lucide-react";
import PersonPhoto from "@/components/profile/PersonPhoto";

/** The round mark of a chat: initials of a person, or a sign for the class and a group. */
export default function ChatFace({ kind, name, size = 44 }) {
  if (kind === "PAIR") return <PersonPhoto name={name} size={size} />;
  const Icon = kind === "CLASS" ? School : Users;
  return <span aria-hidden style={{ width: size, height: size }} className={`grid shrink-0 place-items-center rounded-full ${kind === "CLASS" ? "bg-brand text-white" : "bg-accent-soft text-accent"}`}><Icon size={Math.round(size * 0.48)} /></span>;
}
