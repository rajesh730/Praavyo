import MagazineIssue from "@/models/MagazineIssue";

function getMonthName(month, year) {
  return new Intl.DateTimeFormat("en", { month: "long" }).format(
    new Date(year, month - 1, 1)
  );
}

function buildIssueTitle({ issueNumber, month, year }) {
  const monthName = new Intl.DateTimeFormat("en", { month: "long" }).format(
    new Date(year, month - 1, 1)
  );
  return `${monthName} Magazine ${issueNumber}`;
}

export async function getOrCreateCurrentMagazineIssue(schoolId, date = new Date()) {
  const issueDate = new Date(date);
  const month = issueDate.getMonth() + 1;
  const year = issueDate.getFullYear();
  const monthEnd = new Date(year, month, 0, 23, 59, 59, 999);
  // After the highest, not after how many there are: the school may have
  // deleted one, and two magazines of a month must not share a name.
  const last = await MagazineIssue.findOne({ school: schoolId, month, year }).sort({ weekNumber: -1 }).select("weekNumber").lean();
  const issueNumber = (last?.weekNumber || 0) + 1;
  const title = buildIssueTitle({ issueNumber, month, year });

  return MagazineIssue.create({
    school: schoolId,
    weekStart: issueDate,
    weekEnd: monthEnd,
    weekNumber: issueNumber,
    month,
    year,
    title,
    status: "DRAFT",
    publishedAt: null,
  });
}

export async function getCurrentMagazineIssue(schoolId) {
  return MagazineIssue.findOne({ school: schoolId }).sort({
    weekStart: -1,
    createdAt: -1,
  });
}

export function serializeMagazineIssue(issue) {
  if (!issue) return null;
  const issueDate =
    issue.publishedAt || issue.weekStart || issue.createdAt || new Date();
  const date = new Date(issueDate);
  const month = issue.month || date.getMonth() + 1;
  const year = issue.year || date.getFullYear();
  const weekNumber = issue.weekNumber || 1;
  const title =
    issue.titleEdited && issue.title
      ? issue.title
      : month && year && weekNumber
        ? buildIssueTitle({ issueNumber: weekNumber, month, year })
        : issue.title;

  return {
    id: String(issue._id),
    title,
    weekStart: issue.weekStart,
    weekEnd: issue.weekEnd,
    weekNumber,
    month,
    monthLabel: month && year ? `${getMonthName(month, year)} ${year}` : "",
    year,
    status: issue.status,
    acceptingSubmissions: Boolean(issue.acceptingSubmissions),
    writingOpenedAt: issue.writingOpenedAt || null,
    writingClosedAt: issue.writingClosedAt || null,
    titleEdited: Boolean(issue.titleEdited),
    publishedAt: issue.publishedAt,
    showOnHome: Boolean(issue.showOnHome),
    homeShownAt: issue.homeShownAt,
    // Families were told once that it is out; publishing again tells nobody.
    announced: Boolean(issue.publishedNotice),
  };
}

/**
 * Magazines a student can write for: the school's DRAFT issues. Once the
 * school publishes one it is closed for writing and lives only in the
 * magazine section.
 */
export async function listOpenMagazineIssues(schoolId) {
  if (!schoolId) return [];
  const issues = await MagazineIssue.find({ school: schoolId, status: "DRAFT", acceptingSubmissions: true })
    .sort({ weekStart: -1, createdAt: -1 })
    .lean();
  return issues.map(serializeMagazineIssue);
}

/** The open issue with this id at this school, or null. */
export async function findOpenMagazineIssue(schoolId, issueId) {
  if (!schoolId || !/^[a-f\d]{24}$/i.test(String(issueId || ""))) return null;
  return MagazineIssue.findOne({ _id: issueId, school: schoolId, status: "DRAFT", acceptingSubmissions: true }).lean();
}
