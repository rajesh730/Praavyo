/**
 * Who a Praavyo (PLATFORM) notice reaches: the schools, the students who have
 * no school, or both. Students at a school hear from their school. Notices
 * saved before this choice existed went to the schools.
 */
export function platformAudience(value) {
  const audience = {
    schools: value?.schools !== false,
    students: value?.students === true,
    teachers: false,
    parents: false,
  };
  return audience.schools || audience.students ? audience : null;
}

export function platformAudienceText(value) {
  const audience = platformAudience(value);
  return [audience?.schools && "All schools", audience?.students && "Students without a school"].filter(Boolean).join(" + ");
}
