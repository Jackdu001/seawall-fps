// Game tuning in one place.
export const CFG = {
  map: { minX: -30, maxX: 30, minZ: -120, maxZ: 0 }, // the dock, 60 x 120 m (plan section 3)
  player: {
    radius: 0.4, height: 1.8, eye: 1.65, step: 0.45,
    walk: 5.2, sprint: 8.4, accel: 60, airAccel: 14, jump: 6.8, gravity: 20,
    maxHealth: 100, start: [0, 0, -6], startYaw: 0,
  },
  rifle: {
    name: 'VX-9', ammoLabel: 'PULSE', mag: 30, fireInterval: 0.11, reloadTime: 1.6,
    damage: 34, range: 200, spread: 0.0035,
  },
  drone: {
    health: 100, radius: 0.9, speed: 6.5, hoverMin: 3.5, hoverMax: 8.5,
    keepMin: 10, keepMax: 24, fireMin: 1.3, fireMax: 2.4,
    boltSpeed: 32, boltDamage: 7, boltRadius: 0.25, sight: 70,
  },
  waves: {
    wave1: 4,                  // "Clear the approach"
    wave2: [3, 2],             // "Defend the uplink": 3 at the start, 2 more after 20 s
    wave2Second: 20, defendTime: 60,
  },
  uplink: { doorX: 0, doorZ: -108, triggerDist: 9 },
};
