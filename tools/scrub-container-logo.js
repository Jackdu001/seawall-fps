// One-time asset fix: removes the company-style logo ("UNITOL" strip + leaf badge) and a small badge
// that copies a known fan-fiction emblem from the container model's sticker texture.
// Done on the file (not in the browser): a browser canvas would wipe the colour of see-through pixels.
// Usage: node tools/scrub-container-logo.js   (safe to run twice: it marks the file when done)
import { NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import sharp from 'sharp';

const FILE = 'public/models/container/model.glb';
// Rectangles [x, y, w, h] in the 1024 x 1024 texture, found by looking at the extracted image.
const RECTS = [[452, 12, 156, 696], [420, 704, 204, 204], [908, 46, 78, 58]];

const io = new NodeIO().registerExtensions(ALL_EXTENSIONS);
const doc = await io.read(FILE);
const root = doc.getRoot();
if (root.getAsset().extras?.logoScrubbed) { console.log('already scrubbed, nothing to do'); process.exit(0); }

const mat = root.listMaterials().find((m) => m.getName() === 'UV_SET_02');
const tex = mat?.getBaseColorTexture();
if (!tex) throw new Error('UV_SET_02 colour texture not found');

const { data, info } = await sharp(Buffer.from(tex.getImage())).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
const W = info.width, H = info.height, C = info.channels, k = W / 1024;
const at = (x, y) => (Math.min(H - 1, Math.max(0, y | 0)) * W + Math.min(W - 1, Math.max(0, x | 0))) * C;

// This material is a see-through sticker layer over the container body (alphaMode BLEND), and the
// alpha channel cuts out the logo's shapes. Setting alpha to 0 in the rectangles removes the logo and
// shows the plain container underneath. Colour is left alone.
let cleared = 0;
for (const [x0, y0, w0, h0] of RECTS) {
  for (let y = Math.round(y0 * k); y < Math.round((y0 + h0) * k); y++)
    for (let x = Math.round(x0 * k); x < Math.round((x0 + w0) * k); x++) { data[at(x, y) + 3] = 0; cleared++; }
}
console.log('pixels made see-through:', cleared);

const png = await sharp(data, { raw: { width: W, height: H, channels: C } }).png({ compressionLevel: 9 }).toBuffer();
tex.setImage(new Uint8Array(png));
root.getAsset().extras = { ...(root.getAsset().extras || {}), logoScrubbed: true };
await io.write(FILE, doc);
console.log('done:', FILE);
