# Design working guide

Updated 2026-12-25. This file records where design decisions belong and how to review a focused UI change.

## Existing sources

| Concern | Owning source |
| --- | --- |
| Brand | Visible name **Praavyo**; shared artwork at [canonical logo](../../packages/ui/assets/pravyo-logo.png); app icon and opening use the light logo on navy ([shapes](../../apps/pravyo/components/brand/launchMark.js)) |
| Colors, typography, spacing, controls, and layout tokens | [globals.css](../../apps/pravyo/app/globals.css) |
| Assessment and fixed-format output styles | [cas.css](../../apps/pravyo/app/cas.css) and the affected report/certificate component |
| Reusable controls | [UI components](../../apps/pravyo/components/ui) |
| Dashboard shell and navigation | [Layout components](../../apps/pravyo/components/layout), [navigation helpers](../../apps/pravyo/lib/navigation) |
| Supplied visual references | [Design reference index](../design/README.md); capture/evidence rules in [screenshot.md](screenshot.md) |

Since 2026-12-22 the interface is phone-first and uses one design for every role:

- Mukta (Latin and Devanagari) for interface text, logo navy as the brand colour, and marigold only to mark where the user is.
- Phones: navy top bar, four main tabs, and a More page holding every other link. Desktop: navy side menu. `NAV_LAYOUT` in [appNavigation.js](../../apps/pravyo/components/navigation/appNavigation.js) decides tabs and groups.
- Wide tables become tap-to-open rows on phones (`phone-rows`, [RowToggle](../../apps/pravyo/components/shared/RowToggle.js)); number tiles become one sliding strip (`stat-strip`).
- On phones the search box stays visible and other filters fold behind one Filters button ([ListSearch](../../apps/pravyo/components/shared/ListSearch.js), [EventFilterBar](../../apps/pravyo/components/events/EventFilterBar.js); exam screens use [FilterFold](../../packages/cas/components/ui/FilterFold.js)).
- Long forms are short steps (`steps`), and the main save button sits in `action-bar`, fixed above the tabs on phones. Do not use `action-bar` inside a dialog.
- Every event list uses the same card: title and status, one line of facts, steps, then the main action.
- One page title per screen; no smaller text than 12px.
- Report cards, marksheets and certificates keep their earlier fixed format, pinned in `cas.css`. Read the relevant definitions when changing them; keep token values in CSS rather than duplicating them here.

## Phone rules

Adopted 2026-12-25 (T-006), for every role. [phoneLayout.test.js](../../apps/pravyo/tests/lib/phoneLayout.test.js) guards what can be read from the code.

- **Nothing twice.** Shortcuts on Home never repeat the bottom bar, a heading never repeats its tab, and zeros and empty parts are left out.
- **One row of tabs per screen.** Tabs wrap instead of scrolling sideways, and an empty kind has no tab. Screens of one menu item get `tabs` in [appNavigation.js](../../apps/pravyo/components/navigation/appNavigation.js); every Settings screen uses [SettingsTabs](../../apps/pravyo/components/navigation/SettingsTabs.js).
- **One main button.** The other choices open from the three dots ([OptionsMenu](../../packages/ui/optionsMenu.js)), on a phone as a sheet from the bottom.
- **The whole row is the link.** Lists use [DatedRow](../../apps/pravyo/components/shared/DatedRow.js), [EventCard](../../apps/pravyo/components/events/EventCard.js), [WritingCard](../../apps/pravyo/components/writing/WritingCard.js) or the exam rows. Long lists open in parts ("Show 10 more"), and only a long list has a search.
- **Boxes** are the shared [Modal](../../apps/pravyo/components/shared/Modal.js) or [ConfirmDialog](../../apps/pravyo/components/ui/ConfirmDialog.js), never the browser's own. An edit form opens over its row, and the result of an action is a short message. Ask first before anything that alerts many people.
- **Words.** No raw codes, no sentence in a badge, no dead button: say what comes next in a short line. A dot between two facts never starts a line, the steps of a form carry no numbers, and dates follow the chosen calendar.
- **Marks and attendance** take one line per student, and every table has a phone layout.
- **Public pages** use the [PublicPage](../../apps/pravyo/components/public/PublicPage.js) family, sign-in pages [AuthShell](../../apps/pravyo/components/auth/AuthShell.js). They never show a roll number and link to a student only through `publicStudentHref` ([publicStudent.js](../../apps/pravyo/lib/public/publicStudent.js)).
- **Two traps of the styling tool:** `block` or `flex` together with `line-clamp-N` does not cut the text, and `m-0` on a child removes the gap its parent gives with `space-y-*`.

## Change boundaries

- Start with the feature's existing page and components. Use existing tokens and controls for consistency.
- A one-screen change should stay in that screen unless a shared defect is demonstrated. Before changing a shared control, stylesheet, shell, or provider, identify its other consumers in the task brief.
- Preserve the CAS full-screen shell and report/certificate print formats when changing shared layout or table styles.
- Keep role navigation and actions aligned with actual permissions. Avoid presenting actions a user cannot complete.
- Use plain, concise interface text. Preserve Nepali and English content handling where present.

## Browser acceptance for visual changes

Choose the applicable cases in the task brief; record actual results and [screenshots](screenshot.md).

- The main task and next action are clear; the page has a coherent heading hierarchy and action labels.
- Forms show validation near the field, saving/progress, success, and a useful recovery action after failure. Repeated submissions do not create unintended duplicates.
- Loading, empty, populated, error, and permission states are understandable where applicable.
- The affected phone and desktop widths work; long names/Nepali text, tables, dialogs, and navigation do not obscure essential actions.
- Keyboard navigation, visible focus, labels, dialog focus behavior, and status communication work for affected controls. Color is not the sole indicator of state.
- Printed/exported output retains readable content and intended page breaks when the affected feature prints or exports.
- For a shared edit, inspect a representative consumer outside the requested screen and any affected assessment/print surface.

A passing Node test does not establish visual correctness. Supplied design images are references; use a current rendered capture as evidence of the actual screen. A documentation-only task needs no new browser capture.

## Whole-project visual impact

Use feature IDs from [project status](project-status.md) and record evidence per affected surface: public discovery/profile/content, platform administration, school operation, teacher assignment/workspace, student creation/learning, guardian child context, organiser ownership, and assessment/print. Their paths and shared consumers are in [feature map](feature-map.md). These are separate role journeys even when they reuse the same shell/control.

Register a lasting visual convention here and in the owning stylesheet/component documentation. Put current before/after evidence in the task's screenshot record, not in the supplied-reference list. Changing global tokens/layout requires checks outside the requested screen; it does not authorize redesigning those other features.

T-025: Khoj word entries use a compact divided list with word and meaning before contributor details; the student toolbar pairs filters with the save action. On narrow screens contributor details wrap beneath content. Visual acceptance remains pending.
