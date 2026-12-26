import { FaFacebookF, FaInstagram, FaLinkedinIn, FaTiktok, FaTwitter, FaYoutube } from "react-icons/fa";

const PAGES = [
  ["facebook", "Facebook", FaFacebookF], ["instagram", "Instagram", FaInstagram], ["youtube", "YouTube", FaYoutube],
  ["tiktok", "TikTok", FaTiktok], ["linkedin", "LinkedIn", FaLinkedinIn], ["twitter", "X", FaTwitter],
];
const onTheWeb = (address) => {
  const text = String(address || "").trim();
  return !text || /^https?:\/\//i.test(text) ? text : `https://${text}`;
};

/** Round buttons to the social pages of a school or an organisation. Nothing without one. */
export default function SocialLinks({ pages, className = "" }) {
  const given = PAGES.filter(([key]) => pages?.[key]);
  if (given.length === 0) return null;
  return (
    <div className={`flex flex-wrap gap-2 ${className}`}>
      {given.map(([key, name, Icon]) => <a key={key} href={onTheWeb(pages[key])} target="_blank" rel="noopener noreferrer" aria-label={name} className="btn-icon btn-soft"><Icon aria-hidden /></a>)}
    </div>
  );
}
