import { emailEnding, emailPage } from "../infrastructure/welcomeEmailPage.js";
import { emailLanguageOf } from "../schools/emailLanguage.js";
import { FREE_TRAINING_PATH, trainingPath } from "./training.js";

const WORDS = {
  en: {
    subject: "Free UI/UX training for Praavyo students",
    top: "Praavyo event",
    title: "Free UI/UX Design Training",
    dear: "Hello,",
    preview: "Only 30 seats. Free for every student on Praavyo.",
    soon: "Registration opens on <strong>Friday, 1 January at 10:00</strong>.",
    open: "Registration is <strong>open now</strong>.",
    about: "The class is online, for students up to Grade 12, and starts on <strong>Monday, 4 January</strong>. It is free for every student on Praavyo, and there are only <strong>30 seats</strong>.",
    certificate: "Students who finish the training earn a verified certificate.",
    button: "See the training",
    why: "You get this email because this address is used on Praavyo. If you do not want emails about events, reply and tell us.",
  },
  ne: {
    subject: "Praavyo का विद्यार्थीलाई निःशुल्क UI/UX तालिम",
    top: "Praavyo कार्यक्रम",
    title: "निःशुल्क UI/UX डिजाइन तालिम",
    dear: "नमस्ते,",
    preview: "जम्मा ३० सिट। Praavyo का सबै विद्यार्थीलाई निःशुल्क।",
    soon: "दर्ता <strong>शुक्रबार, जनवरी १, बिहान १० बजे</strong> खुल्छ।",
    open: "दर्ता <strong>खुलिसक्यो</strong>।",
    about: "कक्षा अनलाइन हुन्छ, कक्षा १२ सम्मका विद्यार्थीका लागि हो, र <strong>सोमबार, जनवरी ४</strong> देखि सुरु हुन्छ। Praavyo का सबै विद्यार्थीलाई निःशुल्क छ, र जम्मा <strong>३० सिट</strong> छन्।",
    certificate: "तालिम पूरा गर्ने विद्यार्थीले प्रमाणित प्रमाणपत्र पाउँछन्।",
    button: "तालिम हेर्नुहोस्",
    why: "यो ठेगाना Praavyo मा प्रयोग भएकाले यो इमेल पठाइएको हो। कार्यक्रमका इमेल नचाहिए यही इमेलमा जवाफ लेख्नुहोस्।",
  },
};
const plain = (text) => text.replace(/<[^>]+>/g, "");

/** The free training, by email: { subject, html, text }. Its own email, not part of the welcome. */
export function freeTrainingEmail({ siteUrl, language: asked, phase = "SOON" }) {
  const language = emailLanguageOf(asked);
  const t = WORDS[language];
  const link = `${siteUrl}${language === "ne" ? trainingPath("ne") : FREE_TRAINING_PATH}`;
  const paragraphs = [phase === "OPEN" ? t.open : t.soon, t.about, t.certificate];
  const middle = `  <tr><td align="center" style="padding:26px 28px 0;">
    <table role="presentation" cellpadding="0" cellspacing="0" border="0"><tr><td align="center" bgcolor="#fbab00" style="background:#fbab00;border-radius:10px;"><a href="${link}" style="font-family:'Segoe UI',Roboto,Helvetica,Arial,sans-serif;display:inline-block;padding:14px 34px;font-size:16px;line-height:22px;font-weight:700;color:#052a5e;text-decoration:none;">${t.button}</a></td></tr></table>
  </td></tr>
`;
  return {
    subject: t.subject,
    html: emailPage({ language, siteUrl, mail: "training", top: t.top, preview: t.preview, title: t.title, why: t.why, dear: t.dear, paragraphs, middle }),
    text: [t.dear, ...paragraphs.map(plain), `${t.button}: ${link}`, t.why, ...emailEnding(language)].join("\n\n"),
  };
}
