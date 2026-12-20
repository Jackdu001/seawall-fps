// Checks the Sketchfab token in .env works. Never prints the token.
import { readEnv } from './env.js';

const token = readEnv().SKETCHFAB_TOKEN || '';
if (!token) { console.log('TOKEN CHECK: no token in .env'); process.exit(2); }
console.log(`token length: ${token.length} characters, looks like hex: ${/^[0-9a-f]+$/i.test(token)}`);
const res = await fetch('https://api.sketchfab.com/v3/me', {
  headers: { Authorization: `Token ${token}`, 'User-Agent': 'seawall-fps-hobby' },
});
if (res.ok) {
  const me = await res.json();
  console.log(`TOKEN CHECK: OK, signed in as Sketchfab user "${me.username}"`);
} else {
  console.log(`TOKEN CHECK: FAILED, Sketchfab answered HTTP ${res.status}`);
  process.exit(1);
}
