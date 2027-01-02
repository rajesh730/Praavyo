import { gradeDigits } from "@pravyo/core/gradeLevels";

/**
 * Each student screen has its own picture, colour and one short line (owner,
 * 2027-01-02: a student of 10 to 14 must see at once where they are). The
 * picture is the one of the menu. Without `says` the screen has a clear top of
 * its own, and only the menu uses the colour. Colours: `.tone-*` in globals.css.
 */
export const SCREEN_LOOKS = {
  "/student/school-wall": { tone: "blue", says: "Read stories by students" },
  "/student/khoj": { tone: "orange" },
  "/student/learn": { tone: "purple" },
  "/student/my-school": { tone: "green" },
  "/student/journey": { tone: "blue" },
  "/student/events": { tone: "green", says: "Join something new" },
  "/student/connections": { tone: "purple", says: "Follow friends and see who follows you" },
  "/student/messages": { tone: "teal", says: "Write to your friends" },
  "/student/notices": { tone: "orange", says: "News for you" },
  "/student/writing": { tone: "orange", says: "Your stories, poems and ideas" },
  "/student/journey/certificates": { tone: "pink", says: "Everything you have earned" },
  "/student/learning/cas": { tone: "green" },
  "/student/magazine": { tone: "blue", says: "The best writing, chosen for you" },
  "/student/search": { tone: "gold", says: "Find a friend or a story" },
  "/student/feedback": { tone: "green", says: "Ask, tell a problem or share an idea. Your school can answer here." },
  "/student/account": { tone: "grey", says: "Your details, password and alerts" },
};

/** Up to Grade 9, about 14 years old: the profile shows one thing at a time. */
export function isYoungStudent(grade) {
  const digits = gradeDigits(grade);
  return digits >= 1 && digits <= 9 && !/bachelor|master|college/i.test(String(grade));
}
