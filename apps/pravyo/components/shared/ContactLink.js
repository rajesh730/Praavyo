const LINK = "inline-flex min-h-8 items-center font-semibold text-brand-strong underline";
/** Its words stay whole on a narrow screen as long as they fit. */
const WORDS = "min-w-0 break-words";

/** A number that opens the phone. */
export function PhoneLink({ phone }) {
  return <a href={`tel:${phone.replace(/[^\d+]/g, "")}`} className={LINK}>{phone}</a>;
}

/** An address that opens the mail app. A long one goes on under its "@". */
export function EmailLink({ email }) {
  const at = email.indexOf("@") + 1;
  return <a href={`mailto:${email}`} className={LINK}><span className={WORDS}>{email.slice(0, at)}<wbr />{email.slice(at)}</span></a>;
}

/** A website by its name, without "https://". What is not a web address is only text. */
export function WebLink({ url }) {
  if (!/^https?:\/\//i.test(url)) return url;
  return <a href={url} target="_blank" rel="noopener noreferrer" className={LINK}><span className={WORDS}>{url.replace(/^https?:\/\//i, "").replace(/\/$/, "")}</span></a>;
}
