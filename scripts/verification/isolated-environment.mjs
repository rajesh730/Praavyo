import { readdir, readFile } from 'node:fs/promises';
import { join } from 'node:path';

const systemVariables = new Set([
  'PATH', 'PATHEXT', 'SYSTEMROOT', 'WINDIR', 'COMSPEC', 'TEMP', 'TMP', 'TMPDIR',
  'HOME', 'USERPROFILE', 'HOMEDRIVE', 'HOMEPATH', 'APPDATA', 'LOCALAPPDATA',
  'NUMBER_OF_PROCESSORS', 'PROCESSOR_ARCHITECTURE', 'LANG', 'LC_ALL', 'TZ',
]);

/** Build verification receives OS essentials and synthetic app settings only. */
export async function createIsolatedEnvironment({ applicationDirectory, mongoUri, inherited = process.env }) {
  const database = new URL(mongoUri);
  if (database.protocol !== 'mongodb:' || database.hostname !== '127.0.0.1' || database.username || database.password || !database.port) {
    throw new Error('Isolated verification requires a temporary loopback MongoDB server');
  }
  const environment = Object.fromEntries(Object.entries(inherited).filter(([name]) => systemVariables.has(name.toUpperCase())));
  for (const entry of await readdir(applicationDirectory, { withFileTypes: true })) {
    if ((!entry.isFile() && !entry.isSymbolicLink()) || !/^\.env(?:\..+)?$/.test(entry.name)) continue;
    const text = await readFile(join(applicationDirectory, entry.name), 'utf8');
    // Keep every local configuration name present but blank. Next.js must not
    // refill it from another environment file during production loading.
    for (const match of text.matchAll(/^\s*(?:export\s+)?([A-Za-z_][A-Za-z0-9_]*)\s*=/gm)) {
      if (!systemVariables.has(match[1].toUpperCase())) environment[match[1]] = '';
    }
  }
  return {
    ...environment,
    NODE_ENV: 'production',
    MONGODB_URI: mongoUri,
    NEXTAUTH_URL: 'http://localhost:3000',
    NEXTAUTH_SECRET: 'isolated-build-verification-only',
    NEXT_PUBLIC_SITE_URL: 'http://localhost:3000',
    NEXT_TELEMETRY_DISABLED: '1',
    PRAVYO_ISOLATED_BUILD: '1',
    ALLOW_ADMIN_SEED_IN_PRODUCTION: 'false',
    ENABLE_DEMO_SEED: 'false',
  };
}
