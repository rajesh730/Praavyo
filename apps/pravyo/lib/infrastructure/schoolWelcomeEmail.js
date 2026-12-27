import { emailLanguageOf } from '../schools/emailLanguage.js';
import { emailEnding, emailPage, oneLine, welcomeEmail } from './welcomeEmailPage.js';

// The emails a school gets when it registers and when Praavyo opens its account.

const WORDS = {
  en: {
    school: "Your school",
    dear: (name) => `Dear ${name},`,
    team: (school) => `${school} team`,
    why: "You get this email because your school registered on Praavyo.",
    preview: "Your school's account is open. Here is how to start.",
    intro: "Thank you for joining Praavyo. Your school now has one place for results, notices, events and student work, on a phone or a computer.",
    signIn: "Sign in to your school",
    signInHint: "Use the email address this message came to. Forgot your password? Reply to this email.",
    stepsTitle: "Three steps to start",
    steps: [
      ["Add your teachers and students", "Everyone gets their own account."],
      ["Complete your public page", "Add your logo, photos and a few words, so families can find you."],
      ["Send your first notice", "Teachers and students see it on their phones."],
    ],
    offersTitle: "What you can do",
    offers: [
      ["Results", "Enter marks and print report cards."],
      ["Notices", "Tell your whole school at once."],
      ["Events and trainings", "Join them, or hold your own."],
      ["Student writing", "Publish your students' work."],
    ],
    appText: "Free for Android, iPhone and computer. Share it with your teachers and students.",
    // The school has just registered.
    receivedSubject: "We received your school's registration",
    receivedTop: "Registration received",
    receivedPreview: "We will check your school and write to you again.",
    received: [
      "Thank you for registering on Praavyo. We have your school's details, and our team is now checking them.",
      "We will email you again when your school is open. You can sign in after that.",
    ],
  },
  ne: {
    school: "तपाईंको विद्यालय",
    dear: (name) => `आदरणीय ${name},`,
    person: (name) => `${name} ज्यू`,
    team: (school) => `${school} परिवार`,
    why: "तपाईंको विद्यालय प्राव्योमा दर्ता भएकाले यो इमेल पठाइएको हो।",
    preview: "तपाईंको विद्यालयको खाता खुल्यो। सुरु गर्ने तरिका यहाँ छ।",
    intro: "प्राव्योमा जोडिनुभएकोमा धन्यवाद। अब तपाईंको विद्यालयको नतिजा, सूचना, कार्यक्रम र विद्यार्थीका रचना एकै ठाउँमा, मोबाइल वा कम्प्युटरबाटै चलाउन सकिन्छ।",
    signIn: "विद्यालयको खाता खोल्नुहोस्",
    signInHint: "यो इमेल आएकै ठेगाना प्रयोग गरेर साइन इन गर्नुहोस्। पासवर्ड बिर्सनुभयो भने यही इमेलमा जवाफ लेख्नुहोस्।",
    stepsTitle: "सुरु गर्ने तीन चरण",
    steps: [
      ["शिक्षक र विद्यार्थी थप्नुहोस्", "सबैको आफ्नै खाता हुन्छ।"],
      ["विद्यालयको सार्वजनिक पेज पूरा गर्नुहोस्", "लोगो, फोटो र छोटो परिचय राख्नुहोस्, ताकि अभिभावकले विद्यालय सजिलै भेटून्।"],
      ["पहिलो सूचना पठाउनुहोस्", "शिक्षक र विद्यार्थीले आफ्नै मोबाइलमा देख्छन्।"],
    ],
    offersTitle: "यहाँ के के गर्न सकिन्छ",
    offers: [
      ["नतिजा", "अङ्क राख्नुहोस् र रिपोर्ट कार्ड छाप्नुहोस्।"],
      ["सूचना", "पूरै विद्यालयलाई एकैपटक जानकारी दिनुहोस्।"],
      ["कार्यक्रम र तालिम", "भाग लिनुहोस् वा आफैँ आयोजना गर्नुहोस्।"],
      ["विद्यार्थीका रचना", "विद्यार्थीले लेखेका रचना प्रकाशित गर्नुहोस्।"],
    ],
    appText: "एन्ड्रोइड, आइफोन र कम्प्युटरका लागि निःशुल्क। शिक्षक र विद्यार्थीलाई पनि पठाउनुहोस्।",
    receivedSubject: "तपाईंको विद्यालयको दर्ता प्राप्त भयो",
    receivedTop: "दर्ता प्राप्त भयो",
    receivedPreview: "हामी विद्यालयको विवरण जाँचेर फेरि इमेल गर्नेछौँ।",
    received: [
      "प्राव्योमा दर्ता गर्नुभएकोमा धन्यवाद। तपाईंको विद्यालयको विवरण हामीले पायौँ, र हाम्रो टिमले अहिले जाँच गर्दै छ।",
      "विद्यालयको खाता खुलेपछि हामी फेरि इमेल गर्नेछौँ। त्यसपछि तपाईं साइन इन गर्न सक्नुहुन्छ।",
    ],
  },
};

/** Who the email speaks to: the person if we know the name, otherwise the whole school. */
function names({ schoolName, principalName }, t) {
  const school = oneLine(schoolName) || t.school;
  const person = oneLine(principalName);
  return { school, dear: t.dear(person ? (t.person?.(person) ?? person) : t.team(school)) };
}

/** The school's account is open: { subject, html, text }. */
export function schoolWelcomeEmail({ schoolName, principalName, siteUrl, language: asked }) {
  const language = emailLanguageOf(asked);
  const words = WORDS[language];
  const { school, dear } = names({ schoolName, principalName }, words);
  return welcomeEmail({ words, language, siteUrl, mail: "welcome", title: school, dear, signInPath: "/login" });
}

/** The school has just registered and waits for Praavyo's check: { subject, html, text }. */
export function schoolReceivedEmail({ schoolName, principalName, siteUrl, language: asked }) {
  const language = emailLanguageOf(asked);
  const t = WORDS[language];
  const { school, dear } = names({ schoolName, principalName }, t);
  return {
    subject: t.receivedSubject,
    html: emailPage({ language, siteUrl, mail: "received", top: t.receivedTop, preview: t.receivedPreview, title: school, why: t.why, dear, paragraphs: t.received }),
    text: [dear, ...t.received, ...emailEnding(language)].join("\n\n"),
  };
}
