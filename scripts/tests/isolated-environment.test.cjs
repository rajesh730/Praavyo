const { test } = require('node:test');
const assert = require('node:assert/strict');
const { mkdtempSync, writeFileSync, rmSync } = require('node:fs');
const { tmpdir } = require('node:os');
const { dirname, join, resolve } = require('node:path');
const load = import('../verification/isolated-environment.mjs');
const uri = 'mongodb://127.0.0.1:29123/cas_test?replicaSet=casTest';

function fixture(t) {
  const directory = mkdtempSync(join(tmpdir(), 'pravyo-isolated-env-'));
  t.after(() => {
    if (dirname(resolve(directory)) !== resolve(tmpdir())) throw new Error('Unexpected fixture cleanup path');
    rmSync(directory, { recursive: true, force: true });
  });
  return directory;
}

test('verification drops inherited application credentials and Node preloads', async (t) => {
  const directory = fixture(t);
  const { createIsolatedEnvironment } = await load;
  const environment = await createIsolatedEnvironment({
    applicationDirectory: directory, mongoUri: uri,
    inherited: { PATH: 'system-path', SystemRoot: 'system-root', MONGODB_URI: 'remote-placeholder', CUSTOM_PROVIDER_SECRET: 'dummy-value', NODE_OPTIONS: '--require placeholder' },
  });
  assert.equal(environment.PATH, 'system-path');
  assert.equal(environment.SystemRoot, 'system-root');
  assert.equal(environment.CUSTOM_PROVIDER_SECRET, undefined);
  assert.equal(environment.NODE_OPTIONS, undefined);
  assert.equal(environment.MONGODB_URI, uri);
});

test('every Next.js environment file is masked before framework loading', async (t) => {
  const directory = fixture(t);
  writeFileSync(join(directory, '.env'), 'BASE_PROVIDER_KEY=dummy\n');
  writeFileSync(join(directory, '.env.local'), 'LOCAL_PROVIDER_KEY=dummy\n');
  writeFileSync(join(directory, '.env.production'), 'PRODUCTION_PROVIDER_KEY=dummy\n');
  writeFileSync(join(directory, '.env.production.local'), 'export OVERRIDE_PROVIDER_KEY=dummy\nPATH=local-placeholder\n');
  const environment = await (await load).createIsolatedEnvironment({ applicationDirectory: directory, mongoUri: uri, inherited: { PATH: 'system-path' } });
  for (const key of ['BASE_PROVIDER_KEY', 'LOCAL_PROVIDER_KEY', 'PRODUCTION_PROVIDER_KEY', 'OVERRIDE_PROVIDER_KEY']) {
    assert.equal(Object.hasOwn(environment, key), true);
    assert.equal(environment[key], '');
  }
  assert.equal(environment.PATH, 'system-path');
  assert.equal(environment.PRAVYO_ISOLATED_BUILD, '1');
  assert.equal(environment.NODE_ENV, 'production');
});

test('verification refuses remote and credential-bearing database targets', async (t) => {
  const directory = fixture(t);
  const { createIsolatedEnvironment } = await load;
  for (const mongoUri of ['mongodb://database.example.invalid/app', 'mongodb+srv://database.example.invalid/app', 'mongodb://user:dummy@127.0.0.1:29123/app']) {
    await assert.rejects(createIsolatedEnvironment({ applicationDirectory: directory, mongoUri, inherited: {} }), /temporary loopback/);
  }
});
