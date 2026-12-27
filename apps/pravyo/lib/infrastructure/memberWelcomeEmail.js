import { emailLanguageOf } from '../schools/emailLanguage.js';
import { oneLine, welcomeEmail } from './welcomeEmailPage.js';

// The welcome emails of students, teachers and organisations. Schools: schoolWelcomeEmail.js.
const STUDENT = {
  en: {
    someone: "Student",
    dear: (name) => `Hello ${name},`,
    why: "You get this email because this address was used to join Praavyo. If it was not you, reply and tell us.",
    preview: "Your account is ready. Here is how to start.",
    intro: "Your Praavyo account is ready. Here you can write, read what other students write, join events and keep your certificates in one place.",
    signIn: "Open Praavyo",
    signInHint: "Use this email address and the password you chose.",
    stepsTitle: "Three steps to start",
    steps: [
      ["Look at the Wall", "Read what other students have written."],
      ["Write your first piece", "A story, a poem or a few lines about your day. Mistakes are fine."],
      ["Complete your profile", "Add a photo and a few words about yourself."],
    ],
    offersTitle: "What you can do",
    offers: [
      ["Writing", "Keep it private, or share it with others."],
      ["Events", "Find competitions and join them."],
      ["Portfolio", "Keep your certificates and best work."],
      ["Your school", "Connect it later and keep the same account."],
    ],
    appText: "Free for Android, iPhone and computer. Show it to your parents and friends.",
  },
  ne: {
    someone: "विद्यार्थी",
    dear: (name) => `नमस्ते ${name},`,
    why: "यो ठेगानाबाट प्राव्योमा खाता खोलिएकाले यो इमेल पठाइएको हो। खाता तपाईंले खोल्नुभएको होइन भने यही इमेलमा जवाफ लेखेर हामीलाई भन्नुहोस्।",
    preview: "तपाईंको खाता तयार छ। सुरु गर्ने तरिका यहाँ छ।",
    intro: "तपाईंको प्राव्यो खाता तयार छ। यहाँ तपाईं लेख्न, अरू विद्यार्थीका रचना पढ्न, कार्यक्रममा भाग लिन र आफ्ना प्रमाणपत्र एकै ठाउँमा राख्न सक्नुहुन्छ।",
    signIn: "प्राव्यो खोल्नुहोस्",
    signInHint: "यही इमेल ठेगाना र आफूले राखेको पासवर्ड प्रयोग गर्नुहोस्।",
    stepsTitle: "सुरु गर्ने तीन चरण",
    steps: [
      ["वाल हेर्नुहोस्", "अरू विद्यार्थीले लेखेका रचना पढ्नुहोस्।"],
      ["पहिलो रचना लेख्नुहोस्", "कथा, कविता वा आफ्नो दिनबारे केही लाइन। गल्ती भए पनि हुन्छ।"],
      ["आफ्नो प्रोफाइल पूरा गर्नुहोस्", "फोटो र आफ्नो छोटो परिचय राख्नुहोस्।"],
    ],
    offersTitle: "यहाँ के के गर्न सकिन्छ",
    offers: [
      ["लेखन", "आफूसँगै राख्नुहोस् वा अरूलाई पढ्न दिनुहोस्।"],
      ["कार्यक्रम", "प्रतियोगिता खोज्नुहोस् र भाग लिनुहोस्।"],
      ["पोर्टफोलियो", "प्रमाणपत्र र राम्रा काम जोगाएर राख्नुहोस्।"],
      ["तपाईंको विद्यालय", "पछि जोड्न सकिन्छ, खाता यही रहन्छ।"],
    ],
    appText: "एन्ड्रोइड, आइफोन र कम्प्युटरका लागि निःशुल्क। अभिभावक र साथीलाई पनि देखाउनुहोस्।",
  },
};

// A student whose school made the account: only what differs from STUDENT.
const SCHOOL_STUDENT = {
  en: {
    why: "You get this email because your school added you to Praavyo with this address. If it was a mistake, reply and tell us.",
    signInHint: "Use your IEMIS number. Your school gives you the password, and you can change it later.",
    lastOffer: ["Results", "See them when your school publishes them."],
  },
  ne: {
    why: "तपाईंको विद्यालयले यो ठेगाना राखेर तपाईंलाई प्राव्योमा थपेकाले यो इमेल पठाइएको हो। गल्तीले आएको हो भने यही इमेलमा जवाफ लेखेर हामीलाई भन्नुहोस्।",
    signInHint: "आफ्नो IEMIS नम्बर प्रयोग गर्नुहोस्। पासवर्ड विद्यालयले दिन्छ, र पछि आफैँ बदल्न सकिन्छ।",
    lastOffer: ["नतिजा", "विद्यालयले प्रकाशित गरेपछि यहीँ हेर्नुहोस्।"],
  },
};

const TEACHER = {
  en: {
    someone: "Teacher",
    dear: (name) => `Dear ${name},`,
    why: "You get this email because your school added you to Praavyo as a teacher. If it was a mistake, reply and tell us.",
    preview: "Your teacher account is ready. Here is how to start.",
    intro: "Your school has added you to Praavyo, and your teacher account is ready. Here you can enter marks, read your school's notices and follow your students' writing.",
    signIn: "Sign in as a teacher",
    signInHint: "Use this email address. Your school gives you the password.",
    stepsTitle: "Three steps to start",
    steps: [
      ["Sign in", "Ask your school for your password if you do not have it yet."],
      ["Check your classes and subjects", "If something is missing, tell your school."],
      ["Complete your profile", "Add your photo and a few words about your work."],
    ],
    offersTitle: "What you can do",
    offers: [
      ["Marks", "Enter them for your own subjects."],
      ["Notices", "Read what your school sends you."],
      ["Student writing", "Read it and encourage your students."],
      ["Your record", "Keep your certificates, also if you change school."],
    ],
    appText: "Free for Android, iPhone and computer. Your classes are always with you.",
  },
  ne: {
    someone: "शिक्षक",
    dear: (name) => `आदरणीय ${name},`,
    person: (name) => `${name} ज्यू`,
    why: "तपाईंको विद्यालयले तपाईंलाई शिक्षकका रूपमा प्राव्योमा थपेकाले यो इमेल पठाइएको हो। गल्तीले आएको हो भने यही इमेलमा जवाफ लेखेर हामीलाई भन्नुहोस्।",
    preview: "तपाईंको शिक्षक खाता तयार छ। सुरु गर्ने तरिका यहाँ छ।",
    intro: "तपाईंको विद्यालयले तपाईंलाई प्राव्योमा थपेको छ, र तपाईंको शिक्षक खाता तयार छ। यहाँ तपाईं अङ्क राख्न, विद्यालयका सूचना पढ्न र विद्यार्थीका रचना हेर्न सक्नुहुन्छ।",
    signIn: "शिक्षक खाता खोल्नुहोस्",
    signInHint: "यही इमेल ठेगाना प्रयोग गर्नुहोस्। पासवर्ड विद्यालयले दिन्छ।",
    stepsTitle: "सुरु गर्ने तीन चरण",
    steps: [
      ["साइन इन गर्नुहोस्", "पासवर्ड पाउनुभएको छैन भने विद्यालयसँग माग्नुहोस्।"],
      ["आफ्ना कक्षा र विषय हेर्नुहोस्", "केही छुटेको भए विद्यालयलाई भन्नुहोस्।"],
      ["आफ्नो प्रोफाइल पूरा गर्नुहोस्", "फोटो र आफ्नो कामबारे छोटो परिचय राख्नुहोस्।"],
    ],
    offersTitle: "यहाँ के के गर्न सकिन्छ",
    offers: [
      ["अङ्क", "आफ्नो विषयको अङ्क राख्नुहोस्।"],
      ["सूचना", "विद्यालयले पठाएका सूचना पढ्नुहोस्।"],
      ["विद्यार्थीका रचना", "पढ्नुहोस् र विद्यार्थीलाई हौसला दिनुहोस्।"],
      ["तपाईंको अभिलेख", "विद्यालय बदले पनि प्रमाणपत्र आफूसँगै रहन्छ।"],
    ],
    appText: "एन्ड्रोइड, आइफोन र कम्प्युटरका लागि निःशुल्क। आफ्ना कक्षा सधैँ साथमा।",
  },
};

const ORGANISATION = {
  en: {
    someone: "Your organisation",
    dear: (name) => `Dear ${name},`,
    team: (organisation) => `${organisation} team`,
    why: "You get this email because this address was used to register your organisation on Praavyo.",
    preview: "Your organisation is approved. Here is how to start.",
    intro: "Your organisation is approved. On Praavyo you can hold events and trainings for schools and students, and show people what you do.",
    signIn: "Sign in to your organisation",
    signInHint: "Use the email address this message came to. Praavyo gives you a starting password, and you choose your own the first time.",
    stepsTitle: "Three steps to start",
    steps: [
      ["Complete your profile", "Add your logo, photos, location and what you teach."],
      ["Create your first event or training", "Praavyo checks it before schools see it."],
      ["Share your public page", "Send its link to families and schools."],
    ],
    offersTitle: "What you can do",
    offers: [
      ["Events", "Run competitions across schools."],
      ["Trainings", "Teach students or teachers."],
      ["Certificates", "Give them with your own logo."],
      ["Public page", "Let people find you and your work."],
    ],
    appText: "Free for Android, iPhone and computer. Follow your events from your phone.",
  },
  ne: {
    someone: "तपाईंको संस्था",
    dear: (name) => `आदरणीय ${name},`,
    person: (name) => `${name} ज्यू`,
    team: (organisation) => `${organisation} परिवार`,
    why: "यो ठेगाना राखेर तपाईंको संस्था प्राव्योमा दर्ता भएकाले यो इमेल पठाइएको हो।",
    preview: "तपाईंको संस्था स्वीकृत भयो। सुरु गर्ने तरिका यहाँ छ।",
    intro: "तपाईंको संस्था स्वीकृत भयो। प्राव्योमा तपाईं विद्यालय र विद्यार्थीका लागि कार्यक्रम र तालिम गर्न र आफ्नो काम सबैलाई देखाउन सक्नुहुन्छ।",
    signIn: "संस्थाको खाता खोल्नुहोस्",
    signInHint: "यो इमेल आएकै ठेगाना प्रयोग गर्नुहोस्। सुरुको पासवर्ड प्राव्योले दिन्छ, र पहिलो पटक साइन इन गर्दा तपाईं आफ्नै पासवर्ड राख्नुहुन्छ।",
    stepsTitle: "सुरु गर्ने तीन चरण",
    steps: [
      ["संस्थाको प्रोफाइल पूरा गर्नुहोस्", "लोगो, फोटो, ठेगाना र के सिकाउनुहुन्छ भन्ने राख्नुहोस्।"],
      ["पहिलो कार्यक्रम वा तालिम बनाउनुहोस्", "विद्यालयले देख्नुअघि प्राव्योले जाँच्छ।"],
      ["आफ्नो सार्वजनिक पेज पठाउनुहोस्", "यसको लिङ्क अभिभावक र विद्यालयलाई दिनुहोस्।"],
    ],
    offersTitle: "यहाँ के के गर्न सकिन्छ",
    offers: [
      ["कार्यक्रम", "धेरै विद्यालयबीच प्रतियोगिता गर्नुहोस्।"],
      ["तालिम", "विद्यार्थी वा शिक्षकलाई सिकाउनुहोस्।"],
      ["प्रमाणपत्र", "आफ्नै लोगोसहित दिनुहोस्।"],
      ["सार्वजनिक पेज", "मानिसले तपाईं र तपाईंको काम भेट्टाऊन्।"],
    ],
    appText: "एन्ड्रोइड, आइफोन र कम्प्युटरका लागि निःशुल्क। मोबाइलबाटै आफ्ना कार्यक्रम हेर्नुहोस्।",
  },
};

/** Anyone can type any name and any email when joining, so a web address never goes out as a name. */
const notALink = (name) => (/[/@]|\.\p{L}{2}/u.test(name) ? "" : name);

/** A new student: { subject, html, text }. `bySchool`: the school made the account. */
export function studentWelcomeEmail({ name, siteUrl, language: asked, bySchool = false }) {
  const language = emailLanguageOf(asked);
  const own = STUDENT[language];
  const { lastOffer, ...school } = SCHOOL_STUDENT[language];
  const words = bySchool ? { ...own, ...school, offers: [...own.offers.slice(0, 3), lastOffer] } : own;
  const title = notALink(oneLine(name)) || words.someone;
  return welcomeEmail({ words, language, siteUrl, mail: bySchool ? "school-student" : "student", title, dear: words.dear(title), signInPath: "/student/login" });
}

/** A teacher whose school made the account: { subject, html, text }. The password is not in it. */
export function teacherWelcomeEmail({ name, siteUrl, language: asked }) {
  const language = emailLanguageOf(asked);
  const words = TEACHER[language];
  const person = notALink(oneLine(name));
  const title = person || words.someone;
  return welcomeEmail({ words, language, siteUrl, mail: "teacher", title, dear: words.dear(person ? (words.person?.(person) ?? person) : title), signInPath: "/login?as=teacher" });
}

/** Praavyo approved the organisation: { subject, html, text }. The starting password is not in it. */
export function organisationWelcomeEmail({ organizationName, name, siteUrl, language: asked }) {
  const language = emailLanguageOf(asked);
  const words = ORGANISATION[language];
  const title = oneLine(organizationName) || words.someone;
  const person = oneLine(name);
  const dear = words.dear(person ? (words.person?.(person) ?? person) : words.team(title));
  return welcomeEmail({ words, language, siteUrl, mail: "organisation", title, dear, signInPath: "/login?as=organizer" });
}
