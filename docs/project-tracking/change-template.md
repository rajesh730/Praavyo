# Change brief template

Copy this into a dated entry in [audit-log.md](audit-log.md) for each task. Keep a small task brief short. For a larger task, create a task-specific Markdown file in this folder and link it from the audit log and [phases](phases.md). Complete the intent before editing; complete evidence afterward.

```markdown
## T-NNN - Short outcome - YYYY-MM-DD

Status: planned | in progress | blocked | verified locally | verified on preview | deployed
Requested by / requirement:
Starting revision and relevant pre-existing edits:
Owner role:
Affected feature/shared/integration IDs (F-*, S-*, I-*):

### Outcome and scope

- User journey / role:
- Acceptance criteria (observable):
- Expected files or feature folders:
- Behavior/features excluded from this task:
- Shared contracts/consumers to inspect:
- Protected authorization/data/history rules:
- Dependencies, uncertainty, and any justified scope expansion:

### Validation plan

- Structure/links:
- Relevant lint and behavioral tests:
- Application build (required for app import/rendering changes):
- Browser routes, roles, states, and viewports (for visual changes):
- Shared consumer/regression checks:
- Inventory freshness (refresh if maintained paths changed):
- Data environment and external side effects:

### Completion evidence

- Actual changed files and why:
- Acceptance result:
- Commands/checks actually run, date, result, and evidence location:
- Checks not run and limitations:
- Diff reviewed against starting state, including untracked files:
- Requirements/map/design/decision/memory updates:
- Project-status/evidence/backlog updates and any old claims invalidated:
- Remaining issue or next action:
- Deployment/release record, only if performed:
```

Use `not applicable` with a reason for irrelevant fields. Do not mark a whole feature verified from one passing unit test. A deferred unrelated issue belongs in the queue with evidence and a next action; it is not permission to expand the current implementation.
