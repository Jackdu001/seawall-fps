// HUD and screens: plain HTML/CSS over the canvas (so trailer screenshots include them).
import { CFG } from './config.js';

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
  setTimer(sec) { this.el('timer').textContent = sec == null ? '' : `00:${String(Math.max(0, Math.ceil(sec))).padStart(2, '0')}`; }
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
