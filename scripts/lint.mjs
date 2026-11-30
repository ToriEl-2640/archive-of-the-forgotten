// Dependency-free lint: no em dashes in project text, no innerHTML/outerHTML/document.write in src/.
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { walk } from './walk.mjs';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const problems = [];
const textExt = /\.(js|mjs|css|html|md|json)$/;
const dirs = ['src', 'styles', 'scripts', 'tests', 'docs', 'data', '.kiro'];
const files = [...dirs.flatMap((d) => walk(join(root, d))), join(root, 'index.html'), join(root, 'README.md')];
for (const f of files) {
  if (!textExt.test(f)) continue;
  let text;
  try { text = readFileSync(f, 'utf8'); } catch { continue; }
  const rel = f.slice(root.length + 1);
  if (text.includes('\u2014') && !rel.startsWith('.kiro/settings')) problems.push(`${rel}: contains an em dash`);
  if (rel.startsWith('src/') && /\.(innerHTML|outerHTML)\s*=|document\.write\(|insertAdjacentHTML\(/.test(text)) {
    problems.push(`${rel}: unsafe HTML sink (use textContent or the h() helper)`);
  }
}
if (problems.length) { console.error(problems.map((p) => `lint: ${p}`).join('\n')); process.exit(1); }
console.log(`lint: ok (${files.length} files checked)`);
