# Data ownership and access contracts

Indexed 2026-12-21 from the current schema tree, authorization helper, selected identity/report schemas, and [system architecture](../architecture/system-architecture.md). This is an impact map, not a complete field dictionary or an access-control audit. Inspect the relevant handler/helper for the exact current policy before changing behavior.

## Actor and tenant model

| Actor | Identity / main surface | Boundary to preserve |
| --- | --- | --- |
| Public visitor | No authenticated identity; public routes | Only deliberately published fields and public verification content |
| `SUPER_ADMIN` | User/session; `/admin/*` | Platform-only endpoints still require a server role gate |
| `SCHOOL_ADMIN` | School-admin User/session; `/school/*` | The school ID is the school-admin account ID; status and object ownership matter |
| `TEACHER` | Teacher identity plus memberships/assignments; `/teacher/*` | Membership/selected school and specific assignment/record permissions |
| `STUDENT` | Student identity/current and historical enrollments; `/student/*` | Own records, enrollment/status rules, and published visibility |
| `PARENT` | Parent plus `ParentStudentLink`; `/parent/*` | Exact linked child, link status, and granular permissions; changing child context changes scope |
| `ORGANIZER` | Organiser session/account; `/organizer/*` | Organiser approval/status and ownership of its events, trainings and opportunities; none reaches a school before Super Admin approval (`lib/talent/organizerReviews.js`) |

Do not treat Parent, Teacher, Student, and User as interchangeable rows. Navigation in `apps/pravyo/proxy.js` is separate from server authorization in `apps/pravyo/lib/auth/`, parent helpers, assessment gates, and endpoint-specific policy. Identity creation for institutional students/teachers uses `requireInstitutionRegistrationSession`, which requires an approved/subscribed `SCHOOL_ADMIN` in the inspected helper.

## Record families and owning schema locations

| Feature IDs | Record family | Schema owner / important links | Preserve |
| --- | --- | --- | --- |
| F-01/F-02/F-03 | User, SchoolConfig, reset tokens, audit | `packages/db/models/`; app settings helpers and compatibility exports | School identity, approval/status, credential/recovery scope; private settings stay server-side |
| F-04/F-07/F-08 | Student, academic year, promotion runs, transfers | `packages/db/models/Student.js`, `AcademicYear.js` in that folder; app `PromotionRun.js` and `StudentTransfer.js` | Current `school`/grade fields mirror current enrollment; `enrollments[]` retains history; IEMIS remains distinct from DB join IDs |
| F-05 | Teacher, TeacherMembership, TeacherTeachingAssignment, TeacherRecordShare | `packages/db/models/` | School-owned membership/assignment versus teacher identity; temporary exam access is a distinct contract |
| F-06/F-14 | Parent, ParentStudentLink, ParentActivation, guardian invitations | Shared parent schemas; app `GuardianInvitation.js` | Parent/child link is the access relationship; copied IEMIS is not authorization; granular permissions and link lifecycle |
| F-09/F-10/F-11/F-12 | Event, participation/invitations, rounds/submissions, programs, achievements | `apps/pravyo/models/`; shared `RetiredCertificateCode.js` | Event ownership/scope, participant state/capacity, issued/revoked verification identity |
| F-13/F-15/F-16 | Notice, NoticeReceipt, translations, UserNotification, PushSubscription, seen state | App notice/receipt/seen schemas; shared notification/push/translation schemas | Audience, durable notification state, per-user/device scope, receipt/seen semantics |
| F-14 | Conversation, Message | `apps/pravyo/models/` | Participant/school/child context and private message content |
| F-17/F-18 | MagazineIssue, SchoolMagazineArticle, writing metadata | `apps/pravyo/models/`; feature provenance helpers | Author identity, editorial/publication state, originating school/academic era |
| F-19/F-20 | PortfolioEntry and people/profile/showcase records | Shared `PortfolioEntry.js`, Student/Teacher; app showcase/gallery schemas | Entry/profile visibility, ownership, issuer verification, and historical provenance |
| F-22 | SchoolInquiry, SchoolAdmission | `apps/pravyo/models/` | School-scoped intake/admission data and limits |
| F-23 | Talent items/profiles/requests/opportunities and organiser applications | `packages/db/models/` | Organiser/school/student scope, approval, consent/visibility rules used by the feature |
| F-24 | Training, TrainingRegistration | `apps/pravyo/models/` | Registrant ownership, management privileges, and lifecycle |
| F-25/F-27 | CasAssessment, CasNotAttempted, CasStudentRecord, CasExam, themes/subjects/outcomes, CasReport | `packages/db/models/cas/` | Assessment scope/revisions and `CasReport.snapshot`; publish state controls readers: a family sees marks and progress only of exams whose card is out. `CasNotAttempted` is the only source of NG for a missed CAS exam. `ResultCorrection` (both exams) keeps who corrected a published card, when, why, and what changed: school admins only, written once, kept after an unpublish |
| F-26/F-27 | InternalExam, marks/records/scheme/activity sets, InternalExamReport, ResultCorrection | `packages/db/models/cas/` | Internal-exam rules and frozen `InternalExamReport.snapshot`, changed only by a correction or the issue date |
| F-28 | PlatformActivity, SignInEvent, SiteVisit (numbers only, kept 800 days), AuditLog/ActivityLog | Shared tracking/audit schemas; app activity adapter/schema where applicable | Privileged read access, safe event details, and separation of activity versus sign-in queries |
| F-29 | Feedback, FAQ | `apps/pravyo/models/` | Submission/read/moderation privileges; public content versus private feedback |
| S-02 | MediaAsset | `apps/pravyo/models/MediaAsset.js` and storage adapters | Visibility, ownership, reference integrity, and explicit cleanup semantics |
| F-20/S-06 | SchoolWebsiteApiKey | `apps/pravyo/models/SchoolWebsiteApiKey.js` | School-scoped API credentials and public website output contracts |

Filenames shown without a full prefix are relative to the schema folder named in their cell. App models may re-export shared schemas: inspect the implementation before editing; do not create a second schema. The complete current path list is generated in [repository inventory](repository-inventory.md).

## Cross-feature contracts

1. **Student movement:** registration/identity -> enrollment/year -> transfer/promotion -> historical writing/journey/portfolio/report readers. A current-school update must not silently rewrite past ownership.
2. **Assessment publication:** assignments and marks -> calculation/report -> saved snapshot/publication state -> student/guardian readers and print. A profile/settings edit must not silently regenerate an issued snapshot.
3. **School communication:** audience/link permissions -> persisted notice/message/notification -> realtime/push/email -> read/seen/work state. Delivery timing and recipient resolution are part of behavior.
4. **Public projection:** internal record -> explicit visibility/public serializer -> public pages/website API/verification. A model field addition is not permission to expose it.
5. **Persistence initialization:** app handler -> app DB wrapper -> shared cached connection and app initialization. Model registration side effects used by `.populate()` must survive import changes.

For a data/access change, name the affected contract and IDs in the change brief, exercise allowed and denied cases, identify historical/published readers, and record any required migration separately. Routine verification uses disposable local data. Read [IEMIS](../architecture/iemis-identity.md), [academic years](../product/academic-year-and-portfolio.md), and [parent behavior](../product/parent-app.md) for domain intent; older path examples in those notes may need the current feature/inventory map.

T-024: independent bachelor year is stored in the existing Student grade string as a full bachelor-year label. School enrollment and authorization are unchanged; event eligibility for bachelor levels requires separate acceptance verification.


Daily attendance (F-30, T-026): school and class derive from the signed-in active teacher membership and class-teacher responsibility. One school/class/day record stores the roster snapshot and the last teacher to update it. The register is separate from published exam snapshots; new registers start only on the current Nepal day.

- T-027: the Super Admin schools list includes only the IEMIS number from each school configuration, alongside the existing school account projection.

- T-028: only Super Admin can view or change support cases. The overview uses school-admin sign-in events, school-associated visit summaries from the past 30 days, and feedback submitted by school admins to the platform. Private school inbox feedback and family content are excluded. Failed sign-ins currently have no school association. Case edits require matching school and revision.

- T-030: comments on a piece of writing, and its earlier texts, are for its student, the school and the class teacher only (`select: false`, read with WITH_REVIEW).
- T-031: a school's research topic is for its own students only. A student-started topic is seen only by who can read its first piece. Organisations and Praavyo see only research that is for everyone (`lib/khoj/topicDesk.js`, `addedFor`).
- T-032: a recommendation is read by its student and teacher only, until the student shows it (`status: SHOWN`). Visitors get a career page only while the profile is public; phone numbers in the student's own words are hidden.
- T-033: `/api/student/my-school` answers only a student who is at a school now, with that school's own notices, results, topics and the student's own writing.
- T-035: `Student.publicProfile.visibility` is PRIVATE, PRAAVYO (signed-in people) or PUBLIC (a parent's yes in `internet`; grown-ups alone). New `WritingReaction`, `WritingComment`, `AbsenceNote`; `Feedback` gained `MISTAKE`, `about` and `answer`. Only the writer sees numbers. Own words pass only inside one school, from Grade 6. An absence note is read by the student, parents who may give consent, and the class teacher.
- T-036: `Student.cv` holds what a student changed on their CV, and may hold their phone and email. It is `select: false`: only `/api/student/cv` reads it, for the student alone, and it moves with the account when a school connects it.
- T-037: `Student.cv.design` and `Student.cv.colour` keep the chosen look; only known names are saved.
- T-038: `AbsenceNote.answeredBy` is TEACHER or SCHOOL. A school answers only its own notes, a teacher only those of their classes; the first answer counts.
- T-039: no change to data or access.
- T-040: a forgotten day starts with the class as it is now; accepted absence notes of that day are already Leave.
- T-041: emails of registered students are sent only to SUPER_ADMIN (`/api/admin/free-training`), never to the public training route.
- T-042: from Grade 6, only students of the same school and the same grade today can write to each other; whoever leaves the class loses the chat. A school reads only a reported message and the 3 before it. Messages are deleted after one year. The live channel `student-chat:<school>` carries no words or names.
- T-043: independent students write only when both follow (`StudentTie`) and both are on one level (Grades 6-8, 9-12, bachelor). Their chats carry `PRAAVYO_HOUSE` in place of a school; only SUPER_ADMIN sees reports. Connecting a school ends these chats.
- T-044: the list holds only open profiles of independent students on the same level; who said No is left out.
- T-045: a shared message keeps only the id of the writing. Title and writer are looked up for each reader, so taken-down writing shows nothing. One's own unpublished writing cannot be shared.
- T-046: search says how two students stand only when both are without a school and on one level; a No is never shown.
- T-047: no change for T-047: groups stay for students of a school.
- T-048: the number of likes goes to every reader; the number of readers still goes to the writer alone.
- T-049: `platformStudentId` is a sign-in name, so it is never shown to others. `profileId` only finds a profile that is open.
- T-050: `publicProfile.openByDefault` marks a profile Praavyo opened (PRAAVYO) and the student has not decided about; any choice clears it. The schema default stays PRIVATE for old records.
- T-051: `StudentTie` has `follows`, `answered` and `blocked` by student; only INDEPENDENT students. All changes go through `changeFollow` (lib/chat/follows.js). Blocked students do not find or open each other.
- T-060: `FreeTrainingList.attendance` holds who came on each day of the class. Only Super Admin reads and saves it.
- T-059: the school reads its own registers at `/school/attendance` and never edits them. Parents with `canViewPortfolio` get the absent alert; its `metadata.absentDay` shows who must hear of a correction.
