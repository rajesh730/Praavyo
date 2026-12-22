import { isBuiltin } from 'node:module';

const testFile = (id) => /(^|\/)tests\/|\.test\.[cm]?js$/.test(id);
const packageOwner = (id) => id.match(/^(?:apps|packages)\/[^/]+/)?.[0] || 'root';
const delivery = (id) => /^apps\/pravyo\/(?:app|components)\/|^packages\/cas\/components\//.test(id);
const domain = (id) => /^apps\/pravyo\/lib\/|^packages\/cas\/lib\//.test(id);
const model = (id) => /^apps\/pravyo\/models\/|^packages\/db\/models\//.test(id);
const nativeEntry = (id) => /^scripts\/(?:curriculum|database|diagnostics|imports|verification)\//.test(id);

function serverImport(specifier) {
  return isBuiltin(specifier)
    || /^(?:mongoose|nodemailer|resend|web-push|server-only)(?:\/|$)/.test(specifier)
    || /^(?:@aws-sdk|@anthropic-ai)\//.test(specifier)
    || /^@pravyo\/(?:db|auth|platform)(?:\/|$)/.test(specifier)
    || /^next\/(?:server(?:\.js)?|headers|cache|og)$/.test(specifier)
    || specifier === 'next-auth';
}

/** Extract actual module references rather than matching strings or comments. */
export function moduleReferences(tree) {
  const references = new Set();
  const stack = [tree.program];
  while (stack.length) {
    const node = stack.pop();
    if (['ImportDeclaration', 'ExportNamedDeclaration', 'ExportAllDeclaration'].includes(node.type) && node.source) references.add(node.source.value);
    if (node.type === 'ImportExpression' && node.source?.type === 'StringLiteral') references.add(node.source.value);
    if (node.type === 'CallExpression' && node.arguments[0]?.type === 'StringLiteral') {
      const callee = node.callee;
      const requireCall = callee.type === 'Identifier' && callee.name === 'require';
      const dynamicImport = callee.type === 'Import';
      const jestModule = callee.type === 'MemberExpression' && callee.object?.name === 'jest'
        && ['mock', 'doMock', 'unmock', 'requireActual', 'requireMock', 'unstable_mockModule'].includes(callee.property?.name);
      if (requireCall || dynamicImport || jestModule) references.add(node.arguments[0].value);
    }
    for (const [key, value] of Object.entries(node)) {
      if (['loc', 'start', 'end', 'extra', 'leadingComments', 'trailingComments', 'innerComments'].includes(key)) continue;
      if (Array.isArray(value)) stack.push(...value.filter((child) => child?.type));
      else if (value?.type) stack.push(value);
    }
  }
  return [...references];
}

/** Strongly connected components identify file cycles, not only package cycles. */
export function findModuleCycles(modules) {
  let serial = 0;
  const indexes = new Map(), low = new Map(), stack = [], active = new Set(), cycles = [];
  function visit(id) {
    indexes.set(id, serial);
    low.set(id, serial++);
    stack.push(id);
    active.add(id);
    for (const { target } of modules.get(id).imports) {
      if (!modules.has(target)) continue;
      if (!indexes.has(target)) {
        visit(target);
        low.set(id, Math.min(low.get(id), low.get(target)));
      } else if (active.has(target)) low.set(id, Math.min(low.get(id), indexes.get(target)));
    }
    if (low.get(id) === indexes.get(id)) {
      const component = [];
      let member;
      do {
        member = stack.pop();
        active.delete(member);
        component.push(member);
      } while (member !== id);
      if (component.length > 1 || modules.get(id).imports.some(({ target }) => target === id)) cycles.push(component.sort());
    }
  }
  for (const id of modules.keys()) if (!indexes.has(id)) visit(id);
  return cycles;
}

function firstDependencyPath(modules, entry, predicate) {
  const queue = [[entry]], seen = new Set();
  for (let index = 0; index < queue.length; index += 1) {
    const path = queue[index], id = path.at(-1), node = modules.get(id);
    if (!node || seen.has(id)) continue;
    seen.add(id);
    const cause = predicate(node, id);
    if (cause) return { path, cause };
    for (const { target } of node.imports) if (modules.has(target)) queue.push([...path, target]);
  }
  return null;
}

/** Platform-independent policy over resolved repository-relative module IDs. */
export function analyzeModuleGraph(allModules) {
  const problems = [];
  const runtime = new Map([...allModules].filter(([id]) => !testFile(id) && !id.startsWith('apps/pravyo/load-tests/')));
  const add = (code, from, message) => problems.push({ code, from, message });
  for (const [id, node] of allModules) {
    for (const { specifier, target } of node.imports) {
      if (!target) continue;
      if (target.startsWith('packages/') && specifier.startsWith('.') && packageOwner(target) !== packageOwner(id)) add('PACKAGE_INTERFACE', id, `use the package export instead of ${specifier}`);
      if (testFile(id)) continue;
      if (id.startsWith('packages/') && target.startsWith('apps/')) add('PACKAGE_TO_APP', id, `package imports application code: ${target}`);
      if (id.startsWith('packages/') && target.startsWith('scripts/')) add('PACKAGE_TO_TOOLING', id, `runtime package imports root tooling: ${target}`);
      if (domain(id) && delivery(target)) add('DOMAIN_TO_DELIVERY', id, `domain/helper code imports delivery code: ${target}`);
      if (model(id) && (domain(target) || delivery(target))) add('MODEL_TO_APPLICATION', id, `schema depends on application services or UI: ${target}; shared pure rules belong in core`);
      if (testFile(target) && !id.startsWith('scripts/tests/')) add('RUNTIME_TO_TEST', id, `operational/runtime code imports a test implementation: ${target}`);
    }
  }
  const cycles = findModuleCycles(runtime);
  for (const cycle of cycles) add('MODULE_CYCLE', cycle[0], `module cycle: ${cycle.join(' -> ')}`);
  let clients = 0, nativeEntries = 0;
  for (const [id, node] of runtime) {
    if (node.client) {
      clients += 1;
      const unsafe = firstDependencyPath(runtime, id, (candidate) => candidate.imports.find(({ specifier }) => serverImport(specifier))?.specifier);
      if (unsafe) add('CLIENT_TO_SERVER', id, `client reaches server code: ${unsafe.path.join(' -> ')} -> ${unsafe.cause}`);
    }
    if (nativeEntry(id)) {
      nativeEntries += 1;
      const unsupported = firstDependencyPath(runtime, id, (candidate) => {
        const alias = candidate.imports.find(({ specifier }) => specifier.startsWith('@/'));
        if (alias) return alias.specifier;
        if (candidate.moduleType !== 'script') return candidate.imports.find(({ specifier }) => /^\./.test(specifier) && !/\.[a-z0-9]+$/i.test(specifier))?.specifier;
        return null;
      });
      if (unsupported) add('NATIVE_MODULE_RESOLUTION', id, `native Node entry reaches an app alias or extensionless ESM import: ${unsupported.path.join(' -> ')} -> ${unsupported.cause}`);
    }
  }
  return { problems, stats: { runtimeModules: runtime.size, clientEntries: clients, nativeEntries, moduleCycles: cycles.length } };
}
