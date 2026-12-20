// Downloads Poly Haven assets (CC0, no login) at 2k max (plan section 5).
// HDRIs -> public/hdri/<id>_2k.hdr ; textures -> public/textures/<id>/{diff,nor_gl,rough,ao}_2k.jpg
// Writes public/<kind>/<id>/source.json (or public/hdri/<id>.json) for CREDITS.md.
// Usage: node tools/polyhaven-download.js hdri:<id> tex:<id> ...
import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

const UA = { 'User-Agent': 'seawall-fps-hobby' };
const RES = '2k';
const getJson = async (u) => { const r = await fetch(u, { headers: UA }); if (!r.ok) throw new Error(`HTTP ${r.status} ${u}`); return r.json(); };
const save = async (u, p) => { const r = await fetch(u, { headers: UA }); if (!r.ok) throw new Error(`HTTP ${r.status} ${u}`); const b = Buffer.from(await r.arrayBuffer()); writeFileSync(p, b); return b.length; };

for (const arg of process.argv.slice(2)) {
  const [kind, id] = arg.split(':');
  try {
    const info = await getJson(`https://api.polyhaven.com/info/${id}`);
    const files = await getJson(`https://api.polyhaven.com/files/${id}`);
    const authors = Object.keys(info.authors || {}).join(', ');
    const source = { name: info.name, id, authors, licence: 'CC0', page: `https://polyhaven.com/a/${id}` };
    let total = 0;
    if (kind === 'hdri') {
      mkdirSync('public/hdri', { recursive: true });
      total += await save(files.hdri[RES].hdr.url, join('public/hdri', `${id}_${RES}.hdr`));
      writeFileSync(join('public/hdri', `${id}.json`), JSON.stringify(source, null, 2));
    } else {
      const dir = join('public/textures', id);
      mkdirSync(dir, { recursive: true });
      // Map names differ a little between assets; take the first that exists.
      const want = { diff: ['Diffuse', 'diff'], nor_gl: ['nor_gl'], rough: ['Rough', 'rough'], ao: ['AO', 'ao'] };
      const got = [];
      for (const [out, keys] of Object.entries(want)) {
        const key = keys.find((k) => files[k]?.[RES]?.jpg?.url);
        if (!key) continue;
        total += await save(files[key][RES].jpg.url, join(dir, `${out}_${RES}.jpg`));
        got.push(out);
      }
      source.maps = got;
      writeFileSync(join(dir, 'source.json'), JSON.stringify(source, null, 2));
    }
    console.log(`OK   ${kind} ${id} by ${authors} (CC0), ${(total / 1e6).toFixed(1)} MB`);
  } catch (e) {
    console.log(`FAIL ${arg}: ${e.message}`);
    process.exitCode = 1;
  }
}
