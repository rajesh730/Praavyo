# Independent Students, Part 2: The Account

> **For agentic workers:** REQUIRED SUB-SKILL: superpowers:executing-plans. Steps use checkbox syntax for tracking.

**Goal:** A student without a school can sign up, sign in, and use Home, My Journey and Settings.

**Architecture:** Owner's rule (2026-12-22): **one for all**. The same sign-in page, home page, settings and `Student` record serve students with and without a school; school-only parts are hidden, not copied. The only new page is sign-up.

**Tech Stack:** Next.js, NextAuth, Mongoose, Jest.

**Spec:** `docs/product/independent-student-accounts.md`

## Global Constraints

- Sign-up is off by default: `PlatformSetting.governance.independentStudentSignup`.
- Required: first name, last name, email, grade (Nursery to Grade 10), password. Optional: phone, school name.
- No parent fields. A typed school is never shown as confirmed.
- The starting password `password@123` is never accepted.
- The live database is not touched; the browser check uses a temporary local one.
- The owner commits; do not commit.

## Review Focus

- The email belongs to a teacher, school or another student: clear message, no account.
- The same form is sent twice at once: one account, one clear error.
- "Bachelor Year 1" or "Grade 11" sent straight to the API: refused.
- A school registers a student with an email an independent student already uses: clear message, not a server error.
- Two students who both have no school must never see each other's private images.

## Task 1: Rules and sign-up API

**Files:** create `packages/core/independentStudents.js`, `apps/pravyo/lib/students/independentStudents.js`, `apps/pravyo/app/api/student/register/route.js`; modify `PlatformSetting`, `platformActivityActions.js`; test `tests/api/independent-signup.route.test.js`

**Produces:** `SELF_SIGNUP_GRADES`, `currentSchoolYearStart(now)`, `needsGradeConfirmation(student, now)`, `isSelfSignupOpen()`, `parseSelfSignup(body)`, `createIndependentStudent(value)`.

- [x] Tests for each Review Focus line above, then implement.

## Task 2: One sign-in for all

**Files:** `packages/auth/authOptions.js`, `lib/auth/passwordRecovery.js`, `app/student/login/page.js`, `components/auth/ForgotPasswordForm.js`

- [x] IEMIS number, Praavyo ID or email all work in the same box, and for a forgotten password.

## Task 3: Sign-up page and shared screens

**Files:** create `app/student/register/page.js`, `components/student/StudentSignUpForm.js`, `components/student/MyDetailsCard.js`, `app/api/student/my-details/route.js`; modify the student dashboard, `TodayPanel`, `StudentActivityOverview`, `activity-summary`, account page, `proxy.js`, `appNavigation.js`, `SuperAdminSettingsManager`

- [x] The student edits their own details until a school connects, and confirms the grade each school year.

## Task 4: Portfolio pictures

**Files:** `app/api/media/upload/route.js`, `app/api/media/r2/[id]/route.js`

- [x] Portfolio pictures work without a school; private pictures need a real owner or school match.

## Task 5: Verify

- [x] Web tests, lint, structure, build, then the whole journey in a browser on a temporary database.
