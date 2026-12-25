import { ChevronDown } from "lucide-react";
import { FaFacebookF, FaInstagram, FaLinkedinIn, FaTiktok, FaTwitter, FaYoutube } from "react-icons/fa";
import ImageUploadField from "@/components/media/ImageUploadField";
import PublicShareButton from "@/components/public/PublicShareButton";
import SchoolLogoMark from "@/components/public/SchoolLogoMark";
import PrivacySwitch from "@/components/ui/PrivacySwitch";
import { normalizeImageUrl } from "@/lib/shared/imageUrls";

const SOCIAL_FIELDS = [
  ["facebook", "Facebook", FaFacebookF, "https://facebook.com/yourschool"],
  ["instagram", "Instagram", FaInstagram, "https://instagram.com/yourschool"],
  ["linkedin", "LinkedIn", FaLinkedinIn, "https://linkedin.com/company/yourschool"],
  ["tiktok", "TikTok", FaTiktok, "https://tiktok.com/@yourschool"],
  ["youtube", "YouTube", FaYoutube, "https://youtube.com/@yourschool"],
  ["twitter", "X (Twitter)", FaTwitter, "https://x.com/yourschool"],
];

function Field({ label, note, children }) {
  return (
    <label className="block">
      <span className="label">{label}</span>
      {children}
      {note && <span className="mt-1 block text-xs text-muted">{note}</span>}
    </label>
  );
}

/**
 * What visitors read on the school's public page. `published`: the page is
 * public as last saved, so its link opens for everyone. The logo and the cover
 * are saved as soon as they are chosen; the rest waits for Save.
 */
export default function ShowcaseForm({ profile, published = false, saving = false, error = "", savedMessage = "", onChange, onLogo, onCover, onSubmit }) {
  const input = (name, props = {}) => (
    <input type="text" value={profile[name] || ""} onChange={(event) => onChange({ [name]: event.target.value })} className="input w-full" {...props} />
  );
  const social = profile.socialLinks || {};
  const added = SOCIAL_FIELDS.filter(([key]) => social[key]).length;
  const logo = normalizeImageUrl(profile.logoUrl);

  return (
    <form onSubmit={onSubmit} className="max-w-3xl space-y-4">
      <h1 className="sr-only">Public page</h1>

      <section className="card space-y-3 p-4">
        <PrivacySwitch label="Who can see your school's page?" privateLabel="Only us" publicLabel="Everyone" value={profile.visibility} onChange={(visibility) => onChange({ visibility })} />
        {/* Signed-in schools stay in the dashboard: they share the page, they don't open it. */}
        {published && profile.school && (
          <PublicShareButton href={`/schools/${profile.school}`} title="school page" label="Copy public link" className="btn btn-secondary max-sm:w-full" />
        )}
      </section>

      <section className="card space-y-5 p-4">
        <div>
          <p className="label">Logo</p>
          <div className="flex items-center gap-4">
            <SchoolLogoMark imageUrl={logo} name={profile.schoolName || "School"} className="h-20 w-20" shapeClassName="rounded-card" />
            <ImageUploadField purpose="SCHOOL_LOGO" onChange={onLogo} label={logo ? "Change logo" : "Add a logo"} maxEdge={512} quality={0.72} buttonClassName="btn btn-secondary" />
          </div>
        </div>
        <div>
          <p className="label">Cover picture</p>
          <ImageUploadField
            purpose="SCHOOL_COVER"
            value={profile.bannerImageUrl ? { url: profile.bannerImageUrl } : null}
            onChange={onCover}
            label={profile.bannerImageUrl ? "Change cover" : "Add a cover"}
            maxEdge={1600}
            quality={0.75}
            buttonClassName={`btn btn-secondary ${profile.bannerImageUrl ? "mt-3" : ""}`}
          />
        </div>
      </section>

      <section className="card space-y-4 p-4">
        <Field label="Tagline">{input("tagline", { maxLength: 120, placeholder: "Inspiring minds. Building futures." })}</Field>
        <Field label="School story" note="Visitors see the first 120 words, then Read more.">
          <textarea
            rows={6}
            maxLength={2000}
            value={profile.summary || ""}
            onChange={(event) => onChange({ summary: event.target.value })}
            className="input w-full leading-6"
            placeholder="What is special about your school, and what families should know."
          />
        </Field>
        <Field label="Motto">{input("motto", { maxLength: 160, placeholder: "Knowledge, Character, Service" })}</Field>
      </section>

      <section className="card grid gap-4 p-4 sm:grid-cols-2">
        <Field label="Phone">{input("contactPhone", { type: "tel", placeholder: "+977-..." })}</Field>
        <Field label="Email">{input("contactEmail", { type: "email", placeholder: "info@yourschool.edu.np" })}</Field>
        <div className="sm:col-span-2">
          <Field label="Website">{input("websiteUrl", { type: "url", placeholder: "https://yourschool.edu.np" })}</Field>
        </div>
      </section>

      <details className="card group">
        <summary className="flex min-h-12 cursor-pointer list-none items-center gap-2 p-4 font-semibold text-ink [&::-webkit-details-marker]:hidden">
          <span className="flex-1">Social links</span>
          {added > 0 && <span className="text-sm font-normal text-muted">{added} added</span>}
          <ChevronDown aria-hidden size={18} className="text-muted transition-transform group-open:rotate-180" />
        </summary>
        <div className="grid gap-4 border-t border-line p-4 sm:grid-cols-2">
          {SOCIAL_FIELDS.map(([key, label, Icon, placeholder]) => (
            <Field key={key} label={<span className="inline-flex items-center gap-2"><Icon aria-hidden className="text-muted" /> {label}</span>}>
              <input
                type="url"
                value={social[key] || ""}
                onChange={(event) => onChange({ socialLinks: { ...social, [key]: event.target.value } })}
                className="input w-full"
                placeholder={placeholder}
              />
            </Field>
          ))}
        </div>
      </details>

      <div className="action-bar">
        <button type="submit" disabled={saving} className="btn btn-primary min-w-28 max-sm:flex-1">
          {saving ? "Saving..." : "Save"}
        </button>
        {error && <p role="alert" className="min-w-0 flex-1 text-sm font-medium text-danger">{error}</p>}
        {!error && savedMessage && <p role="status" className="min-w-0 flex-1 text-sm font-medium text-success">{savedMessage}</p>}
      </div>
    </form>
  );
}
