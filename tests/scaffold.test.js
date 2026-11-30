import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const run = (script) => spawnSync(process.execPath, [join(root, 'scripts', script)], { encoding: 'utf8' });

for (const script of ['validate-structure.mjs', 'lint.mjs', 'check-docs.mjs', 'check-sources.mjs']) {
  test(`${script} exits 0`, () => {
    const r = run(script);
    assert.equal(r.status, 0, r.stderr || r.stdout);
  });
}
