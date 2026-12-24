const idOf = (value) => String(value?._id || value || "");

/**
 * Who is in an event, school by school, for whoever runs it across schools.
 * Students without a school come last, each with the parent's phone.
 */
export function joinedBySchool(entries = []) {
  const groups = new Map();
  entries.filter((entry) => entry.student).forEach((entry) => {
    const id = idOf(entry.school);
    if (!groups.has(id)) {
      groups.set(id, {
        id: id || "none",
        name: id ? entry.school?.schoolName || entry.school?.name || "School" : "Students without a school",
        contactName: id ? entry.school?.principalName || entry.contactPerson || "" : "",
        phone: id ? entry.school?.schoolPhone || entry.contactPhone || "" : "",
        students: [],
      });
    }
    groups.get(id).students.push({
      id: idOf(entry.student),
      name: entry.student.name || "Student",
      grade: entry.student.grade || "",
      team: entry.teamName || "",
      parentPhone: entry.student.parentPhone || "",
    });
  });
  return [...groups.values()]
    .map((group) => ({ ...group, students: group.students.sort((a, b) => a.team.localeCompare(b.team) || a.name.localeCompare(b.name)) }))
    .sort((a, b) => (a.id === "none") - (b.id === "none") || a.name.localeCompare(b.name));
}
