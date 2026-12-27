/** Validate workspace boundaries, module paths, documentation links, and local file hygiene. */
import { existsSync, readFileSync, readdirSync, statSync } from 'node:fs';
import { createRequire, isBuiltin } from 'node:module';
import { dirname, extname, join, relative, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { parse } from '@babel/parser';
import { analyzeModuleGraph, moduleReferences } from './lib/module-graph.mjs';

const root = fileURLToPath(new URL('../../', import.meta.url));
const application = join(root, 'apps/pravyo');
const excluded = new Set(['node_modules', '.git', '.next', '.next-isolated', '.swc', '.tools', '.jetro', '.artifacts', '.cursor', '.agents', '.playwright-cli', 'video tools', 'lesson-3d']);
const problems = new Set();
const display = (file) => relative(root, file).replaceAll('\\', '/');

function files(directory) {
  if (!existsSync(directory)) return [];
  return readdirSync(directory, { withFileTypes: true }).flatMap((entry) => {
    if (entry.isSymbolicLink() || excluded.has(entry.name)) return [];
    const path = join(directory, entry.name);
    if (['docs/private', 'docs/archive'].some((prefix) => display(path) === prefix || display(path).startsWith(prefix + '/'))) return [];
    return entry.isDirectory() ? files(path) : [path];
  });
}

function report(file, message) {
  problems.add(`${display(file)}: ${message}`);
}

const rootManifest = JSON.parse(readFileSync(join(root, 'package.json'), 'utf8'));
const workspaces = new Map();
for (const parent of ['apps', 'packages']) {
  for (const entry of readdirSync(join(root, parent), { withFileTypes: true })) {
    const path = join(root, parent, entry.name, 'package.json');
    if (entry.isDirectory() && existsSync(path)) {
      const manifest = JSON.parse(readFileSync(path, 'utf8'));
      workspaces.set(manifest.name, { directory: dirname(path), manifest });
    }
  }
}

const workspaceEdges = new Map();
for (const [name, { manifest }] of workspaces) {
  const dependencies = { ...manifest.dependencies, ...manifest.devDependencies, ...manifest.peerDependencies };
  workspaceEdges.set(name, Object.keys(dependencies).filter((dependency) => workspaces.has(dependency)));
}
function visit(name, ancestors = []) {
  if (ancestors.includes(name)) {
    report(join(root, 'package.json'), `workspace dependency cycle: ${[...ancestors, name].join(' -> ')}`);
    return;
  }
  for (const dependency of workspaceEdges.get(name) || []) visit(dependency, [...ancestors, name]);
}
for (const name of workspaces.keys()) visit(name);

function ownerOf(file) {
  return [...workspaces.values()].find(({ directory }) => file.startsWith(directory + '/'))
    || [...workspaces.values()].find(({ directory }) => file.startsWith(directory + '\\'))
    || { directory: root, manifest: rootManifest };
}

function resolveLocalModule(path) {
  return [path, ...['.js', '.mjs', '.cjs', '.json', '/index.js'].map((suffix) => path + suffix)]
    .find((candidate) => existsSync(candidate) && statSync(candidate).isFile());
}

const sourceGraph = new Map();

const sourceFiles = ['apps', 'packages', 'scripts'].flatMap((directory) => files(join(root, directory)))
  .filter((file) => ['.js', '.mjs', '.cjs'].includes(extname(file)));
for (const file of sourceFiles) {
  const text = readFileSync(file, 'utf8');
  let tree;
  try {
    tree = parse(text, { sourceType: 'unambiguous', plugins: ['jsx'], sourceFilename: display(file) });
  } catch (error) {
    report(file, `syntax error: ${error.message}`);
    continue;
  }
  const { directory, manifest } = ownerOf(file);
  const declared = { ...manifest.dependencies, ...manifest.devDependencies, ...manifest.peerDependencies };
  const requireFromFile = createRequire(file);
  const imports = [];
  sourceGraph.set(display(file), {
    client: tree.program.directives.some((directive) => directive.value.value === 'use client'),
    moduleType: tree.program.sourceType,
    imports,
  });
  for (const specifier of moduleReferences(tree)) {
    const dependency = { specifier, target: null };
    imports.push(dependency);
    if (isBuiltin(specifier)) {
      if (directory === join(root, 'packages/core')) report(file, `Node-only builtin ${specifier} is forbidden in browser-safe core`);
      continue;
    }
    if (specifier.startsWith('data:')) continue;
    if (specifier.startsWith('@/')) {
      if (directory !== application) report(file, 'application aliases are not available to workspace packages or root tools');
      const target = resolveLocalModule(resolve(application, specifier.slice(2)));
      if (!target) report(file, `missing alias target ${specifier}`);
      else dependency.target = display(target);
      continue;
    }
    if (specifier.startsWith('.')) {
      const target = resolveLocalModule(resolve(dirname(file), specifier));
      if (!target) report(file, `missing relative module ${specifier}`);
      else dependency.target = display(target);
      if (target && display(file).startsWith('packages/') && (target.startsWith(application + '/') || target.startsWith(application + '\\'))) report(file, 'workspace packages must not import app internals through relative paths');
      continue;
    }
    if (specifier.startsWith('/')) continue;
    const name = specifier.startsWith('@') ? specifier.split('/').slice(0, 2).join('/') : specifier.split('/')[0];
    // k6 scripts execute in k6's runtime, not in Node/npm.
    if (name === 'k6' && display(file).startsWith('apps/pravyo/load-tests/')) continue;
    if (name !== manifest.name && !declared[name]) report(file, `undeclared dependency ${name}`);
    try {
      dependency.target = display(requireFromFile.resolve(specifier));
    } catch {
      report(file, `unresolvable module/export ${specifier}`);
    }
    if (directory === join(root, 'packages/core') && ['@pravyo/db', '@pravyo/auth', '@pravyo/platform', 'next', 'mongoose'].includes(name)) {
      report(file, `server dependency ${name} is forbidden in core`);
    }
  }
}

const architecture = analyzeModuleGraph(sourceGraph);
for (const problem of architecture.problems) report(join(root, problem.from), `[${problem.code}] ${problem.message}`);

let links = 0;
const documents = [join(root, 'README.md'), join(root, 'AGENTS.md'), ...files(join(root, 'docs')), ...files(join(root, 'data')), ...files(join(root, 'packages')).filter((file) => file.endsWith('.md')), join(application, 'README.md')]
  .filter((file) => file.endsWith('.md') && existsSync(file) && !display(file).startsWith('docs/discussions/development-history/'));
for (const file of documents) {
  const text = readFileSync(file, 'utf8');
  for (const match of text.matchAll(/\]\(([^\r\n)]+)\)/g)) {
    const target = match[1].replace(/^<|>$/g, '').split('#')[0];
    if (!target || /^(https?:|mailto:|[a-z]:[/\\])/i.test(target)) continue;
    links += 1;
    if (!existsSync(resolve(dirname(file), decodeURIComponent(target)))) report(file, `broken documentation link ${target}`);
  }
}

for (const file of files(root)) {
  const name = display(file);
  if (file.endsWith('package-lock.json') && name !== 'package-lock.json') report(file, 'the root lockfile is authoritative');
  if (file.endsWith('.xlsx') && !/template/i.test(file)) report(file, 'private import spreadsheets belong in ignored docs/private');
  const basename = name.split('/').at(-1);
  if (/^\.env(?:\..+)?$/.test(basename) && basename !== '.env.example' && name !== 'apps/pravyo/.env.local') {
    report(file, 'apps/pravyo/.env.local is the only local environment source; archive obsolete settings under ignored docs/private');
  }
}
const environmentFile = join(application, '.env.local');
if (existsSync(environmentFile)) {
  const keys = new Set();
  for (const match of readFileSync(environmentFile, 'utf8').matchAll(/^\s*(?:export\s+)?([A-Za-z_][A-Za-z0-9_]*)\s*=/gm)) {
    if (keys.has(match[1])) report(environmentFile, `duplicate variable ${match[1]}`);
    keys.add(match[1]);
  }
}
for (const [name, command] of Object.entries(rootManifest.scripts)) {
  const match = command.match(/^node (scripts\/[^\s]+)/);
  if (match && !match[1].includes('*') && !existsSync(join(root, match[1]))) report(join(root, 'package.json'), `${name} refers to missing ${match[1]}`);
}

if (problems.size) {
  console.error([...problems].sort().join('\n'));
  process.exitCode = 1;
} else {
  console.log(`Structure verified: ${workspaces.size} workspaces, ${sourceFiles.length} source files, ${links} documentation links; ${architecture.stats.clientEntries} client entry points; no missing imports, undeclared dependencies, workspace/module cycles, or layer violations.`);
}
