# Screenshots and visual evidence

Indexed 2026-12-21. Existing [design references](../design/README.md) are supplied reference images, not evidence of the current rendered app. No new browser capture was needed or taken for tracking tasks T-001/T-002; neither changes product visuals.

## Existing reference register

Capture dates, exact viewport dimensions, application revision, and data state were not established by this task. Desktop/mobile labels below come from filenames only.

| Reference | Intended page / viewport label | Evidence class |
| --- | --- | --- |
| [home-desktop.png](../design/references/home-desktop.png) | Homepage / desktop | Supplied reference |
| [home-mobile.png](../design/references/home-mobile.png) | Homepage / mobile | Supplied reference |
| [home-read-more.png](../design/references/home-read-more.png) | Home detail | Supplied reference |
| [events-desktop.png](../design/references/events-desktop.png) | Event list / desktop | Supplied reference |
| [event-detail-desktop.png](../design/references/event-detail-desktop.png) | Event detail / desktop | Supplied reference |
| [event-mobile.png](../design/references/event-mobile.png) | Event view / mobile | Supplied reference |
| [school-directory.png](../design/references/school-directory.png) | School directory | Supplied reference |
| [school-public-profile.png](../design/references/school-public-profile.png) | Public school profile | Supplied reference |
| [partnership-form.png](../design/references/partnership-form.png) | Partnership form | Supplied reference |
| [student-voices-mobile.png](../design/references/student-voices-mobile.png) | Student voices / mobile | Supplied reference |

## Capture a UI change

1. Choose the affected route, role, state, and viewport in the task brief. Use test identities and synthetic/non-sensitive records.
2. Capture before and after with the same route, data, viewport, and relevant state when comparison is possible. Explain if a before capture is unavailable.
3. Save generated images/traces under ignored `.artifacts/<task-id>/screenshots/`, using names such as `school-students-mobile-empty-after.png`.
4. Review the rendered result and affected interactions. A saved image alone is not a pass; check relevant [design acceptance](design.md) and shared consumers.
5. Record a short evidence entry in the task's audit record. Local paths may be unavailable on another checkout; any retained shareable evidence must be sanitized and explicitly identified as such.

## Evidence entry template

```text
Task / capture date / checker:
Revision or working-tree scope / local or preview URL:
Route / role / test-data description (no personal records):
State and interaction checked:
Viewport in CSS pixels / browser / device scale if relevant:
Before path / after path:
Observed result / acceptance criterion:
Shared consumer checked:
Known limitation or follow-up:
```

For responsive changes, select a phone and desktop size appropriate to the screen; `390 x 844` and `1440 x 900` CSS pixels are useful starting examples, not universal acceptance thresholds. Include print, keyboard/focus, long content, errors, or permission states when the change affects them. Do not include passwords, tokens, access cards, real student details, or private service screens in tracked images.

## Role/scenario evidence register

All scenarios below are **unverified by the tracking baseline**. They are a checklist for affected future tasks, not screenshots claimed to exist. Add task/revision/environment/date/path and observed result when captured; reference the evidence in [verification](verification.md).

| Surface | Representative scenario / affected IDs |
| --- | --- |
| Public | Homepage/discovery/detail, profile visibility, verification; F-09/F-12/F-17-F-24/F-29 |
| Platform admin | Approval or activity/sign-in/diagnostic views; F-02/F-23/F-24/F-28 |
| School | Student/teacher/guardian management, communication, settings, academics; selected F-03-F-27 |
| Teacher | Assignment/mark entry, workspace, editorial tasks; F-05/F-17/F-18/F-25/F-26 |
| Student | Writing/submission, activities, own journey and published learning; F-09/F-17-F-19/F-27 |
| Guardian | Child selection, linked permissions, notices/messages, learning/transfer; F-06/F-08/F-13/F-14/F-27 |
| Organiser | Owned-event management, opportunities/discovery; F-09/F-23 |
| Shared/print/PWA | Other role using changed control, CAS full-screen shell, report/certificate print, offline/install; S-01/F-12/F-25-F-27 |

T-025: approved clean-list concept supplied in conversation; no rendered desktop or phone capture obtained for the implementation. Visual acceptance remains pending.
