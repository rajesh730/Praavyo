/** Build against a fresh loopback database with external integrations disabled. */
import { spawn } from 'node:child_process';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { startLocalMongo } from '../shared/local-mongo.mjs';
import { createIsolatedEnvironment } from './isolated-environment.mjs';

const application = fileURLToPath(new URL('../../apps/pravyo/', import.meta.url));
const appRequire = createRequire(new URL('../../apps/pravyo/package.json', import.meta.url));
const database = await startLocalMongo(process.env.CAS_TEST_MONGOD || 'mongod');
let build;
const stopBuild = () => build?.kill();
process.once('SIGINT', stopBuild);
process.once('SIGTERM', stopBuild);
try {
  const environment = await createIsolatedEnvironment({ applicationDirectory: application, mongoUri: database.uri });
  console.log('Building with an isolated local MongoDB replica set; external integrations are disabled.');
  const exitCode = await new Promise((resolveExit, reject) => {
    build = spawn(process.execPath, [appRequire.resolve('next/dist/bin/next'), 'build'], {
      cwd: application,
      env: environment,
      stdio: 'inherit',
      windowsHide: true,
    });
    build.once('error', reject);
    build.once('exit', (code) => resolveExit(code ?? 1));
  });
  process.exitCode = exitCode;
} finally {
  process.removeListener('SIGINT', stopBuild);
  process.removeListener('SIGTERM', stopBuild);
  await database.stop();
}
