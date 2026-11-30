// Docs-missing check: every JS module in src/ should be mentioned in docs/ARCHITECTURE.md or README.md,
// and the README must exist once src/ has code. Passes while src/ is empty.
import { existsSync, readFileSync } from 'node:fs';
import { dirname, join, relative } from 'node:path';
import { fileURLToPath } from 'node:url';
import { walk } from './walk.mjs';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const mods = walk(join(root, 'src')).filter((f) => f.endsWith('.js')).map((f) => relative(root, f).split('\\').join('/'));
if (mods.length === 0) { console.log('check-docs: no modules yet, nothing to check'); process.exit(0); }
const docs = ['README.md', 'docs/ARCHITECTURE.md', 'docs/KIRO_USAGE.md']
  .filter((d) => existsSync(join(root, d))).map((d) => readFileSync(join(root, d), 'utf8')).join('\n');
if (!docs) { console.error('check-docs: src/ has code but README.md is missing'); process.exit(1); }
const missing = mods.filter((m) => !docs.includes(m) && !docs.includes(m.replace(/^src\//, '')));
if (missing.length) {
  console.error('check-docs: modules not mentioned in README.md or docs/:\n' + missing.map((m) => `  - ${m}`).join('\n'));
  process.exit(1);
}
console.log(`check-docs: ok (${mods.length} modules documented)`);
