/**
 * The live talent catalogue: the built-in list (lib/talentDiscovery.js) plus
 * talents organisers have added (TalentItem). Server only.
 *
 * Every place that accepts a talent validates it here, so an added talent can
 * be published, searched, requested and chosen by students exactly like a
 * built-in one. Categories stay fixed: they drive search and notifications.
 */
import TalentItem from "@pravyo/db/models/TalentItem";
import { APIError } from "@/lib/infrastructure/apiResponse";
import { TALENT_CATEGORIES, talentCategory } from "@/lib/talent/talentDiscovery";

export const TALENT_LABEL_MIN = 2;
export const TALENT_LABEL_MAX = 60;
// Per organiser, per rolling day: enough for real use, not for spam.
export const DAILY_TALENT_LIMIT = 20;
const ADDER_ROLES = ["ORGANIZER", "SUPER_ADMIN"];

const squash = (value) => String(value || "").replace(/\s+/g, " ").trim();

/** Comparable form of a talent label: "  Hip  Hop " gives "hip hop". */
export function talentKey(label) {
  return squash(label).toLowerCase();
}

/**
 * A clean label for a new talent, or throws a 400 naming the problem.
 * Letters (English or Nepali), digits, spaces and & / - ' . ( ) + only.
 */
export function cleanTalentLabel(input) {
  const label = squash(input);
  if (label.length < TALENT_LABEL_MIN) throw new APIError("Write the talent name (at least 2 letters).", 400, "VALIDATION_ERROR");
  if (label.length > TALENT_LABEL_MAX) throw new APIError(`Keep the talent name under ${TALENT_LABEL_MAX} characters.`, 400, "VALIDATION_ERROR");
  if (!/[A-Za-zऀ-ॿ]/.test(label)) throw new APIError("The talent name needs letters, not only numbers or symbols.", 400, "VALIDATION_ERROR");
  if (!/^[A-Za-z0-9ऀ-ॿ &/\-'.()+]+$/.test(label)) {
    throw new APIError("Use letters, numbers, spaces and & / - ' . ( ) + only.", 400, "VALIDATION_ERROR");
  }
  // "guitar" becomes "Guitar"; an intentional "DJ" or "iOS" keeps its case.
  return label.charAt(0).toUpperCase() + label.slice(1);
}

// Built-in items end with an "Other …" catch-all; added talents go before it.
function mergeItems(builtIn, added) {
  const otherIndex = builtIn.findIndex((item) => /^other\b/i.test(item));
  const head = otherIndex === -1 ? builtIn : builtIn.slice(0, otherIndex);
  const tail = otherIndex === -1 ? [] : builtIn.slice(otherIndex);
  return [...head, ...added, ...tail];
}

/**
 * Categories with built-in and active added talents:
 * [{ value, label, items: string[], addedItems: string[] }].
 */
export async function loadTalentCatalog() {
  const added = await TalentItem.find({ status: "ACTIVE" }).select("category label").sort({ label: 1 }).lean();
  const byCategory = new Map();
  for (const row of added) {
    const list = byCategory.get(row.category) || [];
    list.push(row.label);
    byCategory.set(row.category, list);
  }
  return TALENT_CATEGORIES.map((category) => {
    const addedItems = byCategory.get(category.value) || [];
    return {
      value: category.value,
      label: category.label,
      items: mergeItems(category.items, addedItems),
      addedItems,
    };
  });
}

function builtInMatch(categoryValue, label) {
  const key = talentKey(label);
  const category = talentCategory(categoryValue);
  return category?.items.find((item) => talentKey(item) === key) || "";
}

/**
 * The canonical label of a talent in this category (built-in or active added),
 * or "" when it is not in the catalogue. Case and spacing are forgiven.
 */
export async function resolveTalentItem(categoryValue, item) {
  const category = talentCategory(categoryValue);
  if (!category || !squash(item)) return "";
  const builtIn = builtInMatch(category.value, item);
  if (builtIn) return builtIn;
  const added = await TalentItem.findOne({ category: category.value, key: talentKey(item), status: "ACTIVE" })
    .select("label")
    .lean();
  return added?.label || "";
}

/** Async cleanTalentCategories: keeps valid {category, item} rows, canonical labels, no duplicates. */
export async function resolveTalentCategories(input, { max = 20 } = {}) {
  const rows = Array.isArray(input) ? input.slice(0, max) : [];
  const result = [];
  const seen = new Set();
  for (const row of rows) {
    const category = String(row?.category || "").toUpperCase();
    const item = await resolveTalentItem(category, row?.item);
    if (!item) continue;
    const key = `${category}:${talentKey(item)}`;
    if (seen.has(key)) continue;
    seen.add(key);
    result.push({ category, item });
  }
  return result;
}

/** Where a label already exists in another category, if anywhere. */
async function findElsewhere(categoryValue, label) {
  const key = talentKey(label);
  for (const category of TALENT_CATEGORIES) {
    if (category.value === categoryValue) continue;
    const builtIn = category.items.find((item) => talentKey(item) === key);
    if (builtIn) return { category: category.value, categoryLabel: category.label, item: builtIn };
  }
  const added = await TalentItem.findOne({ key, status: "ACTIVE", category: { $ne: categoryValue } })
    .select("category label")
    .lean();
  if (added) {
    return { category: added.category, categoryLabel: talentCategory(added.category)?.label || added.category, item: added.label };
  }
  return null;
}

/**
 * Add a talent to a category for everyone to use. Returns
 * { category, item, created }. An existing talent with the same name is
 * returned instead of duplicated. The same name in another category returns
 * { conflict: { message, existing } } so the caller can offer that one.
 */
export async function addTalentItem({ category: categoryInput, label: labelInput, session }) {
  if (!ADDER_ROLES.includes(session?.user?.role)) throw new APIError("You cannot add talents.", 403, "FORBIDDEN");
  const category = talentCategory(categoryInput);
  if (!category) throw new APIError("Choose a talent category first.", 400, "VALIDATION_ERROR");
  const label = cleanTalentLabel(labelInput);
  const key = talentKey(label);

  const builtIn = builtInMatch(category.value, label);
  if (builtIn) return { category: category.value, item: builtIn, created: false };

  const existing = await TalentItem.findOne({ category: category.value, key }).select("label status").lean();
  if (existing?.status === "ACTIVE") return { category: category.value, item: existing.label, created: false };
  if (existing) throw new APIError(`"${existing.label}" was removed from this category by Praavyo and cannot be added again.`, 409, "TALENT_HIDDEN");

  const elsewhere = await findElsewhere(category.value, label);
  if (elsewhere) {
    return {
      conflict: {
        message: `"${elsewhere.item}" already exists under ${elsewhere.categoryLabel}. Use it from there instead.`,
        existing: elsewhere,
      },
    };
  }

  if (session.user.role !== "SUPER_ADMIN") {
    const since = new Date(Date.now() - 24 * 60 * 60 * 1000);
    const recent = await TalentItem.countDocuments({ createdBy: session.user.id, createdAt: { $gte: since } });
    if (recent >= DAILY_TALENT_LIMIT) {
      throw new APIError(`You can add up to ${DAILY_TALENT_LIMIT} new talents a day. Try again tomorrow or choose an existing talent.`, 429, "TALENT_LIMIT");
    }
  }

  try {
    const row = await TalentItem.create({
      category: category.value,
      label,
      key,
      createdBy: session.user.id,
      createdByRole: session.user.role,
    });
    return { category: category.value, item: row.label, created: true };
  } catch (error) {
    // Two organisers adding the same talent at once: the unique index keeps one.
    if (error?.code === 11000) {
      const winner = await TalentItem.findOne({ category: category.value, key }).select("label status").lean();
      if (winner?.status === "ACTIVE") return { category: category.value, item: winner.label, created: false };
    }
    throw error;
  }
}
