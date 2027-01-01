/**
 * Runs the last isolated build on a fresh local database with invented people,
 * so screens can be looked at without touching the real one.
 *
 *   npm run build:isolated
 *   node scripts/verification/preview-isolated.mjs        (stop with Ctrl+C)
 *
 * Everyone here is made up. Every password is "preview-only".
 */
import { spawn } from 'node:child_process';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import mongoose from 'mongoose';
import { startLocalMongo } from '../shared/local-mongo.mjs';
import { createIsolatedEnvironment } from './isolated-environment.mjs';
import { seedPreview } from './preview-people.mjs';

const port = process.env.PREVIEW_PORT || '3100';
const application = fileURLToPath(new URL('../../apps/pravyo/', import.meta.url));
const appRequire = createRequire(new URL('../../apps/pravyo/package.json', import.meta.url));
const database = await startLocalMongo(process.env.CAS_TEST_MONGOD || 'mongod');
let app;
const stop = () => app?.kill();
process.once('SIGINT', stop);
process.once('SIGTERM', stop);
try {
  const client = await new mongoose.mongo.MongoClient(database.uri).connect();
  await seedPreview(client.db(), appRequire('bcryptjs'), mongoose.Types.ObjectId);
  await client.close();
  const environment = await createIsolatedEnvironment({ applicationDirectory: application, mongoUri: database.uri });
  app = spawn(process.execPath, [appRequire.resolve('next/dist/bin/next'), 'start', '-H', '127.0.0.1', '-p', port], {
    cwd: application,
    env: { ...environment, NEXTAUTH_URL: `http://localhost:${port}` },
    stdio: 'inherit',
    windowsHide: true,
  });
  await new Promise((done) => app.once('exit', done));
} finally {
  await database.stop();
}
