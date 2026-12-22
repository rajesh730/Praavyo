const { test } = require('node:test');
const assert = require('node:assert/strict');
const { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, symlinkSync, writeFileSync } = require('node:fs');
const { basename, dirname, join, resolve } = require('node:path');
const { tmpdir } = require('node:os');

const implementation = import('../maintenance/project-inventory.mjs');

function fixture(t) {
  const directory = mkdtempSync(join(tmpdir(), 'pravyo-project-inventory-'));
  t.after(() => {
    assert.equal(dirname(directory), resolve(tmpdir()));
    assert.ok(basename(directory).startsWith('pravyo-project-inventory-'));
    rmSync(directory, { recursive: true, force: true });
  });
  return directory;
}

function put(directory, path, content = 'throw new Error("Inventory must never execute fixture code");') {
  const target = join(directory, path);
  mkdirSync(dirname(target), { recursive: true });
  writeFileSync(target, content);
}

test('inventory includes new maintained feature paths while excluding secrets, private data, caches, and archives', async (t) => {
  const { collectInventory, renderInventory } = await implementation;
  const directory = fixture(t);
  const included = ['AGENTS.md', 'apps/pravyo/app/new-area/[id]/page.js', 'apps/pravyo/app/(auth)/login/page.js', 'apps/pravyo/app/api/new-area/route.js', 'apps/pravyo/lib/new-area/policy.js', 'packages/new-package/index.js', 'scripts/database/new-operation.mjs', 'data/curriculum/sources/example.txt', 'docs/new-guide.md', '.github/workflows/verify.yml'];
  const excluded = ['.env.local', 'apps/pravyo/.env.local', 'apps/pravyo/.env.production', 'docs/private/people.csv', 'docs/archive/legacy.js', 'docs/reference/curriculum/book.pdf', 'apps/pravyo/.next/server.js', 'apps/pravyo/.next-isolated/server.js', 'packages/new-package/node_modules/dependency/index.js', '.artifacts/private-report.txt'];
  for (const path of [...included, ...excluded]) put(directory, path);
  const paths = collectInventory(directory);
  for (const path of included) assert.ok(paths.includes(path), `missing maintained path: ${path}`);
  for (const path of excluded) assert.ok(!paths.includes(path), `excluded path leaked: ${path}`);
  assert.ok(renderInventory(paths).includes('apps/pravyo/app/new-area/%5Bid%5D/page.js'));
  assert.ok(renderInventory(paths).includes('apps/pravyo/app/%28auth%29/login/page.js'));
});

test('read-only checks detect missing and stale inventory without creating or replacing output', async (t) => {
  const { inventoryPath, updateInventory } = await implementation;
  const directory = fixture(t);
  const output = join(directory, inventoryPath);
  assert.equal(updateInventory(directory, { check: true }), 'stale');
  assert.equal(existsSync(output), false);
  put(directory, inventoryPath, 'manual sentinel');
  assert.equal(updateInventory(directory, { check: true }), 'stale');
  assert.equal(readFileSync(output, 'utf8'), 'manual sentinel');
});

test('refresh is stable, detects path drift, and never rewrites source files', async (t) => {
  const { inventoryPath, updateInventory } = await implementation;
  const directory = fixture(t);
  const source = 'source sentinel';
  put(directory, 'apps/pravyo/lib/feature.js', source);
  assert.equal(updateInventory(directory), 'updated');
  const initial = readFileSync(join(directory, inventoryPath), 'utf8');
  assert.equal(updateInventory(directory, { check: true }), 'current');
  assert.equal(updateInventory(directory), 'current');
  assert.equal(readFileSync(join(directory, inventoryPath), 'utf8'), initial);
  put(directory, 'apps/pravyo/lib/new-feature.js', source);
  assert.equal(updateInventory(directory, { check: true }), 'stale');
  assert.equal(updateInventory(directory), 'updated');
  assert.equal(updateInventory(directory, { check: true }), 'current');
  assert.equal(readFileSync(join(directory, 'apps/pravyo/lib/feature.js'), 'utf8'), source);
});

test('inventory refuses an output directory redirected through a symbolic link', async (t) => {
  const { updateInventory } = await implementation;
  const directory = fixture(t);
  put(directory, 'external-records/repository-inventory.md', 'outside sentinel');
  mkdirSync(join(directory, 'docs'));
  symlinkSync(join(directory, 'external-records'), join(directory, 'docs/project-tracking'), process.platform === 'win32' ? 'junction' : 'dir');
  assert.throws(() => updateInventory(directory), /symbolic link/);
  assert.throws(() => updateInventory(directory, { check: true }), /symbolic link/);
  assert.equal(readFileSync(join(directory, 'external-records/repository-inventory.md'), 'utf8'), 'outside sentinel');
});
