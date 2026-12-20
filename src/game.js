// Game flow: start -> wave 1 "Clear the approach" -> reach the uplink door ->
// wave 2 "Defend the uplink" for 60 s -> win. Lose at 0 health. (plan section 3)
import * as THREE from 'three';
import { CFG } from './config.js';
import { rng } from './rng.js';

// Door light bar: deep red with a softer glow while locked (a strong red glow washes out to pink), amber when open.
const DOOR_LOCKED = [0xff0a00, 2.2], DOOR_OPEN = [0xffa040, 4];

export class Game {
  constructor({ level, player, drones, rifle, hud }) {
    Object.assign(this, { level, player, drones, rifle, hud });
    this.state = 'start';     // start | wave1 | reach | wave2 | win | lose
    this.time = 0;            // game clock (seconds), advanced only by update()
    this.defendLeft = 0;
    this.wave2Spawned = 0;
    this.doorT = 0;
    this.kills = 0;
    this.onStateChange = null;
    drones.events.onKill = () => { this.kills++; };
  }

  begin() {
    this.player.reset();
    this.rifle.reset();
    this.drones.clear();
    this.level.setDoorOpen(0);
    this.doorT = 0;
    this.kills = 0;
    this.time = 0;
    this.spawnWave(CFG.waves.wave1);
    this.setState('wave1');
  }

  setState(s) {
    this.state = s;
    const hud = this.hud;
    if (s === 'wave1') hud.setObjective('Clear the approach');
    if (s === 'reach') hud.setObjective('Reach the uplink');
    if (s === 'wave2') { hud.setObjective('Defend the uplink'); this.defendLeft = CFG.waves.defendTime; this.wave2Spawned = 0; }
    if (s !== 'wave2') hud.setTimer(null);
    // Light bar over the uplink door: red while it is locked (wave 1), amber once it unlocks.
    const bar = this.level.doorBar?.material, [hex, glow] = s === 'wave1' ? DOOR_LOCKED : DOOR_OPEN;
    if (bar) { bar.emissive.setHex(hex); bar.emissiveIntensity = glow; }
    if (s !== 'wave1') hud.notice('');
    this.onStateChange?.(s);
  }

  spawnWave(n) {
    const pts = [...this.level.spawns];
    for (let i = 0; i < n; i++) {
      const p = pts.splice(rng.int(0, pts.length - 1), 1)[0] || this.level.spawns[0];
      this.drones.spawn(p.clone().add(new THREE.Vector3(rng.range(-3, 3), rng.range(-1, 2), rng.range(-3, 3))));
    }
  }

  update(dt) {
    if (this.state === 'start' || this.state === 'win' || this.state === 'lose') return;
    this.time += dt;
    const { player, drones, level } = this;

    // Door slides open once the player reaches it.
    if (this.state !== 'wave1' && this.doorT < 1 && this.state !== 'reach') {
      this.doorT = Math.min(1, this.doorT + dt / 2.5);
      level.setDoorOpen(this.doorT);
    }

    // Near the door before wave 1 is cleared: say why it won't open (Jack found the door "doesn't open").
    if (this.state === 'wave1') {
      const near = Math.hypot(player.pos.x - CFG.uplink.doorX, player.pos.z - CFG.uplink.doorZ) < CFG.uplink.triggerDist + 4;
      const n = drones.alive.length;
      this.hud.notice(near ? `Door locked /// clear the approach: ${n} drone${n === 1 ? '' : 's'} left` : '');
    }

    if (this.state === 'wave1' && drones.alive.length === 0) this.setState('reach');
    if (this.state === 'reach') {
      const d = Math.hypot(player.pos.x - CFG.uplink.doorX, player.pos.z - CFG.uplink.doorZ);
      if (d < CFG.uplink.triggerDist) {
        this.setState('wave2');
        this.spawnWave(CFG.waves.wave2[0]);
        this.wave2Spawned = 1;
      }
    }
    if (this.state === 'wave2') {
      this.defendLeft -= dt;
      this.hud.setTimer(this.defendLeft);
      if (this.wave2Spawned === 1 && CFG.waves.defendTime - this.defendLeft >= CFG.waves.wave2Second) {
        this.spawnWave(CFG.waves.wave2[1]);
        this.wave2Spawned = 2;
      }
      if (this.defendLeft <= 0) this.setState('win');
    }
    if (!player.alive && this.state !== 'lose') this.setState('lose');
  }
}
