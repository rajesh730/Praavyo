const { test } = require('node:test');
const assert = require('node:assert/strict');
const { parse } = require('@babel/parser');
const policy = import('../maintenance/lib/module-graph.mjs');
const node = (id, imports = [], options = {}) => [id, { imports, moduleType: 'module', client: false, ...options }];
const edge = (specifier, target = null) => ({ specifier, target });
async function analyze(entries) { return (await policy).analyzeModuleGraph(new Map(entries)); }
const has = (result, code) => result.problems.some((problem) => problem.code === code);

test('workspace consumers use exported package names instead of private relative paths', async () => {
  const target = 'packages/core/eventDates.js';
  const valid = await analyze([node('scripts/curriculum/load.mjs', [edge('@pravyo/core/eventDates', target)]), node(target)]);
  assert.deepEqual(valid.problems, []);
  const invalid = await analyze([node('scripts/curriculum/load.mjs', [edge('../../packages/core/eventDates.js', target)]), node(target)]);
  assert.equal(has(invalid, 'PACKAGE_INTERFACE'), true);
});

test('packages cannot depend on application internals', async () => {
  const result = await analyze([node('packages/cas/lib/service.js', [edge('../../../apps/pravyo/lib/events/service.js', 'apps/pravyo/lib/events/service.js')])]);
  assert.equal(has(result, 'PACKAGE_TO_APP'), true);
});

test('domain helpers cannot import the components or route handlers that call them', async () => {
  const result = await analyze([node('apps/pravyo/lib/client/useInbox.js', [edge('@/components/Toast', 'apps/pravyo/components/Toast.js')])]);
  assert.equal(has(result, 'DOMAIN_TO_DELIVERY'), true);
});

test('schema definitions consume pure core rules, not application services', async () => {
  const allowed = await analyze([node('apps/pravyo/models/Event.js', [edge('@pravyo/core/eventWorkflow', 'packages/core/eventWorkflow.js')])]);
  assert.deepEqual(allowed.problems, []);
  const invalid = await analyze([node('apps/pravyo/models/Event.js', [edge('../lib/events/service.js', 'apps/pravyo/lib/events/service.js')])]);
  assert.equal(has(invalid, 'MODEL_TO_APPLICATION'), true);
});

test('browser boundaries catch server dependencies through intermediate helpers', async () => {
  const result = await analyze([
    node('apps/pravyo/components/Editor.js', [edge('@/lib/shared/data', 'apps/pravyo/lib/shared/data.js')], { client: true }),
    node('apps/pravyo/lib/shared/data.js', [edge('@pravyo/db', 'packages/db/connect.js')]),
    node('packages/db/connect.js', [edge('mongoose')]),
  ]);
  assert.equal(has(result, 'CLIENT_TO_SERVER'), true);
});

test('browser-safe helpers and the NextAuth React client remain allowed', async () => {
  const result = await analyze([
    node('apps/pravyo/components/Account.js', [edge('next-auth/react'), edge('next/navigation'), edge('@pravyo/core/gradeLevels', 'packages/core/gradeLevels.js')], { client: true }),
    node('packages/core/gradeLevels.js'),
  ]);
  assert.deepEqual(result.problems, []);
});

test('operational code cannot borrow an implementation from a feature test folder', async () => {
  const result = await analyze([node('scripts/verification/build.mjs', [edge('../../packages/cas/tests/helpers/database.mjs', 'packages/cas/tests/helpers/database.mjs')])]);
  assert.equal(has(result, 'RUNTIME_TO_TEST'), true);
});

test('runtime packages cannot import root maintenance tools', async () => {
  const result = await analyze([node('packages/db/connect.js', [edge('../../scripts/shared/environment.cjs', 'scripts/shared/environment.cjs')])]);
  assert.equal(has(result, 'PACKAGE_TO_TOOLING'), true);
});

test('actual module cycles are rejected independently of the package manifest graph', async () => {
  const result = await analyze([
    node('packages/core/a.js', [edge('./b.js', 'packages/core/b.js')]),
    node('packages/core/b.js', [edge('./a.js', 'packages/core/a.js')]),
  ]);
  assert.equal(result.stats.moduleCycles, 1);
  assert.equal(has(result, 'MODULE_CYCLE'), true);
});

test('native tools cannot indirectly reach a Next.js-only app alias', async () => {
  const result = await analyze([
    node('scripts/database/backfill.mjs', [edge('../../apps/pravyo/models/Event.js', 'apps/pravyo/models/Event.js')]),
    node('apps/pravyo/models/Event.js', [edge('@/lib/shared/constants', 'apps/pravyo/lib/shared/constants.js')]),
    node('apps/pravyo/lib/shared/constants.js'),
  ]);
  assert.equal(has(result, 'NATIVE_MODULE_RESOLUTION'), true);
});

test('native ESM requires explicit relative extensions while CommonJS resolution remains valid', async () => {
  const esm = await analyze([node('scripts/curriculum/compile.mjs', [edge('../shared/helper', 'scripts/shared/helper.js')]), node('scripts/shared/helper.js')]);
  assert.equal(has(esm, 'NATIVE_MODULE_RESOLUTION'), true);
  const cjs = await analyze([node('scripts/diagnostics/inspect.cjs', [edge('../shared/helper', 'scripts/shared/helper.cjs')], { moduleType: 'script' }), node('scripts/shared/helper.cjs', [], { moduleType: 'script' })]);
  assert.deepEqual(cjs.problems, []);
});

test('module extraction sees imports, exports and mocks without treating comments as dependencies', async () => {
  const tree = parse(`
    // import missing from 'not-a-dependency';
    import value from 'actual';
    export { value } from 'public-export';
    import('lazy-module');
    jest.requireMock('mocked-module');
    const description = "from 'ordinary-text'";
  `, { sourceType: 'module' });
  assert.deepEqual((await policy).moduleReferences(tree).sort(), ['actual', 'lazy-module', 'mocked-module', 'public-export']);
});
