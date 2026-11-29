// Ember Clash — the two fighters. Everything here is original: names, colours, reach and
// recovery are tuned so the match-up reads at a glance. Ember is quick, light and throws a
// Foxfire Bolt; Terra is slow, heavy and rolls a Quake Wave along the ground. A move's
// numbers are in frames at 60 fps: startup (before it can hit), active (it can hit), recovery
// (after it, before the fighter can act), plus the stun and push it deals on hit or block.
export const FIGHTER_DEFS = {
  ember: {
    id: 'ember',
    name: 'EMBER',
    epithet: 'the Fox Spark',
    color: '#ff7a2f',
    dark: '#b34700',
    light: '#ffb347',
    accent: '#ffe066',
    walkSpeed: 285,
    jumpVelocity: 830,
    width: 46,
    height: 108,
    crouchHeight: 74,
    jab: {
      name: 'Spark Jab', damage: 5, range: 58, startup: 4, active: 3, recovery: 9,
      hitstun: 11, blockstun: 7, knockback: 60, hitstop: 3,
    },
    heavy: {
      name: 'Ember Kick', damage: 11, range: 80, startup: 11, active: 4, recovery: 17,
      hitstun: 17, blockstun: 11, knockback: 175, hitstop: 5,
    },
    special: {
      name: 'Foxfire Bolt', damage: 13, cost: 50, startup: 13, active: 2, recovery: 20,
      hitstun: 18, blockstun: 12, knockback: 200, hitstop: 6, projectile: 'fireball',
    },
  },
  terra: {
    id: 'terra',
    name: 'TERRA',
    epithet: 'the Stone Warden',
    color: '#4ecdc4',
    dark: '#1f7a74',
    light: '#8ff0e4',
    accent: '#e8f6f3',
    walkSpeed: 210,
    jumpVelocity: 750,
    width: 58,
    height: 118,
    crouchHeight: 82,
    jab: {
      name: 'Stone Jab', damage: 6, range: 56, startup: 5, active: 3, recovery: 11,
      hitstun: 12, blockstun: 8, knockback: 70, hitstop: 3,
    },
    heavy: {
      name: 'Boulder Slam', damage: 14, range: 86, startup: 14, active: 5, recovery: 21,
      hitstun: 20, blockstun: 13, knockback: 250, hitstop: 6,
    },
    special: {
      name: 'Quake Wave', damage: 15, cost: 50, startup: 16, active: 2, recovery: 24,
      hitstun: 20, blockstun: 14, knockback: 270, hitstop: 7, projectile: 'quake',
    },
  },
};

export const FIGHTER_ORDER = ['ember', 'terra'];
