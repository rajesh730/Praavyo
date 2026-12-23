# Independent Students, Part 1: Foundation

> **For agentic workers:** REQUIRED SUB-SKILL: superpowers:executing-plans. Steps use checkbox syntax for tracking.

**Goal:** A student record can exist without a school, sign in, and reach only its own records.

**Architecture:** Two new student statuses, `INDEPENDENT` and `MERGED`. School features match `ACTIVE`, so they stay closed; own-record features open through `STUDENT_SIGN_IN_STATUSES`. Every lookup that uses neither rule is closed explicitly.

**Tech Stack:** Next.js, NextAuth, Mongoose, Jest.

**Spec:** `docs/product/independent-student-accounts.md`

## Global Constraints

- One student, one `Student` record. No second collection, no placeholder school.
- Nothing in this part creates an independent student. There is no sign-up yet.
- Existing students' behaviour and data do not change. No database script runs.
- Talent discovery and public pages stay closed to independent students.
- The database is live: tests use mocks or unsaved documents only.
- The owner commits; do not commit. Keep each file's line endings.

## Review Focus

- A document changes from `INDEPENDENT` to `ACTIVE` without a school: must fail validation.
- A school opens an independent student's id: "not found" or "forbidden", never a crash.
- A school knows a Praavyo ID and birth date: must not pull the student in by transfer.
- A session from before this change has no `independent` value: must behave as before.
- An independent student posts `visibility: PUBLIC` directly to the API: must be refused.

## Task 1: Status rules and the student record

**Files:** `packages/db/studentStatus.js`, `packages/db/models/Student.js`, test `apps/pravyo/tests/lib/independentStudents.test.js`

**Produces:** `NO_SCHOOL_STATUSES = ["INDEPENDENT", "MERGED"]`, `HIDDEN_FROM_PUBLIC_STATUSES = ["INACTIVE", "INDEPENDENT", "MERGED"]`, `isIndependentStudentStatus(status): boolean`; Student fields `claimedSchool { name, school }`, `gradeYearStart`, `mergedInto`, `mergedAt`.

- [x] Test: `INDEPENDENT` may sign in and `MERGED` may not; both are off the roster; neither is lifelong.
- [x] Test: an independent document validates without school and roll number; an `ACTIVE` one does not.
- [x] Implement; run the test.

## Task 2: Session, pages and menu

**Files:** `packages/auth/authOptions.js`, `apps/pravyo/proxy.js`, `components/navigation/appNavigation.js`, `components/layout/DashboardLayout.js`, `components/layout/Sidebar.js`, `app/student/journey/page.js`

**Consumes:** `isIndependentStudentStatus`. **Produces:** `session.user.independent: boolean`, `INDEPENDENT_STUDENT_NAV_LINKS`, `getRoleNavigationLinks(role, { lifelong, independent })`.

- [x] Test: the independent menu is exactly My Journey and Settings; other menus are unchanged.
- [x] Set the value at sign-in and on every revalidation, so connecting a school later opens the full app.
- [x] Proxy: any other student page redirects to `/student/journey`.

## Task 3: Close the gaps

**Files:** `lib/auth/authz.js`, `lib/parents/guardianBackfill.js`, `lib/talent/talentDiscovery.js`, `app/api/students/transfer/route.js`, `app/api/students/transfer/search/route.js`, `app/api/students/[id]/status/route.js`, `app/api/student/public-profile/route.js`, `app/api/student/talent-discovery/route.js`, `app/students/[id]/page.js`, `app/students/[id]/opengraph-image.js`, `app/search/page.js`, `packages/auth/parentAccess.js`

- [x] Tests: transfer search returns 404; status change returns 403; `PUBLIC` returns 403; talent opt-in returns 403; an independent profile is never discoverable.
- [x] Implement each with the constants from Task 1.

## Task 4: Verify and document

- [x] Full web tests against the "before" result, lint, structure check.
- [x] Update "Registration authority" in `docs/product/lifelong-portfolio.md`; refresh the inventory.
