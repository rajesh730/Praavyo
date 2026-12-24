import test from 'node:test';
import assert from 'node:assert/strict';
import { readdir, readFile } from 'node:fs/promises';

/**
 * Every operation inside a MongoDB transaction shares its session, so they must
 * run one after another. Two at once on a replica set fails the whole save with
 * "Only servers in a sharded cluster can start a new transaction at the active
 * transaction number" — which is how saving attendance once broke.
 */
const CONCURRENT = /Promise\.(all|allSettled|any|race)\s*\(|\.map\(\s*async\b|\.forEach\(\s*async\b/;

/** Where the bracket that opens just before `start` closes. */
function closing(source, start, open, close) {
  let depth = 1;
  let index = start;
  while (depth > 0 && index < source.length) {
    if (source[index] === open) depth += 1;
    else if (source[index] === close) depth -= 1;
    index += 1;
  }
  return index;
}

/** The bodies that run inside a transaction: its callback, and every function that takes its session. */
function transactionBodies(source) {
  const bodies = [];
  const add = (from, start) => bodies.push({
    line: source.slice(0, from).split('\n').length, body: source.slice(start, closing(source, start, '{', '}')),
  });
  for (const match of source.matchAll(/\.transaction\(\s*async\s*\([^)]*\)\s*=>\s*\{/g)) {
    add(match.index, match.index + match[0].length);
  }
  for (const match of source.matchAll(/async function \w+\(/g)) {
    const start = match.index + match[0].length;
    const end = closing(source, start, '(', ')');
    if (/\bsession\b/.test(source.slice(start, end))) add(match.index, source.indexOf('{', end) + 1);
  }
  return bodies;
}

test('no CAS transaction runs its database operations concurrently', async () => {
  const dir = new URL('../lib/', import.meta.url);
  const files = (await readdir(dir, { recursive: true })).filter((name) => name.endsWith('.js'));
  let checked = 0;
  for (const file of files) {
    const source = await readFile(new URL(file.replaceAll('\\', '/'), dir), 'utf8');
    for (const { line, body } of transactionBodies(source)) {
      checked += 1;
      assert.doesNotMatch(body, CONCURRENT, `${file}:${line} runs operations concurrently inside a transaction`);
    }
  }
  assert.ok(checked >= 20, 'the scan found the services\' transactions');
});
