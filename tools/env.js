// Reads .env without ever printing its values.
import { readFileSync, existsSync } from 'node:fs';

export function readEnv(path = '.env') {
  const out = {};
  if (!existsSync(path)) return out;
  // Strip a Notepad byte-order mark and handle Windows line endings.
  const text = readFileSync(path, 'utf8').replace(/^\uFEFF/, '');
  for (const line of text.split(/\r?\n/)) {
    const m = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*?)\s*$/);
    if (m) out[m[1]] = m[2].replace(/^["']|["']$/g, '');
  }
  return out;
}
