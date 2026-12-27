// What Praavyo's welcome emails share, in English and Nepali. Mail apps drop
// <style> blocks, flexbox and web fonts, so this is tables with the style on each part.
const NAVY = "#052a5e";
const BRAND = "#0d4093";
const GOLD = "#fbab00";
const INK = "#101c30";
const MUTED = "#586780";
const FONT = "font-family:'Segoe UI',Roboto,Helvetica,Arial,sans-serif;";

export const oneLine = (value) => String(value || "").replace(/\s+/g, " ").trim();
const safe = (value) => oneLine(value).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

const COMMON = {
  en: {
    welcome: "Welcome to Praavyo",
    other: "नेपालीमा पढ्नुहोस्",
    help: "Need help? Reply to this email and we will answer you.",
    wishes: "With best wishes,",
    from: "The Praavyo team",
    links: ["Website", "Schools", "Events", "Student writing", "Contact", "Privacy"],
    appTitle: "Get the Praavyo app",
    appButton: "Download the app",
  },
  ne: {
    welcome: "प्राव्योमा स्वागत छ",
    other: "Read in English",
    help: "सहयोग चाहिएमा यही इमेलमा जवाफ लेख्नुहोस्, हामी तपाईंलाई उत्तर दिनेछौँ।",
    wishes: "शुभकामनासहित,",
    from: "प्राव्यो टिम",
    links: ["वेबसाइट", "विद्यालयहरू", "कार्यक्रमहरू", "विद्यार्थीका रचना", "सम्पर्क", "गोपनीयता"],
    appTitle: "प्राव्यो एप राख्नुहोस्",
    appButton: "एप डाउनलोड गर्नुहोस्",
  },
};
const PATHS = ["", "/schools", "/events", "/student-voices", "/contact", "/privacy"];

const step = ([title, text], at) => `
  <tr>
    <td width="36" valign="top" style="padding:0 14px 18px 0;">
      <table role="presentation" cellpadding="0" cellspacing="0" border="0"><tr><td width="36" height="36" align="center" valign="middle" bgcolor="${GOLD}" style="${FONT}width:36px;height:36px;border-radius:18px;background:${GOLD};color:${NAVY};font-size:16px;font-weight:700;">${at + 1}</td></tr></table>
    </td>
    <td valign="top" style="${FONT}padding:0 0 18px;font-size:15px;line-height:22px;color:${MUTED};"><strong style="color:${INK};font-size:16px;">${title}</strong><br />${text}</td>
  </tr>`;

const offer = ([title, text]) => `
  <td width="50%" valign="top" style="padding:6px;">
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0"><tr><td height="42" valign="top" bgcolor="#f1f5fc" style="${FONT}background:#f1f5fc;border-radius:12px;padding:14px;font-size:14px;line-height:20px;color:${MUTED};"><strong style="color:${BRAND};font-size:15px;">${title}</strong><br />${text}</td></tr></table>
  </td>`;

/** One whole email: a name on navy, the words, what is special to this email, and the links. */
export function emailPage({ language, siteUrl, mail, top, preview, title, why, dear, paragraphs, middle = "" }) {
  const t = COMMON[language];
  const other = language === "ne" ? "en" : "ne";
  return `<!DOCTYPE html>
<html lang="${language}">
<head><meta charset="utf-8" /><meta name="viewport" content="width=device-width,initial-scale=1" /><title>${top}</title></head>
<body style="margin:0;padding:0;background:#eef2f8;">
<div style="display:none;max-height:0;overflow:hidden;">${preview}</div>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" bgcolor="#eef2f8" style="background:#eef2f8;"><tr><td align="center" style="padding:24px 12px;">
<table role="presentation" width="600" cellpadding="0" cellspacing="0" border="0" bgcolor="#ffffff" style="width:100%;max-width:600px;background:#ffffff;border-radius:16px;overflow:hidden;">
  <tr><td align="right" bgcolor="${NAVY}" style="${FONT}background:${NAVY};padding:14px 20px 0;font-size:14px;line-height:22px;"><a href="${siteUrl}/welcome?mail=${mail}&amp;lang=${other}" lang="${other}" style="color:#ffffff;text-decoration:underline;">${t.other}</a></td></tr>
  <tr><td align="center" bgcolor="${NAVY}" style="${FONT}background:${NAVY};padding:14px 24px 32px;color:#ffffff;">
    <img src="${siteUrl}/app-icon-192.png" alt="Praavyo" width="80" height="80" style="display:block;width:80px;height:80px;border:0;border-radius:18px;" />
    <p style="margin:18px 0 4px;font-size:15px;line-height:24px;color:#c9d8f0;">${top}</p>
    <h1 style="${FONT}margin:0;font-size:26px;line-height:36px;font-weight:700;color:#ffffff;">${safe(title)}</h1>
  </td></tr>
  <tr><td style="padding:0;font-size:0;line-height:0;"><table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0"><tr><td width="60%" height="6" bgcolor="${GOLD}" style="font-size:0;line-height:0;">&nbsp;</td><td width="25%" height="6" bgcolor="#3f8ae6" style="font-size:0;line-height:0;">&nbsp;</td><td width="15%" height="6" bgcolor="#bccfeb" style="font-size:0;line-height:0;">&nbsp;</td></tr></table></td></tr>
  <tr><td style="${FONT}padding:30px 28px 0;font-size:16px;line-height:26px;color:${INK};">
    <p style="margin:0;">${safe(dear)}</p>
    ${paragraphs.map((words) => `<p style="margin:14px 0 0;">${words}</p>`).join("\n    ")}
  </td></tr>
${middle}  <tr><td style="${FONT}padding:26px 28px 32px;font-size:16px;line-height:26px;color:${INK};">
    <p style="margin:0 0 14px;">${t.help}</p>
    <p style="margin:0;">${t.wishes}<br /><strong>${t.from}</strong></p>
  </td></tr>
  <tr><td align="center" bgcolor="#f6f8fc" style="${FONT}background:#f6f8fc;padding:18px 24px;font-size:13px;line-height:21px;color:${MUTED};">
    <p style="margin:0 0 12px;line-height:26px;">${PATHS.map((path, at) => `<a href="${siteUrl}${path}" style="color:${BRAND};text-decoration:none;font-weight:600;white-space:nowrap;margin:0 8px;">${t.links[at]}</a>`).join(" ")}</p>
    <strong style="color:${INK};">Praavyo</strong><br /><a href="mailto:info@praavyo.com" style="color:${MUTED};text-decoration:none;">info@praavyo.com</a><br />${why}
  </td></tr>
</table>
</td></tr></table>
</body>
</html>`;
}

/** How every email ends when it is read without pictures. */
export const emailEnding = (language) => {
  const t = COMMON[language];
  return [t.help, `${t.wishes}\n${t.from}\nwww.praavyo.com\ninfo@praavyo.com`];
};

/** Sign in, the first steps, what Praavyo offers, and the app. */
function welcomeMiddle(t, signIn, app) {
  return `  <tr><td align="center" style="padding:26px 28px 8px;">
    <table role="presentation" cellpadding="0" cellspacing="0" border="0"><tr><td align="center" bgcolor="${BRAND}" style="background:${BRAND};border-radius:10px;"><a href="${signIn}" style="${FONT}display:inline-block;padding:14px 34px;font-size:16px;font-weight:700;color:#ffffff;text-decoration:none;">${t.signIn}</a></td></tr></table>
    <p style="${FONT}margin:12px 0 0;font-size:13px;line-height:20px;color:${MUTED};">${t.signInHint}</p>
  </td></tr>
  <tr><td style="padding:26px 28px 0;">
    <h2 style="${FONT}margin:0 0 16px;font-size:19px;line-height:26px;color:${INK};">${t.stepsTitle}</h2>
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0">${t.steps.map(step).join("")}</table>
  </td></tr>
  <tr><td style="padding:10px 22px 0;">
    <h2 style="${FONT}margin:0 6px 8px;font-size:19px;line-height:26px;color:${INK};">${t.offersTitle}</h2>
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0"><tr>${t.offers.slice(0, 2).map(offer).join("")}</tr><tr>${t.offers.slice(2).map(offer).join("")}</tr></table>
  </td></tr>
  <tr><td style="padding:26px 28px 0;">
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" bgcolor="${NAVY}" style="background:${NAVY};border-radius:14px;"><tr><td align="center" style="${FONT}padding:26px 22px;color:#ffffff;">
      <h2 style="${FONT}margin:0 0 6px;font-size:19px;line-height:26px;color:#ffffff;">${t.appTitle}</h2>
      <p style="margin:0 0 18px;font-size:15px;line-height:22px;color:#c9d8f0;">${t.appText}</p>
      <table role="presentation" cellpadding="0" cellspacing="0" border="0" align="center"><tr><td align="center" bgcolor="${GOLD}" style="background:${GOLD};border-radius:10px;"><a href="${app}" style="${FONT}display:inline-block;padding:13px 30px;font-size:16px;font-weight:700;color:${NAVY};text-decoration:none;">${t.appButton}</a></td></tr></table>
    </td></tr></table>
  </td></tr>
`;
}

/**
 * The welcome email of a new account: { subject, html, text }.
 * `words`: what this kind of account reads; `mail`: its name in /welcome?mail=.
 */
export function welcomeEmail({ words, language, siteUrl, mail, title, dear, signInPath }) {
  const t = { ...COMMON[language], ...words };
  const signIn = `${siteUrl}${signInPath}`;
  const app = `${siteUrl}/install`;
  return {
    subject: `${t.welcome}, ${title}`,
    html: emailPage({ language, siteUrl, mail, top: t.welcome, preview: t.preview, title, why: t.why, dear, paragraphs: [t.intro], middle: welcomeMiddle(t, signIn, app) }),
    text: [
      dear,
      t.intro,
      `${t.signIn}: ${signIn}\n${t.signInHint}`,
      `${t.stepsTitle}\n${t.steps.map(([name, about], at) => `${at + 1}. ${name}: ${about}`).join("\n")}`,
      `${t.offersTitle}\n${t.offers.map(([name, about]) => `- ${name}: ${about}`).join("\n")}`,
      `${t.appTitle}: ${app}\n${t.appText}`,
      ...emailEnding(language),
    ].join("\n\n"),
  };
}
