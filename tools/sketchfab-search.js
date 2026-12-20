// Searches Sketchfab for downloadable models (no token needed for search).
// Keeps only CC0 and CC BY licences (plan section 5) and records triangle counts.
// Usage: node tools/sketchfab-search.js <outfile.json> "<query 1>" "<query 2>" ...
import { writeFileSync } from 'node:fs';

const [outFile, ...queries] = process.argv.slice(2);
const OK_LICENCES = new Set(['cc0', 'by']); // CC0 and CC Attribution only
const results = {};

for (const q of queries) {
  const url = new URL('https://api.sketchfab.com/v3/search');
  url.search = new URLSearchParams({ type: 'models', downloadable: 'true', q, count: '24' });
  const res = await fetch(url, { headers: { 'User-Agent': 'seawall-fps-hobby' } });
  if (!res.ok) { console.error(`${q}: HTTP ${res.status}`); continue; }
  const data = await res.json();
  const keep = [];
  for (const m of data.results || []) {
    // The search API gives only a label, e.g. "CC Attribution", "CC0 Public Domain",
    // "CC Attribution-NonCommercial". Keep exactly CC Attribution and CC0.
    const label = m.license?.label || '';
    const lic = label === 'CC Attribution' ? 'by' : /^CC0\b/.test(label) ? 'cc0' : label;
    if (!OK_LICENCES.has(lic)) continue;
    const thumbs = (m.thumbnails?.images || []).sort((a, b) => a.width - b.width);
    const thumb = thumbs.find((t) => t.width >= 400) || thumbs[thumbs.length - 1];
    keep.push({
      uid: m.uid,
      name: m.name,
      author: m.user?.displayName || m.user?.username,
      authorUrl: m.user?.profileUrl,
      licence: lic === 'cc0' ? 'CC0' : 'CC BY 4.0',
      faces: m.faceCount,
      vertices: m.vertexCount,
      likes: m.likeCount,
      animated: m.isAnimated ?? (m.animationCount > 0),
      page: m.viewerUrl,
      thumb: thumb?.url,
    });
  }
  results[q] = keep;
  console.log(`\n== ${q}: ${keep.length} usable of ${(data.results || []).length}`);
  for (const k of keep) {
    console.log(`  ${k.faces?.toString().padStart(7)} tris  ${k.licence.padEnd(9)} ${k.likes?.toString().padStart(5)} likes  ${k.name}  (${k.author})  ${k.uid}`);
  }
}
writeFileSync(outFile, JSON.stringify(results, null, 2));
