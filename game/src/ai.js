// Ember Clash — a simple autopilot that plays both sides, used only to stage screenshots.
// It re-plans a few times a second: walk in from far away, strike when in reach, throw a
// special when the meter is full, and sometimes hold a block when the opponent winds up.
// Seeded, so the same seed always stages the same fight.
import { STEP } from './config.js';
import { neutralInput } from './combat.js';

function mulberry32(seed) {
  let a = seed >>> 0;
  return function random() {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function createAI(seed) {
  const rng = mulberry32(seed);
  let replanIn = 0;
  let plan = { kind: 'approach', used: true };

  function choosePlan(me, foe) {
    const dx = foe.x - me.x;
    const dist = Math.abs(dx);
    const foeAttacking = foe.state === 'jab' || foe.state === 'heavy' || foe.state === 'special';
    const roll = rng();
    if (foeAttacking && dist < 140 && roll < 0.45) return { kind: 'block', used: false };
    if (me.meter >= 50 && dist > 200 && roll < 0.35) return { kind: 'special', used: false };
    if (dist > 300) {
      if (roll < 0.18) return { kind: 'jumpIn', used: false };
      return { kind: 'approach', used: false };
    }
    if (dist > 95) {
      if (roll < 0.3) return { kind: 'heavy', used: false };
      if (roll < 0.55) return { kind: 'approach', used: false };
      return { kind: 'jab', used: false };
    }
    if (roll < 0.45) return { kind: 'jab', used: false };
    if (roll < 0.7) return { kind: 'heavy', used: false };
    if (roll < 0.8) return { kind: 'crouch', used: false };
    if (roll < 0.9) return { kind: 'retreat', used: false };
    return { kind: 'special', used: false };
  }

  return function decide(match, me, foe) {
    const input = neutralInput();
    if (match.phase !== 'fight') return input;
    if (me.state === 'ko' || me.state === 'win') return input;
    const busy = me.state === 'jab' || me.state === 'heavy' || me.state === 'special'
      || me.state === 'hit' || me.state === 'blockstun' || me.state === 'jump';
    replanIn -= STEP;
    if (replanIn <= 0 && !busy) {
      replanIn = 0.2 + rng() * 0.3;
      plan = choosePlan(me, foe);
    }
    if (busy) return input;
    const toward = foe.x > me.x;
    switch (plan.kind) {
      case 'approach':
        input.left = !toward;
        input.right = toward;
        break;
      case 'retreat':
        input.left = toward;
        input.right = !toward;
        break;
      case 'jumpIn':
        input.left = !toward;
        input.right = toward;
        if (!plan.used) {
          input.jump = true;
          plan.used = true;
        }
        break;
      case 'block':
        // Hold away from the opponent.
        input.left = toward;
        input.right = !toward;
        break;
      case 'crouch':
        input.crouch = true;
        break;
      case 'jab':
      case 'heavy':
      case 'special': {
        if (!plan.used) {
          input[plan.kind] = true;
          plan.used = true;
        }
        break;
      }
      default:
        break;
    }
    return input;
  };
}
