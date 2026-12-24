"use client";

import { Globe, Mail, MapPin, Phone } from "lucide-react";

/** How to reach an organisation: only the lines it filled in. */
export default function OrganizerContact({ organizer }) {
  const { phone, contactName, email, location, website } = organizer;
  return (
    <>
      {phone && <p className="flex items-center gap-2"><Phone className="shrink-0 text-muted" aria-hidden /><a href={`tel:${phone}`}>{phone}</a>{contactName && <span className="text-muted">{contactName}</span>}</p>}
      {email && <p className="flex items-center gap-2 break-all"><Mail className="shrink-0 text-muted" aria-hidden /><a href={`mailto:${email}`}>{email}</a></p>}
      {location && <p className="flex items-center gap-2"><MapPin className="shrink-0 text-muted" aria-hidden />{location}</p>}
      {website && <p className="flex items-center gap-2 break-all"><Globe className="shrink-0 text-muted" aria-hidden /><a href={website} target="_blank" rel="noopener noreferrer">{website}</a></p>}
    </>
  );
}
