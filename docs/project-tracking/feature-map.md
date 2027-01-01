# Feature ownership, source, tests, and impact

Indexed 2026-12-21 during `T-002` against current paths, selected policy/schema/adapter code, and the [project map](../architecture/project-map.md). Stable IDs match [project status](project-status.md). Test names are starting points, not claims of complete coverage or current passes.

Paths starting with `app/`, `components/`, `lib/`, `models/`, or `proxy.js` are relative to `apps/pravyo/`. Test names without a full prefix are under `apps/pravyo/tests/api/` or `tests/lib/`, as appropriate. `packages/`, `scripts/`, `data/`, and `docs/` paths are repository-relative. Search the generated [inventory](repository-inventory.md) for an exact leaf path instead of loading the whole codebase.

## Role surfaces

| Actor | Main entry | Ownership/access context |
| --- | --- | --- |
| Public | Homepage, `/events`, `/schools`, `/students/[id]`, `/teachers/[id]`, `/writings/[id]`, `/magazines`, `/trainings`, `/search`, `/verify` | Explicit public projection; F-09/F-12/F-17-F-24/F-29 |
| Platform admin | `/admin/*` | Platform privileges; F-02/F-23/F-24/F-28/F-29 |
| School admin | `/school/*` | School-admin account ID resolves school; school workflows as permitted |
| Teacher | `/teacher/*` and permitted school-facing routes | Membership/assignment and feature policy; navigation does not confer school-admin rights |
| Student | `/student/*` | Own identity/enrollment, writing/activities, learning/publication visibility |
| Parent/guardian | `/parent/*` | Linked child context and granular permissions; messages, notices, transfer, journey, learning |
| Organiser | `/organizer/*` | Approval/status, owned events/trainings/opportunities (each approved by the Super Admin first), and relevant discovery |

## Identity, school records, and academic history

| ID / area | Entry and helper ownership | Data/shared impact | Existing test starting points |
| --- | --- | --- | --- |
| F-01 Auth/registration/recovery | `app/(auth)/`, `app/api/auth/`, `app/api/register/`, `app/api/password-reset/`, `app/api/student/recovery-email/`, `lib/auth/`, `packages/auth/`, `proxy.js` | Every role session, institutional registration/status, reset tokens | `authz.test.js`, `institutionRegistration.test.js`, `passwordRecovery.test.js`, `password-reset.route.test.js`, `student-recovery-email.route.test.js` |
| F-02 School onboarding/approval/users | Registration, `app/admin/dashboard/`, `app/api/admin/users/`, school/auth helpers | User/SchoolConfig, status, email and provisioning | Institutional registration/auth tests cover related policy; no complete onboarding acceptance claim |
| F-03 Config/grades/sections/subjects/settings | `app/school/settings/`, school configuration APIs, `lib/academics/`, `lib/settings/`, `components/settings/` | SchoolConfig, AcademicYear, audit, teacher/student grade consumers | `schoolConfigModel.test.js`, `grade-structure.route.test.js`, `school-sections.route.test.js`, `school-subject-choices.route.test.js`, `school-settings.route.test.js` |
| F-04 Students/IEMIS/bulk | `app/school/students/`, `app/api/students/`, `lib/students/`, `lib/identity/` | Shared Student/SchoolConfig, parent IEMIS copies, history/report/profile readers | `iemisRegistry.test.js`, `studentDuplicateCheck.test.js`, `students-id-authz.route.test.js` |
| F-05 Teachers/membership/assignment/sharing | `app/teacher/`, `app/api/teachers/`, `app/api/teacher/record-shares/`, `lib/teachers/` | Teacher, memberships, teaching assignments and record shares; exam permissions | `teachers-membership.route.test.js`, `teachers-list-filters.route.test.js`, `teacher-assignments-removed-grade.route.test.js`, `teacherCard.test.js` |
| F-06 Guardians/links/cards/rosters/import/access | School guardian APIs, `app/api/parent/link/`, `lib/parents/`, `packages/auth/parentAccess.js` | Parent/link/activation/invitation, child permissions and communications | `guardianLinking.test.js`, `parentAccess.test.js`, `parent-link.route.test.js`, `guardian-import.route.test.js`, `school-assisted-access.route.test.js` |
| F-07 Academic years/promotion/correction/undo | `app/api/school/academic-year/`, `lib/academics/` | Enrollment history, promotion runs, grade changes, assessments and prior-school readers | `academicYear.test.js`, `promotionCorrection.test.js`, `academic-year-promote.route.test.js`, `undo-promotion.route.test.js` |
| F-08 Transfers/transfer-out | `app/parent/transfer/`, student/school transfer APIs, `lib/students/studentTransfers.js`, `studentTransferOut.js` in that folder | StudentTransfer, enrollment history, former-school records, family state | `student-transfer.route.test.js`, `students-transfer-id.route.test.js`, `studentTransferOut.test.js`, `studentEnrollment.test.js` |
| F-30 Daily class attendance | `app/teacher/attendance/`, `app/api/teacher/attendance/`, `lib/attendance/`, `components/teacher/DailyAttendance.js` | App-owned DailyAttendance, class-teacher membership and grade access; independent of exam summaries | `dailyAttendance.test.js` |

## School life, communication, and content

| ID / area | Entry and helper ownership | Data/shared impact | Existing test starting points |
| --- | --- | --- | --- |
| F-09 Events/registration/invitations/capacity | `app/events/`, role event screens, `app/api/events/`, participation requests, `lib/events/` | Event ownership/audience, participation/invitations, capacity and notifications | `eventCatalog.test.js`, `eventParticipation.test.js`, `eventCapacityLock.test.js`, `event-registration.route.test.js`, `events-id-authz.route.test.js` |
| F-10 Competition/rounds/submissions/results | Event manage/API subroutes, `lib/events/competitionFlow.js`, `eventResults.js` in that folder, shared event workflow | Rounds/participants/submissions/achievements, next rounds and certificates | `eventWorkflow.test.js`, `eventResults.test.js`; select transition/refusal cases for the change |
| F-11 Performance programs | `app/api/programs/`, `app/api/student/programs/`, `components/programs/`, `lib/events/performancePrograms.js` | PerformanceProgram, participants, certificates and event permissions | No dedicated program test filename identified here; inspect actual callers/coverage when selected |
| F-12 Certificates/verify/revoke | `app/certificates/`, `app/verify/`, certificate APIs, `lib/events/certificates.js`, `certificateRevocation.js` in that folder | Achievements, retired codes, public verification and print | `certificates.test.js`, `certificateRevocation.test.js`, `certificate-status.route.test.js` |
| F-13 Notices/receipts/translation | `app/api/notices/`, school delivery/parent notice APIs, `lib/notices/`, `components/notices/` | Notice/receipts/translation, audiences, email/push/realtime | `notices-targets.route.test.js`, `notice-delivery.route.test.js`, `parent-notices.route.test.js`, `noticeTranslation.test.js` |
| F-14 School/parent messages | `app/api/school/messages/`, `app/api/parent/messages/`, `lib/messaging/` | Conversation/Message, participant/child access and inbox notifications | `school-messages.route.test.js`, `parent-messages.route.test.js`, `messagingChannels.test.js`, `mergeConversations.test.js` |
| F-15 Notifications/realtime/push | Role notification APIs, `app/api/realtime/`, `app/api/me/push-subscription/`, `lib/notifications/`, `lib/client/`, `packages/platform/` | Durable notification/device state, audience, SSE and transports | `notifications.route.test.js`, `parent-push-subscription.route.test.js`, `notificationRealtimeChannels.test.js`, `webPush.test.js`, `notificationContext.test.js` |
| F-16 Work/seen/reading indicators | `app/api/me/work-indicators/`, `lib/notifications/workIndicators.js`, `lib/client/useWorkIndicators.js`, `components/work-indicators/` | UserSurfaceSeenState, role navigation/counts, reading state and realtime | `work-indicators.route.test.js`, `work-indicators-seen.route.test.js`, `workIndicatorLabels.test.js`, `student-reading-surfaces.route.test.js` |
| F-17 Writing/free writing/publishing | Student writing APIs, `app/writings/`, teacher publishing APIs, `lib/writing/` | Author/editor access, markup/media, school-era provenance and journeys | `student-writings-id.route.test.js`, `freeWritingDesk.test.js`, `writingMarkup.test.js`, `writingProvenance.test.js` |
| F-18 Magazines/issues/editorial work | School/teacher/student magazine/issue APIs, public magazine routes, `lib/writing/` | MagazineIssue/SchoolMagazineArticle, submissions/selection, publication and notices | `magazineIssues.test.js`, `school-magazine-issues.route.test.js`, `teacher-magazine-content.route.test.js`, `student-magazine-submission.route.test.js` |
| F-19 Journeys/lifelong portfolios/verification/export | Journey APIs, `app/api/portfolio/`, `app/portfolio/`, `lib/portfolio/`, `lib/parents/parentJourney.js` | PortfolioEntry and source-derived timeline, history, visibility and issuer verification | `parentJourney.test.js`, `lifelongMode.test.js`, `portfolio.test.js`, `portfolio.route.test.js`, `portfolio-verification.route.test.js`, `teacher-journey.route.test.js` |

## Public product, opportunities, assessment, and administration

| ID / area | Entry and helper ownership | Data/shared impact | Existing test starting points |
| --- | --- | --- | --- |
| F-20 Profiles/showcase/gallery/website API | `app/schools/`, `app/students/`, `app/teachers/`, showcase/gallery APIs, `app/api/v1/website/`, `lib/public/`, `lib/portfolio/`, `lib/schools/` | Public projections, showcase/gallery, visibility and SchoolWebsiteApiKey | `showcase-profile.route.test.js`, `schoolGallery.test.js`, `teacher-public-profile.route.test.js`, `website-api.route.test.js`, `websiteApiAuth.test.js` |
| F-21 Homepage/search/feed/hub/winners/voices | `app/page.js`, `app/search/`, `app/winners/`, `app/student-voices/`, `app/api/public/`, `lib/public/` | Published event/writing/profile/opportunity content and public links | Selected public/website service tests; no complete public browser sign-off |
| F-22 Inquiries/admissions | `app/api/public/schools/[id]/inquiries/`, school inquiry/admission APIs, `lib/admissions/` | SchoolInquiry/SchoolAdmission, limits, school routing, notifications and grade config | `schoolInquiries.test.js`, `schoolAdmission.test.js`, `public-school-inquiries.route.test.js`, `school-admission-removed-grade.route.test.js` |
| F-23 Organisers/talent/opportunities/discovery | `app/organizer/`, organiser/admin/discovery APIs, `lib/talent/` | Organiser applications, Talent* records, StudentTalentProfile, owned events and visibility | `talentCatalog.test.js`, `talentDiscovery.test.js`, `organizer-events.route.test.js`, `organizer-password.route.test.js` |
| F-24 Training/registrations | `app/trainings/`, admin/school training APIs, `lib/trainings/`, `components/trainings/` | Training/TrainingRegistration and recipients | `trainings.test.js`, `trainingNotifications.test.js`; inspect endpoint coverage when selected |
| F-25 CAS/curriculum/marks/reports | School/teacher CAS adapters, `lib/exams/casEndpoints.js`, `packages/cas/lib/assessment/`, `curriculum/`, `exams/`, `report/` within that package | CAS schemas/core calculations; Grades 1-5, assignments/revisions/locks/snapshots | `packages/cas/tests/casSheet.integration.test.mjs`; curriculum/library integration and sheet validation tests in that folder; `casPublishing.integration.test.mjs`, `cardCorrection.test.mjs`; app `casMarkBook.test.js`, `publishPage.test.js`, `correctResult.test.js`, `resultPages.test.js`, `resultScreens.test.js`, `subjectCreditHours.test.js` |
| F-26 Internal exams/activities/schemes/marks | School/teacher internal-exam adapters, `lib/exams/internalExamEndpoints.js`, `packages/cas/lib/internal-exam/` | Internal-exam schemas/core; Grades 1-10, assignments/marks/locking/publication | `packages/cas/tests/internalExam.integration.test.mjs`, result tests; app `internalExamLock.test.js`, `internalMarkList.test.js`, `marksReminder.test.js`; `packages/cas/tests/markCells.test.mjs`, `internalPublishing.integration.test.mjs` |
| F-27 Published learning/readers/print | Student/parent learning pages, school/teacher report views, `lib/exams/casPublished.js`, `packages/cas/components/report/` and `result/` | Published snapshots, identity/child/historical access, artwork and print | App `casRouteDoors.test.js`, `student-reading-surfaces.route.test.js`; assessment report/result tests and actual print/browser checks; app `resultCards.test.js`, `roleHomes.test.js`; alerts in `packages/cas/lib/report/resultAlerts.js` |
| F-28 Activity/sign-ins/audit/diagnostics | `app/admin/activity/`, `app/admin/updates/`, `app/api/visit/`, `lib/visits/`, `app/admin/diagnostics/`, activity/sign-in APIs, `lib/admin/`, `lib/settings/` | `packages/db/platformTracking.js`, PlatformActivity/SignInEvent/SiteVisit/audit, shared activity vocabulary | `admin-diagnostics.route.test.js`, `platformUpdate.test.js`; no complete activity/sign-in acceptance test identified here |
| F-29 Feedback/FAQ/contact/policy | `app/api/feedback/`, `app/api/faqs/`, `app/contact/`, `app/privacy/`, `app/terms/`, admin feedback | Feedback/FAQ, public/private submission and content | No dedicated feedback/FAQ/policy test filename identified here; select relevant API/browser checks for an actual change |

## Shared ownership and impact

| ID / area | Source owners | Consumers and existing checks |
| --- | --- | --- |
| S-01 UI/navigation/PWA/print | `components/layout/`, `components/navigation/`, `components/ui/`, `components/pwa/`; global/CAS styles, providers, `lib/navigation/`; `packages/ui/`; public worker/assets | All roles, CAS full-screen shell and print. `dashboardLinks.test.js`, `teacherAreaRoutes.test.js`, `devicePush.test.js`; browser/print proof for visual changes |
| S-02 Media/storage/lifecycle | `lib/media/`, `components/media/`, `app/api/media/`, `models/MediaAsset.js` | Writing/profile/gallery/report references and private/public uploads; `mediaCleanup.test.js`, `media-r2.route.test.js`, `compressImage.test.js` |
| S-03 Locale/QR/validation/client utilities | `lib/location/`, `lib/shared/`, `lib/client/`, browser-safe core rules | Nepal dates, language/long text, maps, QR and persisted state; `googleMapEmbed.test.js`, `nepaliDate.test.js`, `cardQr.test.js` and relevant helper tests |
| S-04 Packages/infrastructure/access | `packages/core/`, `packages/db/`, `packages/auth/`, `packages/platform/`, `packages/ui/`; `lib/infrastructure/`, `lib/auth/`; CAS is F-25/F-26 | All imports, registration/init, native/client/server boundaries. `authz.test.js`, `routeHandler.test.js`, `scripts/tests/module-graph.test.cjs`, isolated build |
| S-05 Tooling/CI/data/maintenance | Root manifests, `.github/`, `scripts/`, `data/`, app `load-tests/` | Install/checks/isolation, curriculum/seed/import/migration scope; tooling tests, curriculum consistency, deliberately targeted load checks |
| S-06 Docs/business/recovery/cost/releases | `docs/` and root instructions; private/generated storage excluded from tracked inventory | Current source/operational guides, history, partnerships, costs, backups and releases. Link/freshness checks are structural; business/live/recovery facts need separate evidence |

## Scope expansion rules

Before changing shared CSS/layout, inspect the target and a representative other role/affected CAS/print consumer. Before identity/enrollment changes, inspect current/historical readers, guardians, portfolios, and published reports. Before notification changes, inspect audiences, persistence/delivery order, unread/seen state, and transports. Before package exports/DB initialization changes, inspect direct importers, native tools, registration, and the isolated build.

These are inspection prompts, not permission to modify every listed feature. Record actual affected IDs and consumers in the [change brief](change-template.md). Add new responsibilities here and in project status; regenerate the inventory for path changes. Domain guides are linked from [architecture](architecture.md) and [data/access](data-and-access.md).

- T-028 school support: `components/admin/SchoolAccounts.js`, `components/admin/SchoolSupport.js`, `app/api/admin/school-support/`, `lib/admin/schoolSupport.js`, `models/SchoolSupportCase.js`; tests `school-support.route.test.js`, `schoolSupport.test.js`, `schoolSupportView.test.js`.

- T-029 safe preview: `scripts/verification/preview-isolated.mjs`, `scripts/verification/preview-people.mjs`.

- T-030 school review: `lib/writing/readers.js`, `lib/writing/schoolReview.js`, `lib/writing/changes.js`, `components/writing/WritingReview.js`, `components/school/SchoolMagazineReviewManager.js`; test `writingReview.test.js`.
- T-031 Khoj research: `lib/khoj/topicRules.js`, `lib/khoj/topics.js` (students), `lib/khoj/topicDesk.js` (givers), `models/KhojTopic.js`, `components/khoj/Topic*.js`, `components/khoj/Research*.js`; test `khojTopics.test.js`.
