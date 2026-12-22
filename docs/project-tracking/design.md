# Design working guide

Indexed 2026-12-21. This file records where design decisions belong and how to review a focused UI change.

## Existing sources

| Concern | Owning source |
| --- | --- |
| Brand | Visible name **Praavyo**; shared artwork at [canonical logo](../../packages/ui/assets/pravyo-logo.png) |
| Colors, typography, spacing, controls, and layout tokens | [globals.css](../../apps/pravyo/app/globals.css) |
| Assessment and fixed-format output styles | [cas.css](../../apps/pravyo/app/cas.css) and the affected report/certificate component |
| Reusable controls | [UI components](../../apps/pravyo/components/ui) |
| Dashboard shell and navigation | [Layout components](../../apps/pravyo/components/layout), [navigation helpers](../../apps/pravyo/lib/navigation) |
| Supplied visual references | [Design reference index](../design/README.md); capture/evidence rules in [screenshot.md](screenshot.md) |

Since 2026-12-22 the interface is phone-first and uses one design for every role:

- Mukta (Latin and Devanagari) for interface text, logo navy as the brand colour, and marigold only to mark where the user is.
- Phones: navy top bar, four main tabs, and a More page holding every other link. Desktop: navy side menu. `NAV_LAYOUT` in [appNavigation.js](../../apps/pravyo/components/navigation/appNavigation.js) decides tabs and groups.
- Wide tables become tap-to-open rows on phones (`phone-rows`, [RowToggle](../../apps/pravyo/components/shared/RowToggle.js)); number tiles become one sliding strip (`stat-strip`).
- On phones the search box stays visible and other filters fold behind one Filters button ([PhoneFilters](../../apps/pravyo/components/common/PhoneFilters.js), [EventFilterBar](../../apps/pravyo/components/events/EventFilterBar.js); exam screens use [FilterFold](../../packages/cas/components/ui/FilterFold.js)).
- Long forms are short steps (`steps`), and the main save button sits in `action-bar`, fixed above the tabs on phones. Do not use `action-bar` inside a dialog.
- Every event list uses the same card: title and status, one line of facts, steps, then the main action.
- One page title per screen; no smaller text than 12px.
- Report cards, marksheets and certificates keep their earlier fixed format, pinned in `cas.css`. Read the relevant definitions when changing them; keep token values in CSS rather than duplicating them here.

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
