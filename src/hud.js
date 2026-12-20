// HUD and screens: plain HTML/CSS over the canvas (so trailer screenshots include them).
import { CFG } from './config.js';
import { mulberry32 } from './rng.js';

export class Hud {
  constructor(root) {
    root.insertAdjacentHTML('beforeend', `
      <div id="hud" class="hidden">
        <div class="hud-tl"><div class="sector">SECTOR <span>/</span> 07</div><div class="objective" id="objective">Clear the approach</div><div class="timer" id="timer"></div></div>
        <div class="hud-bl"><div class="hp-row"><span class="plus">+</span><span id="hp">100</span></div><div class="hp-bar"><div id="hpfill"></div></div></div>
        <div class="hud-br"><div class="wcode">${CFG.rifle.name} <span>/</span> ${CFG.rifle.ammoLabel} <b id="ammo">30</b></div><div class="reload" id="reload">RELOADING</div></div>
        <div class="crosshair"><i></i><i></i><i></i><i></i></div>
        <div class="hitmarker" id="hitmarker"><i></i><i></i><i></i><i></i></div>
        <div class="damage" id="damage"></div>
        <div class="notice" id="notice"></div>
      </div>
      <div id="caption"></div>
      <div id="screen" class="screen">
        <div class="title" id="title">SEAWALL</div>
        <div class="subtitle" id="subtitle">/// OFFSHORE RELAY 07</div>
        <div class="prompt" id="prompt">Click to play</div>
        <div class="help" id="help">WASD move &middot; Mouse look &middot; Shift sprint &middot; Space jump &middot; Click shoot &middot; R reload</div>
      </div>
      <div id="debug" class="hidden"></div>
    `);
    this.el = (id) => document.getElementById(id);
    this.hud = this.el('hud');
    this.el('title').style.setProperty('--steel', `url(${steelTexture()})`);
    this.hitTimer = 0;
    this.dmgTimer = 0;
    this.lastHealth = CFG.player.maxHealth;
  }

  showScreen(kind) {
    const s = this.el('screen');
    s.classList.remove('hidden');
    s.dataset.kind = kind;
    this.hud.classList.add('hidden');
    if (kind === 'start') { this.el('title').textContent = 'SEAWALL'; this.el('subtitle').textContent = '/// OFFSHORE RELAY 07'; this.el('prompt').textContent = 'Click to play'; }
    if (kind === 'win') { this.el('title').textContent = 'UPLINK HELD'; this.el('subtitle').textContent = '/// RELAY 07 SECURE'; this.el('prompt').textContent = 'Click to play again'; }
    if (kind === 'lose') { this.el('title').textContent = 'SIGNAL LOST'; this.el('subtitle').textContent = '/// RELAY 07 OVERRUN'; this.el('prompt').textContent = 'Click to try again'; }
    if (kind === 'paused') { this.el('title').textContent = 'SEAWALL'; this.el('subtitle').textContent = '/// PAUSED'; this.el('prompt').textContent = 'Click to resume'; }
  }
  hideScreen() { this.el('screen').classList.add('hidden'); this.hud.classList.remove('hidden'); }
  setHudVisible(v) { this.hud.classList.toggle('hidden', !v); }

  setObjective(text) { this.el('objective').textContent = text; }
  // mm:ss (the trailer check caught "00:60" for a full minute).
  setTimer(sec) {
    const s = Math.max(0, Math.ceil(sec ?? 0)), pad = (n) => String(n).padStart(2, '0');
    this.el('timer').textContent = sec == null ? '' : `${pad(Math.floor(s / 60))}:${pad(s % 60)}`;
  }
  hitMarker() { this.hitTimer = 0.12; }
  // A short message under the crosshair (e.g. the locked door). Only touches the page when it changes.
  notice(text) {
    if (text === this.noticeText) return;
    this.noticeText = text;
    const n = this.el('notice');
    if (text) n.textContent = text;
    n.classList.toggle('show', !!text);
  }
  caption(text) { const c = this.el('caption'); c.textContent = text || ''; c.classList.toggle('show', !!text); }

  update(dt, player, rifle) {
    this.el('hp').textContent = Math.ceil(player.health);
    this.el('hpfill').style.width = `${(player.health / CFG.player.maxHealth) * 100}%`;
    this.el('ammo').textContent = String(rifle.ammo).padStart(2, '0');
    this.el('reload').style.opacity = rifle.reloading > 0 ? 1 : 0;
    this.hitTimer -= dt;
    this.el('hitmarker').style.opacity = this.hitTimer > 0 ? 1 : 0;
    if (player.health < this.lastHealth) this.dmgTimer = 0.25;
    this.lastHealth = player.health;
    this.dmgTimer -= dt;
    this.el('damage').style.opacity = Math.max(0, this.dmgTimer * 2.4);
  }

  debug(text) {
    const d = this.el('debug');
    if (text == null) { d.classList.add('hidden'); return; }
    d.classList.remove('hidden'); d.textContent = text;
  }
}

// Cracked, worn steel for the title letters (plan section 2): brushed metal, scratches, dark edge wear and
// branching cracks, drawn once on a canvas. Own seeded generator, so the game's random numbers are untouched.
function steelTexture(w = 1000, h = 220) {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  const g = c.getContext('2d');
  const r = mulberry32(1907);
  const base = g.createLinearGradient(0, 0, 0, h);
  base.addColorStop(0, '#d3dae0'); base.addColorStop(0.45, '#9aa3ab'); base.addColorStop(0.55, '#868f97'); base.addColorStop(1, '#4f575f');
  g.fillStyle = base; g.fillRect(0, 0, w, h);
  for (let i = 0; i < 900; i++) { // brushed grain
    g.fillStyle = r() < 0.5 ? `rgba(255,255,255,${r() * 0.12})` : `rgba(0,0,0,${r() * 0.14})`;
    g.fillRect(r() * w, r() * h, 20 + r() * 140, 1);
  }
  for (let i = 0; i < 26; i++) { // rust-dark wear patches
    const x = r() * w, y = r() * h, rad = 10 + r() * 40;
    const grd = g.createRadialGradient(x, y, 0, x, y, rad);
    grd.addColorStop(0, `rgba(40,34,30,${0.25 + r() * 0.3})`); grd.addColorStop(1, 'rgba(40,34,30,0)');
    g.fillStyle = grd; g.fillRect(x - rad, y - rad, rad * 2, rad * 2);
  }
  g.lineCap = 'round';
  for (let i = 0; i < 70; i++) { // scratches
    const x = r() * w, y = r() * h, a = -0.6 + r() * 1.2, len = 8 + r() * 40;
    g.strokeStyle = r() < 0.5 ? 'rgba(255,255,255,0.35)' : 'rgba(20,24,28,0.45)';
    g.lineWidth = 0.6 + r();
    g.beginPath(); g.moveTo(x, y); g.lineTo(x + Math.cos(a) * len, y + Math.sin(a) * len); g.stroke();
  }
  const crack = (x, y, a, len, width, depth) => { // branching cracks: dark line with a thin light lip
    for (let s = 0; s < len; s += 6) {
      const nx = x + Math.cos(a) * 6, ny = y + Math.sin(a) * 6;
      g.strokeStyle = 'rgba(10,12,14,0.9)'; g.lineWidth = width;
      g.beginPath(); g.moveTo(x, y); g.lineTo(nx, ny); g.stroke();
      g.strokeStyle = 'rgba(230,236,240,0.35)'; g.lineWidth = 0.7;
      g.beginPath(); g.moveTo(x + 1, y + 1.5); g.lineTo(nx + 1, ny + 1.5); g.stroke();
      x = nx; y = ny; a += (r() - 0.5) * 0.9; width = Math.max(0.6, width * 0.97);
      if (depth < 2 && r() < 0.07) crack(x, y, a + (r() < 0.5 ? -1 : 1) * (0.6 + r() * 0.6), len * 0.45, width * 0.7, depth + 1);
    }
  };
  for (let i = 0; i < 9; i++) crack(r() * w, r() < 0.5 ? 0 : h, r() < 0.5 ? 1.2 + r() * 0.7 : -1.2 - r() * 0.7, 60 + r() * 120, 2.6, 0);
  return c.toDataURL('image/png');
}
