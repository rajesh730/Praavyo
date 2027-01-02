/**
 * The free UI/UX training (owner, 2026-12-28): online, 30 seats, for every
 * student on Praavyo up to Grade 12. Students register themselves, unlike the
 * trainings schools register for (lib/trainings).
 *
 * Every date is here and nowhere else. The pop-up, the strip and the page read
 * them and take themselves away when the training has started.
 */
export const FREE_TRAINING = {
  id: "uiux-2027-01",
  title: "UI/UX Design Training",
  seats: 30,
  opensAt: "2027-01-01T10:00:00+05:45",
  // Registration ends when the day of the first class begins.
  closesAt: "2027-01-04T00:00:00+05:45",
  // The day after the first class: nothing is shown any more.
  endsAt: "2027-01-05T00:00:00+05:45",
};
export const FREE_TRAINING_PATH = "/free-training";

/** The day of the first class in Nepal, as "2027-01-04". */
export const firstClassDay = (training = FREE_TRAINING) => training.closesAt.slice(0, 10);

const at = (value) => new Date(value).getTime();

/** SOON: opens later. OPEN: students register. STARTED: the first day. OVER. */
export function phaseAt(now, training = FREE_TRAINING) {
  if (now < at(training.opensAt)) return "SOON";
  if (now < at(training.closesAt)) return "OPEN";
  return now < at(training.endsAt) ? "STARTED" : "OVER";
}

/** What the countdown runs to, or null when nothing is counted. */
export function countdownTarget(phase, training = FREE_TRAINING) {
  if (phase === "SOON") return at(training.opensAt);
  return phase === "OPEN" ? at(training.closesAt) : null;
}

export function timeLeft(target, now) {
  const seconds = Math.max(0, Math.ceil((target - now) / 1000));
  return {
    days: Math.floor(seconds / 86400),
    hours: Math.floor((seconds % 86400) / 3600),
    minutes: Math.floor((seconds % 3600) / 60),
    seconds: seconds % 60,
  };
}

const WORDS = {
  en: {
    event: "Praavyo event",
    free: "FREE",
    title: "UI/UX Design Training",
    forWhom: "For every Praavyo student",
    onlySeats: "Only 30 seats",
    SOON: { lead: "Get ready!", count: "Registration opens in", when: "Friday, 1 January, 10:00 in the morning" },
    OPEN: { lead: "It's open! Hurry up.", count: "Registration closes in", when: "Class starts Monday, 4 January" },
    STARTED: { lead: "Class starts today!", count: "", when: "Monday, 4 January" },
    days: "days", hours: "hours", minutes: "min", seconds: "sec",
    see: "See the training",
    grab: "Grab my seat",
    later: "Close",
    shareLabel: "Share",
    calendar: "Add to calendar",
    left: (left, seats) => `${left} of ${seats} seats left`,
    full: "All seats are taken",
    closed: "Registration is closed.",
    parent: "Your child registers from their own Praavyo account.",
    facts: ["Online, for students up to Grade 12.", "Learn how apps and websites are designed.", "Finish the training and earn your verified certificate."],
  },
  ne: {
    event: "Praavyo कार्यक्रम",
    free: "निःशुल्क",
    title: "UI/UX डिजाइन तालिम",
    forWhom: "Praavyo का सबै विद्यार्थीलाई",
    onlySeats: "जम्मा ३० सिट",
    SOON: { lead: "तयार हुनुहोस्!", count: "दर्ता खुल्न बाँकी", when: "शुक्रबार, जनवरी १, बिहान १० बजे" },
    OPEN: { lead: "दर्ता खुल्यो! छिटो गर्नुहोस्।", count: "दर्ता बन्द हुन बाँकी", when: "कक्षा सोमबार, जनवरी ४ देखि" },
    STARTED: { lead: "कक्षा आजदेखि सुरु!", count: "", when: "सोमबार, जनवरी ४" },
    days: "दिन", hours: "घण्टा", minutes: "मिनेट", seconds: "सेकेन्ड",
    see: "तालिम हेर्नुहोस्",
    grab: "तालिम हेर्नुहोस्",
    later: "बन्द गर्नुहोस्",
    shareLabel: "सेयर",
    calendar: "क्यालेन्डरमा राख्नुहोस्",
    left: (left, seats) => `${seats} मध्ये ${left} सिट बाँकी`,
    full: "सबै सिट भरिए",
    closed: "दर्ता बन्द भयो।",
    parent: "तपाईंको बच्चाले आफ्नै Praavyo खाताबाट दर्ता गर्छ।",
    facts: ["अनलाइन, कक्षा १२ सम्मका विद्यार्थीका लागि।", "एप र वेबसाइट कसरी डिजाइन गरिन्छ भनेर सिक्ने।", "तालिम पूरा गरेपछि प्रमाणित प्रमाणपत्र पाइन्छ।"],
  },
};
export const trainingWords = (language) => WORDS[language] || WORDS.en;

/** A number in the digits of the language. */
export const digits = (value, language) => (language === "ne" ? String(value).replace(/\d/g, (digit) => "०१२३४५६७८९"[digit]) : String(value));

/** The page, in the language the person came from. */
export const trainingPath = (language) => (language === "ne" ? `${FREE_TRAINING_PATH}?lang=ne` : FREE_TRAINING_PATH);

/** Adds the opening of registration, or the first class, to Google Calendar. */
export function calendarLink(phase, origin = "https://www.praavyo.com") {
  const soon = phase === "SOON";
  const link = `${origin}${FREE_TRAINING_PATH}`;
  const query = new URLSearchParams({
    action: "TEMPLATE",
    text: soon ? "Praavyo: free UI/UX training registration opens" : "Praavyo: UI/UX training, first class",
    // 10:00 in Nepal is 04:15 in UTC. The class has no hour yet: the whole day.
    dates: soon ? "20270101T041500Z/20270101T044500Z" : "20270104/20270105",
    details: soon ? `Only 30 seats. Grab yours: ${link}` : `Online. Open the class here: ${link}`,
  });
  return `https://calendar.google.com/calendar/render?${query}`;
}
