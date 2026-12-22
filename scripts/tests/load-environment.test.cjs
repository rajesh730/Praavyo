const { test } = require('node:test');
const assert = require('node:assert/strict');
const { spawnSync } = require('node:child_process');
const { resolve } = require('node:path');
const { tmpdir } = require('node:os');

const repository = resolve(__dirname, '../..');
const loader = resolve(repository, 'scripts/shared/load-environment.cjs');
const application = resolve(repository, 'apps/pravyo');

function inspect(cwd, nodeEnvironment) {
  const script = `
    const result = require(${JSON.stringify(loader)});
    process.stdout.write(JSON.stringify({
      directory: result.applicationDirectory,
      files: result.loadedFiles,
      preservedDatabase: process.env.MONGODB_URI === 'mongodb://127.0.0.1:1/environment_test',
      preservedSecret: process.env.NEXTAUTH_SECRET === 'isolated-environment-test',
    }));
  `;
  const child = spawnSync(process.execPath, ['-e', script], {
    cwd,
    encoding: 'utf8',
    env: {
      ...process.env,
      NODE_ENV: nodeEnvironment,
      MONGODB_URI: 'mongodb://127.0.0.1:1/environment_test',
      NEXTAUTH_SECRET: 'isolated-environment-test',
      __NEXT_PROCESSED_ENV: '',
    },
    windowsHide: true,
  });
  assert.equal(child.status, 0, 'environment loader must complete without connecting to services');
  return JSON.parse(child.stdout);
}

test('operational scripts resolve the same app directory from any working directory', () => {
  for (const cwd of [repository, application, tmpdir()]) {
    assert.equal(inspect(cwd, 'development').directory, application);
  }
});

test('explicit deployment and test credentials take precedence over local settings', () => {
  for (const mode of ['development', 'production', 'test']) {
    const result = inspect(repository, mode);
    assert.equal(result.preservedDatabase, true);
    assert.equal(result.preservedSecret, true);
  }
});

test('test processes do not load the real local environment file', () => {
  const result = inspect(repository, 'test');
  assert.equal(result.files.includes('.env.local'), false);
});
