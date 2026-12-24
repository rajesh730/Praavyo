/**
 * Controlled talent taxonomy for discovery. Labels are intentionally broad so
 * clubs, schools and students can find one another without inventing a new
 * spelling for every talent. The values are stable slugs; labels can change.
 */
export const TALENT_CATEGORIES = [
  { value: "SPORTS", label: "Sports & athletics", items: ["Football", "Cricket", "Basketball", "Volleyball", "Athletics", "Swimming", "Badminton", "Table tennis", "Tennis", "Gymnastics", "Martial arts", "Cycling", "Chess", "Other sports"] },
  { value: "MUSIC", label: "Music & singing", items: ["Singing", "Guitar", "Piano / keyboard", "Drums", "String instruments", "Wind instruments", "Traditional instruments", "Music composition", "Other music"] },
  { value: "DANCE", label: "Dance & movement", items: ["Classical dance", "Folk dance", "Contemporary dance", "Hip-hop", "Cultural dance", "Choreography", "Other dance"] },
  { value: "THEATRE", label: "Theatre & performing arts", items: ["Acting", "Stage performance", "Comedy", "Storytelling", "Directing", "Stage production", "Other performing arts"] },
  { value: "VISUAL_ARTS", label: "Visual art & design", items: ["Drawing", "Painting", "Sculpture", "Crafts", "Photography", "Graphic design", "Fashion design", "Animation", "Other visual art"] },
  { value: "WRITING", label: "Writing & literature", items: ["Creative writing", "Poetry", "Story writing", "Journalism", "Essay writing", "Book review", "Other writing"] },
  { value: "SPEAKING", label: "Speaking & communication", items: ["Public speaking", "Debate", "Model United Nations", "Presentation", "Anchoring", "Interviewing", "Other communication"] },
  { value: "ACADEMICS", label: "Academic excellence", items: ["Mathematics", "Science", "Social studies", "General knowledge", "Quiz", "Research", "Other academics"] },
  { value: "TECHNOLOGY", label: "Technology & digital", items: ["Coding", "Web development", "App development", "Artificial intelligence", "Data", "Digital literacy", "Cyber safety", "Other technology"] },
  { value: "ROBOTICS", label: "Robotics & engineering", items: ["Robotics", "Electronics", "Engineering design", "3D printing", "Problem solving", "Invention", "Other engineering"] },
  { value: "ENTREPRENEURSHIP", label: "Entrepreneurship & business", items: ["Business idea", "Business planning", "Marketing", "Sales", "Finance", "Social enterprise", "Other business"] },
  { value: "LEADERSHIP", label: "Leadership & service", items: ["Student leadership", "Community service", "Volunteering", "Peer mentoring", "Event organising", "Advocacy", "Other leadership"] },
  { value: "LANGUAGES", label: "Languages & culture", items: ["English", "Nepali", "Local language", "Foreign language", "Translation", "Cultural knowledge", "Other languages"] },
  { value: "MEDIA", label: "Media & content", items: ["Podcasting", "Radio", "Content writing", "Social media", "Audio production", "Editing", "Other media"] },
  { value: "CULINARY", label: "Cooking & hospitality", items: ["Cooking", "Baking", "Food presentation", "Hospitality", "Event service", "Other hospitality"] },
  { value: "ENVIRONMENT", label: "Nature & environment", items: ["Gardening", "Environmental action", "Wildlife", "Climate projects", "Sustainability", "Other environment"] },
  { value: "PRACTICAL", label: "Practical & vocational", items: ["Carpentry", "Electrical work", "Plumbing", "Mechanics", "Repair", "Handicraft", "Other practical skill"] },
  { value: "GAMING", label: "Gaming & strategy", items: ["Esports", "Strategy games", "Game design", "Game development", "Other gaming"] },
  { value: "WELLBEING", label: "Health & wellbeing", items: ["Yoga", "Fitness", "First aid", "Mindfulness", "Other wellbeing"] },
  { value: "OTHER", label: "Other talent", items: ["Other"] },
];

const categoryMap = new Map(TALENT_CATEGORIES.map((category) => [category.value, category]));

export function talentCategory(value) {
  return categoryMap.get(String(value || "").toUpperCase()) || null;
}

export function validTalentItem(categoryValue, item) {
  const category = talentCategory(categoryValue);
  const normalized = String(item || "").trim();
  return Boolean(category && normalized && category.items.includes(normalized));
}

export function cleanTalentCategories(input) {
  const rows = Array.isArray(input) ? input : [];
  const seen = new Set();
  const result = [];
  for (const row of rows.slice(0, 20)) {
    const category = String(row?.category || "").toUpperCase();
    const item = String(row?.item || "").trim();
    if (!validTalentItem(category, item)) continue;
    const key = `${category}:${item}`;
    if (seen.has(key)) continue;
    seen.add(key);
    result.push({ category, item });
  }
  return result;
}

export function talentLabels(categories = []) {
  return categories.map((row) => ({
    category: row.category,
    item: row.item,
    categoryLabel: talentCategory(row.category)?.label || row.category,
  }));
}

// HIDDEN_FROM_PUBLIC_STATUSES (packages/db/studentStatus.js) and INDEPENDENT.
// Browser pages import this file, so it cannot import from the database package;
// tests/lib/independentStudents.test.js keeps the two in step.
const NOT_DISCOVERABLE_STATUSES = ["INACTIVE", "INDEPENDENT", "MERGED", "BLOCKED"];

export function isTalentProfileDiscoverable(profile, student) {
  // Independent students are never matched anonymously or invited: organisers
  // find them by their public page instead (lib/talent/openStudents.js).
  if (!profile || !student || NOT_DISCOVERABLE_STATUSES.includes(student.status)) return false;
  if (profile.studentOptIn) return true;
  const approval = profile.schoolApproval;
  const studentSchool = student.school?._id || student.school;
  return approval?.status === "APPROVED" && Boolean(approval.studentPermissionConfirmed) &&
    String(approval.school || "") === String(studentSchool || "");
}

export function serializeTalentProfile(profile, student = null) {
  return {
    id: String(profile?._id || profile?.id || ""),
    studentOptIn: Boolean(profile?.studentOptIn),
    studentOptedAt: profile?.studentOptedAt || null,
    categories: talentLabels(profile?.categories || []),
    schoolApproval: {
      status: profile?.schoolApproval?.status || "NONE",
      school: profile?.schoolApproval?.school ? String(profile.schoolApproval.school) : null,
      studentPermissionConfirmed: Boolean(profile?.schoolApproval?.studentPermissionConfirmed),
      approvedAt: profile?.schoolApproval?.approvedAt || null,
      note: profile?.schoolApproval?.note || "",
    },
    discoverable: isTalentProfileDiscoverable(profile, student),
  };
}

