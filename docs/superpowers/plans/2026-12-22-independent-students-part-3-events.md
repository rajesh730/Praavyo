# Independent Students, Part 3: Events and Certificates

> **For agentic workers:** REQUIRED SUB-SKILL: superpowers:executing-plans. Steps use checkbox syntax for tracking.

**Goal:** A student without a school can join an event that Praavyo or an approved organiser opened to them, and earn its certificate.

**Architecture:** Same events, entries, rounds, results and certificates as school students. An entry with no school (`school: null`) is an independent student's. All rules that differ live in `apps/pravyo/lib/events/independentEntry.js`.

**Tech Stack:** Next.js, Mongoose, Jest.

**Spec:** `docs/product/independent-student-accounts.md`

## Global Constraints

- `Event.openToIndependents` is off by default; platform and organiser events only; individual events only.
- Super Admin approval of organiser events stays, and an organiser cannot change this option after approval.
- Grade and total limits apply; the per-school limit does not.
- The student confirms their email, and their grade for the running school year, before joining.
- Organisers see name, grade and "Independent student"; never email, phone or Praavyo ID.
- Public results say "Independent student", with no name and no certificate link.
- The live database is not touched. The owner commits; do not commit.

## Review Focus

- No school must never mean "every school": an independent student sees only their own entry and result.
- Two students take the last place at once: one gets it.
- A student the organiser removed cannot simply join again.
- An event with independent entries is turned into a team event: refused.
- Editing an event from another screen must not switch the option off.

## Tasks

- [x] Sign-in forms: password never in the web address (staff, parent, and the other first-load password forms).
- [x] Rules, join, withdraw (`independentEntry.js`, participate route), with tests.
- [x] Event option: create, edit, organiser submit, Super Admin review.
- [x] Entry privacy: manage, rounds, results.
- [x] Certificates, verify, public results, alerts.
- [x] Student screens: Events in the menu, list, details, notices.
- [x] Browser journey, full checks, docs.
