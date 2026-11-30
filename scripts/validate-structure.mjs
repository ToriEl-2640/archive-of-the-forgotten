// Validates repository structure: Kiro spec/steering/hooks/agents, and files referenced by npm scripts.
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const errors = [];
const fail = (m) => errors.push(m);
const read = (p) => readFileSync(join(root, p), 'utf8');
const json = (p) => { try { return JSON.parse(read(p)); } catch (e) { fail(`${p}: invalid JSON (${e.message})`); return null; } };

const required = [
  'package.json', '.gitignore',
  'scripts/build.mjs', 'scripts/serve.mjs', 'scripts/validate-structure.mjs',
  'scripts/lint.mjs', 'scripts/check-docs.mjs', 'scripts/check-sources.mjs',
  '.kiro/specs/archive-of-the-forgotten/requirements.md',
  '.kiro/specs/archive-of-the-forgotten/design.md',
  '.kiro/specs/archive-of-the-forgotten/tasks.md',
];
const steering = ['product', 'functionality', 'design-system', 'tech', 'coding-standards',
  'component-architecture', 'data-structures', 'testing', 'accessibility'];
for (const s of steering) required.push(`.kiro/steering/${s}.md`);
for (const f of required) if (!existsSync(join(root, f))) fail(`missing file: ${f}`);

for (const s of steering) {
  const p = `.kiro/steering/${s}.md`;
  if (existsSync(join(root, p)) && !/^---\n[\s\S]*?\n---\n/.test(read(p))) fail(`${p}: missing front matter`);
}

const pkg = existsSync(join(root, 'package.json')) ? json('package.json') : null;
const scripts = pkg?.scripts ?? {};
for (const n of ['test', 'build', 'validate', 'serve']) if (!scripts[n]) fail(`package.json: missing script "${n}"`);

const hookDir = join(root, '.kiro/hooks');
const hooks = existsSync(hookDir) ? readdirSync(hookDir).filter((f) => f.endsWith('.kiro.hook')) : [];
if (hooks.length < 4) fail(`expected at least 4 hooks, found ${hooks.length}`);
for (const f of hooks) {
  const h = json(`.kiro/hooks/${f}`);
  if (!h) continue;
  for (const k of ['name', 'description', 'when', 'then']) if (!h[k]) fail(`${f}: missing "${k}"`);
  const cmd = h.then?.command ?? '';
  const m = /^npm run ([\w:-]+)$|^npm (test)$/.exec(cmd);
  if (h.then?.type === 'runCommand') {
    const name = m && (m[1] || m[2]);
    if (!name || !scripts[name]) fail(`${f}: command "${cmd}" is not backed by an npm script`);
  }
}

const agentDir = join(root, '.kiro/agents');
const agents = existsSync(agentDir) ? readdirSync(agentDir).filter((f) => f.endsWith('.json')) : [];
for (const n of ['ui-design-reviewer', 'code-reviewer', 'qa-tester', 'research-integrity']) {
  if (!agents.includes(`${n}.json`)) { fail(`missing agent: ${n}.json`); continue; }
  const a = json(`.kiro/agents/${n}.json`);
  if (a && (!a.name || !a.description || !a.prompt || !Array.isArray(a.tools))) fail(`${n}.json: needs name, description, prompt, tools[]`);
}

if (errors.length) { console.error(errors.map((e) => `validate: ${e}`).join('\n')); process.exit(1); }
console.log(`validate: ok (${required.length} required files, ${hooks.length} hooks, ${agents.length} agents)`);
