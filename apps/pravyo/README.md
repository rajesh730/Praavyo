# Praavyo web application

This is the only Next.js application, named `@pravyo/web`. CAS and internal exams are rendered here through internal packages; they are not separate applications.

Use [the repository README](../../README.md) for installation and root commands, [the documentation index](../../docs/README.md) for supporting material, and [the project map](../../docs/architecture/project-map.md) for source ownership.

- `app/`: existing page and API routes; URL paths are determined here.
- `components/`: UI grouped by feature, with shared layout, primitives, and compositional components.
- `lib/`: domain helpers grouped by feature, plus client hooks and infrastructure adapters.
- `models/`: application schemas and deliberate exports of shared database schemas.
- `tests/`: application Jest tests.
- `public/`: public runtime assets.
- `.env.local`: the canonical local settings file, ignored by Git.

The app's npm scripts remain available to workspace tooling, but normal development and verification commands are run from the repository root. The checked-in deployment region is `bom1`; hosting settings are managed separately.
