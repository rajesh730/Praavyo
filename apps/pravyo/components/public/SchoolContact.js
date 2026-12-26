import { Globe, Mail, MapPin, Phone } from "lucide-react";
import PlaceMap from "@/components/public/PlaceMap";
import SocialLinks from "@/components/public/SocialLinks";
import { parseGoogleMapEmbed } from "@/lib/location/googleMapEmbed";

const onTheWeb = (address) => {
  const text = String(address || "").trim();
  return !text || /^https?:\/\//i.test(text) ? text : `https://${text}`;
};

/** How to reach a school, one tap each. What it did not give is left out. */
export default function SchoolContact({ school }) {
  const { phone, email, website, pages } = school.contact;
  const { url: map } = parseGoogleMapEmbed(school.mapEmbedUrl);
  const ways = [
    phone && [Phone, phone, `tel:${phone.replace(/\s+/g, "")}`],
    email && [Mail, email, `mailto:${email}`],
    website && [Globe, website.replace(/^https?:\/\//i, ""), onTheWeb(website)],
  ].filter(Boolean);
  if (!school.address && !map && ways.length === 0 && !Object.values(pages || {}).some(Boolean)) return null;

  return (
    <section className="card p-4">
      <h2>Contact</h2>
      {school.address && <p className="mt-2 flex items-start gap-3 text-body"><MapPin aria-hidden className="mt-0.5 h-5 w-5 shrink-0 text-brand-strong" /> <span className="min-w-0">{school.address}</span></p>}
      {ways.map(([Icon, text, href]) => (
        <a key={href} href={href} {...(href.startsWith("http") ? { target: "_blank", rel: "noopener noreferrer" } : {})} className="mt-1 flex min-h-10 items-center gap-3 font-semibold text-brand-strong">
          <Icon aria-hidden className="h-5 w-5 shrink-0" /> <span className="min-w-0 break-words">{text}</span>
        </a>
      ))}
      <SocialLinks pages={pages} className="mt-2" />
      <PlaceMap mapUrl={map} name={school.name} address={school.address} />
    </section>
  );
}
