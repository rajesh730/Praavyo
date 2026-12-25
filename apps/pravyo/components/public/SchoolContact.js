import { Globe, Mail, MapPin, Phone } from "lucide-react";
import { FaFacebookF, FaInstagram, FaLinkedinIn, FaTiktok, FaTwitter, FaYoutube } from "react-icons/fa";
import { getMapDirectionsUrl, parseGoogleMapEmbed } from "@/lib/location/googleMapEmbed";

const PAGES = [
  ["facebook", "Facebook", FaFacebookF], ["instagram", "Instagram", FaInstagram], ["youtube", "YouTube", FaYoutube],
  ["tiktok", "TikTok", FaTiktok], ["linkedin", "LinkedIn", FaLinkedinIn], ["twitter", "X", FaTwitter],
];
const onTheWeb = (address) => {
  const text = String(address || "").trim();
  return !text || /^https?:\/\//i.test(text) ? text : `https://${text}`;
};

/** How to reach a school, one tap each. What it did not give is left out. */
export default function SchoolContact({ school }) {
  const { phone, email, website, pages } = school.contact;
  // Checked again here, so that only a Google map is ever framed.
  const { url: map } = parseGoogleMapEmbed(school.mapEmbedUrl);
  const ways = [
    phone && [Phone, phone, `tel:${phone.replace(/\s+/g, "")}`],
    email && [Mail, email, `mailto:${email}`],
    website && [Globe, website.replace(/^https?:\/\//i, ""), onTheWeb(website)],
  ].filter(Boolean);
  const given = PAGES.filter(([key]) => pages?.[key]);
  if (!school.address && !map && ways.length === 0 && given.length === 0) return null;

  return (
    <section className="card p-4">
      <h2>Contact</h2>
      {school.address && <p className="mt-2 flex items-start gap-3 text-body"><MapPin aria-hidden className="mt-0.5 h-5 w-5 shrink-0 text-brand-strong" /> <span className="min-w-0">{school.address}</span></p>}
      {ways.map(([Icon, text, href]) => (
        <a key={href} href={href} {...(href.startsWith("http") ? { target: "_blank", rel: "noopener noreferrer" } : {})} className="mt-1 flex min-h-10 items-center gap-3 font-semibold text-brand-strong">
          <Icon aria-hidden className="h-5 w-5 shrink-0" /> <span className="min-w-0 break-words">{text}</span>
        </a>
      ))}
      {given.length > 0 && (
        <div className="mt-2 flex flex-wrap gap-2">
          {given.map(([key, name, Icon]) => <a key={key} href={onTheWeb(pages[key])} target="_blank" rel="noopener noreferrer" aria-label={name} className="btn-icon btn-soft"><Icon aria-hidden /></a>)}
        </div>
      )}
      {map && (
        <>
          <iframe src={map} title={`Map of ${school.name}`} loading="lazy" referrerPolicy="no-referrer-when-downgrade" allowFullScreen className="mt-3 block h-52 w-full rounded-control border border-line" />
          <a href={getMapDirectionsUrl(map, [school.name, school.address].filter(Boolean).join(", "))} target="_blank" rel="noopener noreferrer" className="btn btn-secondary mt-3 w-full">Get directions</a>
        </>
      )}
    </section>
  );
}
