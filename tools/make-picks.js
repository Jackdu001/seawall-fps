// Builds picks.html (and picks.json) from Sketchfab search results, for Jack to choose
// the main models and the launch music (plan sections 5 and 5.1).
// Usage: node tools/make-picks.js <search1.json> <search2.json> ...
import { readFileSync, writeFileSync } from 'node:fs';

const found = new Map();
for (const f of process.argv.slice(2)) {
  for (const list of Object.values(JSON.parse(readFileSync(f, 'utf8')))) {
    for (const m of list) found.set(m.uid, m);
  }
}

// Chosen shortlist: 3 per main model, CC BY or CC0, under ~50k triangles,
// closest to the look in plan section 2. Recolouring in code is planned for all.
const MODELS = [
  { key: 'rifle', title: 'Rifle', note: 'Will be recoloured: gunmetal body, orange-red panels, cyan glow strip.', uids: [
    '648847589fec4ecc9b91d7cdcc9c4d84', '8a2ebfefe35b4b418065df69eb50d52f', 'b50bbacccf794e7fa0bc9c61c80d0315'] },
  { key: 'drone', title: 'Drone', note: 'Will be recoloured red with glowing orange rotors and a red eye. Option 4: Claude builds a drone from simple shapes to match the look exactly.', uids: [
    '294e79652f494130ad2ab00a13fdbafd', '561c10fbfea847c09bbac6910a90f80a', '3dbf07385d1b471a96dce6de6cba97d6'] },
  { key: 'crane', title: 'Crane', note: 'Seen far away in fog; shape matters more than detail.', uids: [
    '4964eaa7634e47c9bac4c2a74fa91c20', 'de8c4164d41742b395f78c20231d18b8', 'd3b21ab5c67a4f11ae19fdc6a18c5b1a'] },
  { key: 'radar', title: 'Radar dish', note: 'Placed on masts around the station, fading into the fog.', uids: [
    'f01a91e9773e4622b25c4d27903e85c6', 'c40081238c7645009a1a883803eba786', '4be56951da39429a963ee12140bbff57'] },
  { key: 'container', title: 'Shipping container', note: 'Used many times as cover; will be tinted in a few colours and given stencil codes.', uids: [
    '772f4be391a245f699c54e6cf157c58d', '2b787d1a02174d0bbca9eac34eb3a486', '429e58a328374df4921b8a12bc142b28'] },
  { key: 'uplink', title: 'Uplink building', note: 'Needs a big sliding door. Option 3 is a door only; Claude builds the concrete building around it.', uids: [
    '2567a460d6cc475fa679e877c78f05d3', '0625335964a5496980ccfbc3b76c49ff', 'c6a6ef337b6c4f51ba68c2f0708c9622'] },
];

const MUSIC = [
  { name: 'Heart of Machine', author: 'Alexandr Zhelanov', licence: 'CC BY 3.0', seconds: 232,
    page: 'https://opengameart.org/content/heart-of-machine',
    mp3: 'https://opengameart.org/sites/default/files/Heart%20of%20Machine.mp3' },
  { name: 'Cinematic Trailer Music', author: 'tcarisland', licence: 'CC BY 4.0', seconds: 81,
    page: 'https://opengameart.org/content/cinematic-trailer-music',
    mp3: 'https://opengameart.org/sites/default/files/CinematicTrailerMusic_0.mp3' },
  { name: 'Generic trailer music', author: 'Emma_MA', licence: 'CC0', seconds: 164,
    page: 'https://opengameart.org/content/generic-trailer-music',
    mp3: 'https://opengameart.org/sites/default/files/Generic%20Trailer%20Music_0.mp3' },
];

const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const picks = { models: {}, music: MUSIC };
let body = '';

for (const cat of MODELS) {
  const opts = cat.uids.map((uid) => {
    const m = found.get(uid);
    if (!m) throw new Error(`missing search result for ${cat.key} ${uid}`);
    return m;
  });
  picks.models[cat.key] = opts;
  body += `<section><h2>${esc(cat.title)}</h2><p class="note">${esc(cat.note)}</p><div class="row">`;
  opts.forEach((m, i) => {
    body += `<a class="card" href="${esc(m.page)}" target="_blank" rel="noopener">
      <div class="num">${i + 1}</div>
      <img src="${esc(m.thumb)}" alt="${esc(m.name)}" loading="lazy">
      <div class="name">${esc(m.name)}</div>
      <div class="meta">by ${esc(m.author)}<br>${esc(m.licence)} &middot; ${Number(m.faces).toLocaleString('en-US')} triangles</div>
      <div class="link">Open on Sketchfab (3D view) &rarr;</div></a>`;
  });
  body += `</div></section>`;
}

body += `<section><h2>Launch music (trailer only)</h2><p class="note">The trailer uses about 25 seconds of it, under the sound effects.</p><div class="row">`;
MUSIC.forEach((t, i) => {
  body += `<div class="card music"><div class="num">${i + 1}</div>
    <div class="name">${esc(t.name)}</div>
    <div class="meta">by ${esc(t.author)}<br>${esc(t.licence)} &middot; ${Math.floor(t.seconds / 60)}:${String(t.seconds % 60).padStart(2, '0')} long</div>
    <audio controls preload="none" src="${esc(t.mp3)}"></audio>
    <a class="link" href="${esc(t.page)}" target="_blank" rel="noopener">Source page &rarr;</a></div>`;
});
body += `</div></section>`;

const html = `<!DOCTYPE html>
<html lang="en"><head><meta charset="UTF-8"><title>SEAWALL - pick your models</title>
<style>
  body { margin: 0; padding: 32px 40px 60px; background: #0b1119; color: #e6edf3; font: 15px/1.45 system-ui, sans-serif; }
  h1 { margin: 0 0 6px; letter-spacing: .12em; font-weight: 800; }
  .how { background: #13202e; border-left: 3px solid #39d0ff; padding: 12px 16px; margin: 14px 0 26px; max-width: 900px; }
  .how code { background: #0b1119; padding: 2px 6px; border-radius: 4px; color: #ffd37a; }
  h2 { margin: 30px 0 2px; color: #39d0ff; letter-spacing: .08em; text-transform: uppercase; font-size: 17px; }
  .note { margin: 0 0 12px; color: #9fb0c0; }
  .row { display: flex; gap: 18px; flex-wrap: wrap; }
  .card { position: relative; width: 300px; background: #121b26; border: 1px solid #22303f; border-radius: 10px; padding: 12px; color: inherit; text-decoration: none; }
  a.card:hover { border-color: #39d0ff; }
  .card img { width: 100%; aspect-ratio: 16/10; object-fit: cover; border-radius: 6px; background: #000; }
  .num { position: absolute; top: 18px; left: 18px; width: 34px; height: 34px; border-radius: 50%; background: #ff6a2b; color: #fff; font-weight: 800; font-size: 19px; display: grid; place-items: center; box-shadow: 0 2px 8px #0008; }
  .music .num { position: static; margin-bottom: 8px; }
  .name { font-weight: 700; margin-top: 8px; }
  .meta { color: #9fb0c0; font-size: 13px; margin-top: 2px; }
  .link { color: #39d0ff; font-size: 13px; margin-top: 6px; display: block; }
  audio { width: 100%; margin-top: 10px; }
</style></head><body>
<h1>SEAWALL &middot; PICKS</h1>
<div class="how">Pick one number for each row, then tell Claude all of them at once, for example:
<code>rifle 2, drone 1, crane 3, radar 1, container 2, uplink 1, music 3</code>.
Click a card to spin the model in 3D on Sketchfab. Or say <code>you pick</code> for any row.
Every option here is free to use: CC0 or CC BY (the author is named in CREDITS.md).</div>
${body}
</body></html>`;

writeFileSync('picks.html', html);
writeFileSync('picks.json', JSON.stringify(picks, null, 2));
console.log('wrote picks.html and picks.json');
