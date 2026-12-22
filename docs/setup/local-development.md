# Local development

Run commands from the repository root, the folder containing `apps/`, `packages/`, and the root `package.json`.

1. Use Node.js 22.18 or newer. The recommended LTS major is recorded in the root `.node-version` file (24); this workspace was verified on Node 24.11.1 and npm 11.6.2. Match the deployment runtime when comparing production behavior.
2. Run `npm ci` from the root. The root lockfile manages the app and every workspace package.
3. Create or restore `apps/pravyo/.env.local` using the [environment guide](environment.md). This machine's existing application settings were preserved by the restructure.
4. Run `npm run dev`. Next.js normally uses port 3000, or reports another available port.

There is one application. CAS and internal exams open within its school and teacher areas; there is no separate CAS development server or deployment.

Use the npm scripts so the locally installed Next.js version is selected. The application itself lives in `apps/pravyo`; the root forwards development and build commands to its `@pravyo/web` workspace.

## Checks

```bash
npm run check:structure
npm run lint
npm test
```

`npm test` runs tooling checks, CAS domain tests, and the application Jest suite. CAS database integration suites require a local `mongod` executable via `CAS_TEST_MONGOD`; their harness creates its own temporary loopback replica sets.

`npm run build` builds with the configured application environment. Some public pages read MongoDB while prerendering. To verify a build without school data or external integrations, install MongoDB locally and use `npm run build:isolated`.

See the [command reference](commands.md) for focused checks and maintenance commands.
