// Downloads Sketchfab models with the token from .env (never printed).
// Prefers the .glb link; falls back to the glTF zip, unzipped with PowerShell.
// Saves to public/models/<name>/ and writes a source.json next to it for CREDITS.md.
// Usage: node tools/sketchfab-download.js <name>=<uid> [<name>=<uid> ...]
import { mkdirSync, writeFileSync, rmSync, existsSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { join, resolve } from 'node:path';
import { readEnv } from './env.js';

const token = readEnv().SKETCHFAB_TOKEN;
if (!token) { console.error('No SKETCHFAB_TOKEN in .env'); process.exit(2); }
const H = { Authorization: `Token ${token}`, 'User-Agent': 'seawall-fps-hobby' };

async function getJson(url, headers) {
  const r = await fetch(url, { headers });
  if (!r.ok) throw new Error(`HTTP ${r.status} for ${url.split('?')[0]}`);
  return r.json();
}
async function saveFile(url, path) {
  const r = await fetch(url); // short-lived signed link: no auth header
  if (!r.ok) throw new Error(`download HTTP ${r.status}`);
  const buf = Buffer.from(await r.arrayBuffer());
  writeFileSync(path, buf);
  return buf.length;
}

for (const arg of process.argv.slice(2)) {
  const [name, uid] = arg.split('=');
  try {
    const info = await getJson(`https://api.sketchfab.com/v3/models/${uid}`, { 'User-Agent': 'seawall-fps-hobby' });
    const links = await getJson(`https://api.sketchfab.com/v3/models/${uid}/download`, H);
    const dir = join('public', 'models', name);
    rmSync(dir, { recursive: true, force: true });
    mkdirSync(dir, { recursive: true });
    let file, bytes;
    if (links.glb?.url) {
      file = 'model.glb';
      bytes = await saveFile(links.glb.url, join(dir, file));
    } else if (links.gltf?.url) {
      mkdirSync('downloads', { recursive: true });
      const zip = resolve('downloads', `${name}.zip`);
      bytes = await saveFile(links.gltf.url, zip);
      execFileSync('powershell.exe', ['-NoProfile', '-Command',
        `Expand-Archive -LiteralPath '${zip}' -DestinationPath '${resolve(dir)}' -Force`], { stdio: 'inherit' });
      file = existsSync(join(dir, 'scene.gltf')) ? 'scene.gltf' : '(see folder)';
    } else {
      throw new Error('no glb or gltf link offered');
    }
    const src = {
      name: info.name, author: info.user?.displayName || info.user?.username,
      authorUrl: info.user?.profileUrl, page: info.viewerUrl,
      licence: info.license?.label, licenceUrl: info.license?.url,
      faces: info.faceCount, file, downloadedBytes: bytes, uid,
    };
    writeFileSync(join(dir, 'source.json'), JSON.stringify(src, null, 2));
    console.log(`OK   ${name}: ${src.name} by ${src.author} (${src.licence}) -> ${dir}/${file}, ${(bytes / 1e6).toFixed(1)} MB`);
  } catch (e) {
    console.log(`FAIL ${name} (${uid}): ${e.message}`);
    process.exitCode = 1;
  }
}
