// Searches OpenGameArt sound effects, then reads each result page for licence,
// author and audio files. Keeps only CC0 and CC BY (plan 5.1).
// Usage: node tools/oga-search.js <out.json> "<query>" ["<query>" ...]
import { writeFileSync } from 'node:fs';

const UA = { 'User-Agent': 'seawall-fps-hobby' };
const get = async (u) => { const r = await fetch(u, { headers: UA }); return r.ok ? r.text() : ''; };
const out = {};

for (const q of process.argv.slice(3)) {
  const html = await get(`https://opengameart.org/art-search-advanced?keys=${encodeURIComponent(q)}&field_art_type_tid%5B%5D=13&sort_by=count&sort_order=DESC&items_per_page=24`); // the site ignores the query when items_per_page isn't 24/48/72
  const slugs = [...html.matchAll(/art-preview-title"><a href="\/content\/([^"]+)">([^<]*)/g)].slice(0, 8);
  out[q] = [];
  console.log(`\n== ${q}`);
  for (const [, slug, title] of slugs) {
    const page = await get(`https://opengameart.org/content/${slug}`);
    const lics = [...new Set([...page.matchAll(/creativecommons\.org\/(licenses\/by\/[0-9.]+|publicdomain\/zero\/1\.0)/g)].map((m) => m[1]))];
    const author = page.match(/field-name-author-submitter[\s\S]*?href="\/users\/[^"]*">([^<]*)/)?.[1] || '?';
    const files = [...new Set([...page.matchAll(/https:\/\/opengameart\.org\/sites\/default\/files\/(?!styles|audio_preview)[^"' ]+\.(?:zip|ogg|wav|mp3|flac)/gi)].map((m) => m[0]))];
    const ok = lics.length > 0;
    const lic = lics.map((l) => (l.startsWith('publicdomain') ? 'CC0' : 'CC BY ' + l.split('/')[2])).join(' / ');
    out[q].push({ slug, title, author, licence: lic, ok, files });
    console.log(`${ok ? 'OK ' : '-- '} ${title}  (${author})  [${lic || 'no CC0/CC BY'}]  ${files.length} file(s)  /content/${slug}`);
  }
}
writeFileSync(process.argv[2], JSON.stringify(out, null, 2));
