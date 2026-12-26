/** A school signs up: its four short steps, what each one needs, and what is sent. */

export const REGISTRATION_STEPS = ["School", "Address", "Principal", "Password"];

export const EMPTY_REGISTRATION = {
  schoolName: "", iemisNumber: "", establishedYear: "", establishedYearCalendar: "AD", schoolPhone: "", schoolEmail: "", maxGrade: 10, emailLanguage: "ne", website: "",
  province: "", district: "", municipality: "", ward: "", tole: "", streetAddress: "", postalCode: "",
  principalName: "", principalPhone: "",
  password: "", confirmPassword: "",
};

/** The year of today in the Nepali calendar, which starts in the middle of April. */
function thisYear(calendar) {
  const today = new Date();
  if (calendar !== "BS") return today.getFullYear();
  const started = today.getMonth() > 3 || (today.getMonth() === 3 && today.getDate() >= 14);
  return today.getFullYear() + (started ? 57 : 56);
}

function yearProblem(value, calendar) {
  if (!/^\d{4}$/.test(String(value).trim())) return "Write the year with 4 digits.";
  const year = Number(value);
  const last = thisYear(calendar);
  return year < (calendar === "BS" ? 1957 : 1900) || year > last ? `Write a year in ${calendar}, up to ${last}.` : "";
}

const NEEDED = [
  [
    ["schoolName", "Write the school's name."],
    ["iemisNumber", "Write the school's IEMIS number."],
    ["establishedYear", "Write the year with 4 digits."],
    ["schoolPhone", "Write the school's phone number."],
    ["schoolEmail", "Write the school's email."],
  ],
  [
    ["province", "Choose the province."],
    ["district", "Choose the district."],
    ["municipality", "Write the municipality."],
    ["ward", "Choose the ward."],
  ],
  [
    ["principalName", "Write the principal's name."],
    ["principalPhone", "Write the principal's phone number."],
  ],
  [],
];

/** What is still missing or wrong in one step: { field: "what to do" }. */
export function registrationProblems(step, form) {
  const problems = Object.fromEntries(NEEDED[step].filter(([field]) => !String(form[field] ?? "").trim()));
  const check = (field, problem) => { if (problem && !problems[field]) problems[field] = problem; };

  if (step === 0) {
    check("iemisNumber", /^[A-Za-z0-9-]{1,50}$/.test(form.iemisNumber.trim()) ? "" : "Use letters, numbers and hyphens only.");
    check("establishedYear", yearProblem(form.establishedYear, form.establishedYearCalendar));
    check("schoolEmail", /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.schoolEmail.trim()) ? "" : "Write the whole email address.");
  }
  if (step === 3) {
    if (!/^(?=.*[A-Za-z])(?=.*\d).{8,}$/.test(form.password)) problems.password = "At least 8 characters, with a letter and a number.";
    else if (form.password !== form.confirmPassword) problems.confirmPassword = "The two passwords are not the same.";
  }
  return problems;
}

/** The body of POST /api/register. The school signs in with its own email. */
export function registrationPayload(form) {
  const { maxGrade, confirmPassword, ...details } = form;
  const text = Object.fromEntries(Object.entries(details).map(([key, value]) => [key, key === "password" ? value : String(value).trim()]));
  return {
    ...text,
    email: text.schoolEmail,
    establishedYear: Number.parseInt(text.establishedYear, 10),
    schoolLocation: [
      text.streetAddress, text.tole, text.municipality, text.ward && `Ward ${text.ward}`, text.district, text.province,
      text.postalCode && `Postal Code ${text.postalCode}`,
    ].filter(Boolean).join(", "),
    educationLevels: { school: true },
    schoolConfig: { schoolLevel: { minGrade: 1, maxGrade: Number(maxGrade) } },
  };
}
