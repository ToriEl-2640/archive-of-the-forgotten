// Shared helper: recursively list files under a directory (relative paths).
import { existsSync, readdirSync } from 'node:fs';
import { join } from 'node:path';

export function walk(dir, base = dir, out = []) {
  if (!existsSync(dir)) return out;
  for (const e of readdirSync(dir, { withFileTypes: true })) {
    const p = join(dir, e.name);
    if (e.isDirectory()) walk(p, base, out);
    else out.push(p);
  }
  return out;
}
