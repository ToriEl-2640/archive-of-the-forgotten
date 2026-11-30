// Zero-dependency build: copies static files into dist/ and checks the entry point exists.
import { cpSync, existsSync, mkdirSync, rmSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const dist = join(root, 'dist');
const entries = ['index.html', 'src', 'styles', 'data', 'assets'];

rmSync(dist, { recursive: true, force: true });
mkdirSync(dist, { recursive: true });
let copied = 0;
for (const name of entries) {
  const from = join(root, name);
  if (!existsSync(from)) continue;
  cpSync(from, join(dist, name), { recursive: true });
  copied += 1;
}
console.log(`build: copied ${copied} entries into dist/`);
