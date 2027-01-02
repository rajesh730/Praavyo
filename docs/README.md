# Praavyo documentation

Start here for supporting files, project context, and operating instructions. The repository contains **one Next.js application**, with internal npm workspace packages.

| I need to... | Open |
| --- | --- |
| See every project on one page: status, folder, next step | [All projects](project-tracking/projects.md) |
| Resume work, define a focused change, or track requirements, decisions, and readiness | [Project tracking](project-tracking/README.md), [current memory](project-tracking/memory.md), [working rules](project-tracking/rules.md) |
| See whole-project feature/shared-system status, exact file paths, tests, and outstanding gaps | [Project status](project-tracking/project-status.md), [feature map](project-tracking/feature-map.md), [generated inventory](project-tracking/repository-inventory.md), [verification](project-tracking/verification.md), [backlog](project-tracking/risks-and-backlog.md) |
| Find current record ownership, role boundaries, or external service contracts | [Data and access](project-tracking/data-and-access.md), [integrations](project-tracking/integrations.md) |
| Install or run the project | [Local development](setup/local-development.md) |
| Understand the environment file | [Environment settings](setup/environment.md) |
| Find a command | [Commands](setup/commands.md) |
| Browse the folder structure and trace pages, APIs, helpers, models, and packages | [Project map](architecture/project-map.md) |
| Understand dependencies and model ownership | [System architecture](architecture/system-architecture.md) |
| Read what Praavyo must do, for whom and under which rules | [Software requirements (SRS)](product/SRS.md) |
| Understand what the product currently includes | [Product scope](product/scope.md) |
| Work on parent access | [Parent app](product/parent-app.md) |
| Follow the planned profile, menu and screen changes | [Experience plan](product/experience-plan.md) |
| Work on identity and school transfers | [IEMIS](architecture/iemis-identity.md), [academic years and portfolios](product/academic-year-and-portfolio.md) |
| Review backup procedures | [Backups](operations/backups.md) |
| Review maintenance scripts and refactoring precautions | [Maintenance](operations/maintenance.md) |
| Understand this cleanup and its validation | [Repository restructure](operations/repository-restructure.md) |
| Review enforced dependency boundaries and the second audit | [Architecture review](operations/architecture-review-2026-12-21.md) |
| Review founder conversations | [Discussion records](discussions/README.md) |
| Find school-facing material | [Partnership book](business/school-partnership-book.pdf), [presentation](business/school-partnership-deck.pptx) |
| Find visual references | [Design references](design/README.md) |
| Understand generated folders and agent files | [Local tooling](reference/local-tooling.md) |
| Review previous audit findings | [Technical audit](audits/technical-audit.md), [UX audit](audits/ux-audit.md), [experience analysis](audits/experience-analysis.md) |

## How to interpret documents

- `project-tracking/` tracks the whole project through feature/shared/service registers, data/access contracts, source inventory, status, gaps, and task/release evidence. Its path inventory has root refresh/check commands; human-written behavior/status records are updated with affected tasks. It links to owning guides below and does not automatically establish feature completeness or live readiness.
- `setup/`, the current architecture guides, and `product/scope.md` describe the supported organization.
- `discussions/` preserves conversations and development history. Historical commands, counts, plans, and testing claims describe their original date.
- `product/proposed-solutions-69.txt` is a proposal record, not a list of delivered features.
- `audits/`, `product/redesign-notes.md`, and `product/features-and-data-flows.md` retain older investigations. Recheck source before treating a finding as current.
- `archive/` preserves retired integration code and superseded setup documents. It is not operational code.
- `private/` contains local student import files, private reports, and rollback copies. The entire directory is ignored by Git and is not included in a fresh clone.
- Original scanned curriculum PDFs are local reference material in `reference/curriculum/`. Script inputs and seed manifests live in the root `data/` directory.

Use lowercase kebab-case for new document names. Give a document a clear purpose and date historical records. Update an existing guide rather than creating another competing setup guide.
