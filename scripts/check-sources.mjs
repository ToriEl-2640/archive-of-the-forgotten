// Source-integrity check for sample data (src/data/sample-data.js and any data/*.json). Every sample record must be labeled as sample data,
// carry at least one source with a title, and any URL must be https. 
import { existsSync, readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { walk } from './walk.mjs';
import { getSampleData } from '../src/data/sample-data.js';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const files = walk(join(root, 'data')).filter((f) => f.endsWith('.json'));
const problems = [];
let count = 0;
const sources = [{ rel: 'src/data/sample-data.js', records: getSampleData().records }];
for (const f of files) {
  const rel = f.slice(root.length + 1);
  let data;
  try { data = JSON.parse(readFileSync(f, 'utf8')); } catch (e) { problems.push(`${rel}: invalid JSON`); continue; }
  const records = Array.isArray(data) ? data : data.records;
  if (Array.isArray(records)) sources.push({ rel, records });
}
if (sources[0].records.length === 0) problems.push('src/data/sample-data.js: no sample records found');
for (const { rel, records } of sources) {
  for (const r of records) {
    count += 1;
    const id = r.id ?? r.title ?? '(unnamed)';
    if (r.isSample !== true) problems.push(`${rel}: ${id} is not labeled isSample: true`);
    if (!Array.isArray(r.sources) || r.sources.length === 0) problems.push(`${rel}: ${id} has no sources`);
    for (const s of r.sources ?? []) {
      if (!s.title) problems.push(`${rel}: ${id} has a source without a title`);
      if (s.url && !/^https:\/\//.test(s.url)) problems.push(`${rel}: ${id} source URL must be https`);
    }
  }
}
if (problems.length) { console.error(problems.map((p) => `check-sources: ${p}`).join('\n')); process.exit(1); }
console.log(`check-sources: ok (${count} records in ${sources.length} files)`);
