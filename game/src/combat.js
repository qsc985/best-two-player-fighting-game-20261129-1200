// Ember Clash — the fight itself: a fixed-step simulation with no rendering in it.
// A match runs phases: intro (announce the round) -> fight (the 60-second clock runs)
// -> roundEnd (KO slow motion, then the banner) -> matchEnd (a winner is crowned).
// Each fighter is a small state machine: idle, walk, jump, crouch, block, jab, heavy,
// special, hit, blockstun, ko, win. Attacks have startup / active / recovery frames;
// a hit lands only while the attack is active, the opponent is in reach and not jumped
// clear over it. Holding away from the opponent blocks (chip damage only); crouching
// blocks low as well. Specials cost meter and throw a projectile down the stage.
import {
  ARENA_LEFT, ARENA_RIGHT, FLOOR_Y, GRAVITY, MAX_HP, MAX_METER, ROUNDS_TO_WIN,
  ROUND_TIME, SPECIAL_COST, STEP,
} from './config.js';
import { FIGHTER_DEFS } from './fighters.js';

const FRAMES = 1 / 60;
const ATTACK_STATES = new Set(['jab', 'heavy', 'special']);
const BUSY_STATES = new Set(['jab', 'heavy', 'special', 'hit', 'blockstun', 'ko', 'win']);

export function createFighter(def, x, facing) {
  return {
    def, x, y: FLOOR_Y, vx: 0, vy: 0, facing,
    hp: MAX_HP, meter: 0, wins: 0,
    state: 'idle', stateT: 0, attack: null, attackId: 0, hasHit: false,
    onGround: true, combo: 0, comboT: 0, walkCycle: Math.random() * 6,
    buffer: null, bufferT: 0,
  };
}

export function createMatch() {
  return {
    fighters: [
      createFighter(FIGHTER_DEFS.ember, 300, 1),
      createFighter(FIGHTER_DEFS.terra, 660, -1),
    ],
    projectiles: [],
    phase: 'intro',
    phaseT: 0,
    round: 1,
    timer: ROUND_TIME,
    hitstop: 0,
    shake: 0,
    slowmoT: 0,
    slowTick: false,
    winner: null,
    roundWinner: null,
    announce: 'ROUND 1',
    announceT: 0,
    events: [],
  };
}

function resetRoundPositions(match) {
  const [f1, f2] = match.fighters;
  f1.x = 300; f1.y = FLOOR_Y; f1.vx = 0; f1.vy = 0; f1.facing = 1;
  f2.x = 660; f2.y = FLOOR_Y; f2.vx = 0; f2.vy = 0; f2.facing = -1;
  for (const f of match.fighters) {
    f.hp = MAX_HP;
    f.state = 'idle';
    f.stateT = 0;
    f.attack = null;
    f.onGround = true;
  }
  match.projectiles.length = 0;
  match.timer = ROUND_TIME;
  match.hitstop = 0;
  match.shake = 0;
  match.slowmoT = 0;
}

function event(match, type, data = {}) {
  match.events.push({ type, ...data });
}

function totalFrames(move) {
  return move.startup + move.active + move.recovery;
}

function startAttack(match, fighter, moveKey) {
  const move = fighter.def[moveKey];
  fighter.state = moveKey;
  fighter.attack = move;
  fighter.attackId += 1;
  fighter.hasHit = false;
  fighter.stateT = totalFrames(move) * FRAMES;
  fighter.vx = 0;
  if (moveKey === 'special') {
    fighter.meter -= SPECIAL_COST;
    event(match, 'special', { x: fighter.x, y: fighter.y - 70, fighter });
  } else {
    event(match, 'whiff', { x: fighter.x, y: fighter.y - 60 });
  }
}

// Put a fighter into an attack from outside the simulation (screenshot staging).
export function forceAttack(match, index, moveKey) {
  const fighter = match.fighters[index];
  startAttack(match, fighter, moveKey);
  // Wind the attack forward to its first active frame, so the pose reads mid-hit.
  const move = fighter.def[moveKey];
  fighter.stateT = (move.active + move.recovery) * FRAMES;
  return fighter;
}

function isBlocking(fighter, attacker) {
  if (!fighter.onGround) return false;
  if (fighter.state !== 'block' && fighter.state !== 'crouch') return false;
  // Blocking only works facing the attacker.
  return fighter.facing === -attacker.facing;
}

function attackHits(attacker, move, defender) {
  const front = attacker.x + attacker.facing * (attacker.def.width / 2);
  const reach = front + attacker.facing * move.range;
  const dLeft = defender.x - defender.def.width / 2;
  const dRight = defender.x + defender.def.width / 2;
  const overlaps = attacker.facing > 0
    ? reach >= dLeft && front <= dRight
    : reach <= dRight && front >= dLeft;
  if (!overlaps) return false;
  // A fighter jumped high clears a ground attack.
  if (defender.y < FLOOR_Y - 95) return false;
  return true;
}

function applyHit(match, attacker, move, defender, projectile = null) {
  const blocked = isBlocking(defender, attacker);
  const x = defender.x - defender.facing * (defender.def.width / 2);
  const y = defender.y - 70;
  if (blocked) {
    const chip = Math.max(1, Math.floor(move.damage * 0.1));
    defender.hp = Math.max(0, defender.hp - chip);
    defender.state = 'blockstun';
    defender.stateT = move.blockstun * FRAMES;
    defender.vx = attacker.facing * move.knockback * 0.35;
    defender.meter = Math.min(MAX_METER, defender.meter + 4);
    event(match, 'block', { x, y, damage: chip });
    match.shake = Math.max(match.shake, 3);
  } else {
    defender.hp = Math.max(0, defender.hp - move.damage);
    defender.state = 'hit';
    defender.stateT = move.hitstun * FRAMES;
    defender.vx = attacker.facing * move.knockback / (defender.def.id === 'terra' ? 1.35 : 1);
    defender.meter = Math.min(MAX_METER, defender.meter + 5);
    attacker.meter = Math.min(MAX_METER, attacker.meter + 10);
    if (match.comboAttacker === attacker && match.comboT > 0) attacker.combo += 1;
    else { attacker.combo = 1; match.comboAttacker = attacker; }
    match.comboT = 1.2;
    event(match, 'hit', { x, y, damage: move.damage, combo: attacker.combo, heavy: move.damage >= 11 });
    match.hitstop = Math.max(match.hitstop, move.hitstop);
    match.shake = Math.max(match.shake, move.damage >= 11 ? 7 : 4);
  }
  if (defender.hp <= 0) knockOut(match, attacker, defender);
}

function knockOut(match, attacker, defender) {
  defender.hp = 0;
  defender.state = 'ko';
  defender.stateT = 99;
  defender.vx = attacker.facing * 260;
  attacker.state = 'win';
  attacker.stateT = 99;
  attacker.vx = 0;
  match.phase = 'roundEnd';
  match.phaseT = 0;
  match.slowmoT = 1.0;
  match.roundWinner = attacker;
  attacker.wins += 1;
  match.announce = 'K.O.!';
  match.announceT = 0;
  event(match, 'ko', { x: defender.x, y: defender.y - 80 });
  match.shake = 12;
}

function spawnProjectile(match, fighter, move) {
  const front = fighter.x + fighter.facing * (fighter.def.width / 2 + 8);
  const isQuake = move.projectile === 'quake';
  match.projectiles.push({
    x: front,
    y: isQuake ? FLOOR_Y - 16 : FLOOR_Y - 72,
    vx: fighter.facing * (isQuake ? 380 : 470),
    owner: fighter,
    damage: move.damage,
    move,
    kind: move.projectile,
    radius: isQuake ? 18 : 14,
  });
}

function stepProjectile(match, proj, dt) {
  proj.x += proj.vx * dt;
  const foe = match.fighters.find((f) => f !== proj.owner);
  if (foe.state === 'ko') return;
  const dx = Math.abs(proj.x - foe.x);
  const inRange = dx < foe.def.width / 2 + proj.radius;
  const heightOk = proj.kind === 'quake'
    ? foe.y > FLOOR_Y - 90
    : foe.y - 60 < proj.y + proj.radius && foe.y > proj.y - proj.radius - 40;
  if (inRange && heightOk) {
    applyHit(match, proj.owner, proj.move, foe, proj);
    proj.dead = true;
    return;
  }
  // Opposing projectiles cancel each other out.
  for (const other of match.projectiles) {
    if (other === proj || other.dead || other.owner === proj.owner) continue;
    if (Math.abs(other.x - proj.x) < 26) {
      other.dead = true;
      proj.dead = true;
      event(match, 'projectileClash', { x: proj.x, y: proj.y });
      return;
    }
  }
  if (proj.x < ARENA_LEFT - 40 || proj.x > ARENA_RIGHT + 40) proj.dead = true;
}

function stepFighter(match, fighter, foe, input, dt) {
  const def = fighter.def;
  if (fighter.state === 'ko' || fighter.state === 'win') {
    fighter.vx *= 0.8;
    fighter.x += fighter.vx * dt;
    fighter.x = Math.max(ARENA_LEFT + def.width / 2, Math.min(ARENA_RIGHT - def.width / 2, fighter.x));
    return;
  }

  // Input buffering: a strike pressed in the last moments of an attack's recovery is
  // queued and comes out the instant the fighter is free, so inputs never feel eaten.
  if (ATTACK_STATES.has(fighter.state) && fighter.stateT < 0.12) {
    if (input.special && fighter.meter >= SPECIAL_COST) { fighter.buffer = 'special'; fighter.bufferT = 0.15; }
    else if (input.heavy) { fighter.buffer = 'heavy'; fighter.bufferT = 0.15; }
    else if (input.jab) { fighter.buffer = 'jab'; fighter.bufferT = 0.15; }
  }
  if (fighter.bufferT > 0) fighter.bufferT -= dt;
  else fighter.buffer = null;

  // Attack states run their own clock; the hit lands once, on the first active frame.
  if (ATTACK_STATES.has(fighter.state)) {
    const move = fighter.attack;
    const elapsed = totalFrames(move) * FRAMES - fighter.stateT;
    const activeStart = move.startup * FRAMES;
    const activeEnd = (move.startup + move.active) * FRAMES;
    if (!fighter.hasHit && elapsed >= activeStart && elapsed < activeEnd) {
      if (fighter.state === 'special') {
        spawnProjectile(match, fighter, move);
        fighter.hasHit = true;
      } else if (attackHits(fighter, move, foe)) {
        applyHit(match, fighter, move, foe);
        fighter.hasHit = true;
      }
    }
    fighter.stateT -= dt;
    if (fighter.stateT <= 0 && fighter.state !== 'ko' && fighter.state !== 'win') {
      fighter.state = 'idle';
      fighter.attack = null;
      if (fighter.buffer && fighter.bufferT > 0) {
        const queued = fighter.buffer;
        fighter.buffer = null;
        fighter.bufferT = 0;
        if (queued === 'special' && fighter.meter < SPECIAL_COST) startAttack(match, fighter, 'jab');
        else startAttack(match, fighter, queued);
      }
    }
    fighter.x += fighter.vx * dt;
    fighter.x = Math.max(ARENA_LEFT + def.width / 2, Math.min(ARENA_RIGHT - def.width / 2, fighter.x));
    return;
  }

  // Stun states: pushed back, no control.
  if (fighter.state === 'hit' || fighter.state === 'blockstun') {
    fighter.stateT -= dt;
    fighter.x += fighter.vx * dt;
    fighter.vx *= 0.86;
    fighter.x = Math.max(ARENA_LEFT + def.width / 2, Math.min(ARENA_RIGHT - def.width / 2, fighter.x));
    if (fighter.stateT <= 0) {
      fighter.state = 'idle';
      fighter.vx = 0;
    }
    return;
  }

  // Grounded, in control: face the opponent, walk, jump, crouch, block, attack.
  if (fighter.onGround) {
    fighter.facing = foe.x >= fighter.x ? 1 : -1;
  }
  const awayHeld = (fighter.facing === 1 && input.left) || (fighter.facing === -1 && input.right);
  const towardHeld = (fighter.facing === 1 && input.right) || (fighter.facing === -1 && input.left);

  if (input.jump && fighter.onGround) {
    fighter.vy = -def.jumpVelocity;
    fighter.onGround = false;
    fighter.state = 'jump';
    event(match, 'jump', { x: fighter.x, y: fighter.y });
  } else if (input.special && fighter.meter >= SPECIAL_COST && fighter.onGround) {
    startAttack(match, fighter, 'special');
  } else if (input.heavy && fighter.onGround) {
    startAttack(match, fighter, 'heavy');
  } else if (input.jab && fighter.onGround) {
    startAttack(match, fighter, 'jab');
  } else if (fighter.onGround) {
    if (input.crouch) {
      fighter.state = 'crouch';
      fighter.vx = 0;
    } else if (awayHeld) {
      fighter.state = 'block';
      fighter.vx = 0;
    } else if (towardHeld || input.left || input.right) {
      fighter.state = 'walk';
      const dir = input.left ? -1 : 1;
      fighter.vx = dir * def.walkSpeed;
      fighter.walkCycle += dt * 10;
    } else {
      fighter.state = 'idle';
      fighter.vx = 0;
    }
  }

  // Gravity and landing. A fighter can steer a little while airborne.
  if (!fighter.onGround) {
    if (input.left) fighter.vx = -def.walkSpeed * 0.6;
    else if (input.right) fighter.vx = def.walkSpeed * 0.6;
    fighter.vy += GRAVITY * dt;
    fighter.y += fighter.vy * dt;
    if (fighter.y >= FLOOR_Y) {
      fighter.y = FLOOR_Y;
      fighter.vy = 0;
      fighter.onGround = true;
      fighter.state = 'idle';
      event(match, 'land', { x: fighter.x, y: fighter.y });
    }
  }
  fighter.x += fighter.vx * dt;
  fighter.x = Math.max(ARENA_LEFT + def.width / 2, Math.min(ARENA_RIGHT - def.width / 2, fighter.x));

  // The two fighters cannot walk through each other.
  const minGap = (def.width + foe.def.width) / 2 - 6;
  const gap = Math.abs(fighter.x - foe.x);
  if (gap < minGap && fighter.y > FLOOR_Y - 90 && foe.y > FLOOR_Y - 90) {
    const push = (minGap - gap) / 2;
    const dir = fighter.x < foe.x ? -1 : 1;
    fighter.x += dir * push;
    foe.x -= dir * push;
    fighter.x = Math.max(ARENA_LEFT + def.width / 2, Math.min(ARENA_RIGHT - def.width / 2, fighter.x));
    foe.x = Math.max(ARENA_LEFT + foe.def.width / 2, Math.min(ARENA_RIGHT - foe.def.width / 2, foe.x));
  }
}

function endRoundByTime(match) {
  const [f1, f2] = match.fighters;
  match.phase = 'roundEnd';
  match.phaseT = 0;
  match.announce = 'TIME UP';
  match.announceT = 0;
  if (f1.hp === f2.hp) {
    match.roundWinner = null;
    event(match, 'timeup', { draw: true });
  } else {
    const winner = f1.hp > f2.hp ? f1 : f2;
    const loser = winner === f1 ? f2 : f1;
    winner.wins += 1;
    winner.state = 'win';
    winner.stateT = 99;
    loser.state = 'idle';
    match.roundWinner = winner;
    event(match, 'timeup', { draw: false });
  }
  event(match, 'bell', {});
}

function advancePhase(match, dt) {
  if (match.phase === 'intro') {
    match.phaseT += dt;
    if (match.phaseT >= 1.5) {
      match.phase = 'fight';
      match.announce = 'FIGHT!';
      match.announceT = 0;
      event(match, 'fight', {});
      event(match, 'bell', {});
    }
    return;
  }
  if (match.phase === 'roundEnd') {
    match.phaseT += dt;
    if (match.phaseT >= 2.4) {
      if (match.roundWinner && match.roundWinner.wins >= ROUNDS_TO_WIN) {
        match.phase = 'matchEnd';
        match.winner = match.roundWinner;
        match.announce = `${match.winner.def.name} WINS!`;
        match.announceT = 0;
        event(match, 'matchEnd', { winner: match.winner.def.id });
      } else {
        match.round += 1;
        match.phase = 'intro';
        match.phaseT = 0;
        match.roundWinner = null;
        match.announce = `ROUND ${match.round}`;
        match.announceT = 0;
        resetRoundPositions(match);
        event(match, 'round', { round: match.round });
      }
    }
  }
}

// Advance the whole match one fixed step. `inputs` is { p1, p2 } from input.js or ai.js.
// Hitstop freezes the fighters; KO slow motion runs the fight at half speed.
export function stepMatch(match, inputs, dt = STEP) {
  match.announceT += dt;
  if (match.comboT > 0) {
    match.comboT -= dt;
    if (match.comboT <= 0) {
      match.fighters[0].combo = 0;
      match.fighters[1].combo = 0;
    }
  }
  if (match.hitstop > 0) {
    match.hitstop -= 1;
    return;
  }
  if (match.slowmoT > 0) {
    match.slowmoT -= dt;
    match.slowTick = !match.slowTick;
    if (match.slowTick) {
      advancePhase(match, dt);
      return;
    }
  }
  match.shake *= 0.86;
  if (match.shake < 0.2) match.shake = 0;

  if (match.phase === 'fight') {
    match.timer -= dt;
    if (match.timer <= 0) {
      match.timer = 0;
      endRoundByTime(match);
      return;
    }
  }

  if (match.phase === 'intro' || match.phase === 'fight') {
    const [f1, f2] = match.fighters;
    // Nobody moves before the bell: the intro runs on neutral inputs.
    const liveInputs = match.phase === 'intro'
      ? { p1: neutralInput(), p2: neutralInput() }
      : inputs;
    stepFighter(match, f1, f2, liveInputs.p1, dt);
    stepFighter(match, f2, f1, liveInputs.p2, dt);
    for (const proj of match.projectiles) stepProjectile(match, proj, dt);
    match.projectiles = match.projectiles.filter((p) => !p.dead);
  }
  advancePhase(match, dt);
}

export function neutralInput() {
  return { left: false, right: false, jump: false, crouch: false, jab: false, heavy: false, special: false };
}
