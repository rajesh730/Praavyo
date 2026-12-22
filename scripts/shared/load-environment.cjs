// One local environment source for every operational script, independent of cwd.
// @next/env preserves existing process variables and skips .env.local in tests.
const { resolve } = require('node:path');
const { loadEnvConfig } = require('@next/env');

const applicationDirectory = resolve(__dirname, '../../apps/pravyo');
const logger = { info() {}, error: (...args) => console.error(...args) };
const environment = loadEnvConfig(
  applicationDirectory,
  process.env.NODE_ENV !== 'production',
  logger,
);

module.exports = {
  applicationDirectory,
  loadedFiles: environment.loadedEnvFiles.map(({ path }) => path),
};
