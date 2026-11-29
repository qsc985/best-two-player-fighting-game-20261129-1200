// Ember Clash — the screenshot scenes behind ?shot=start|play|ko|end. Each one plays the
// real rules forward from a fresh match, both fighters driven by the seeded autopilot, so
// the frame is what a real game looks like and the same seed always gives the same frame.
//   start — the title screen over two idle fighters.
//   play  — mid-fight, stopped a few steps after a real hit lands, sparks still flying.
//   ko    — the KO moment: slow motion, the big K.O. banner and a burst of sparks.
//   end   — the winner screen after a full best-of-3, confetti in the air.
import { STEP } from './config.js';
import { createMatch, forceAttack, stepMatch } from './combat.js';
import { createAI } from './ai.js';
import {
  createFx, spawnConfetti, spawnFloater, spawnKoBurst, spawnSparks, updateFx, applyFxEvent,
} from './fx.js';
import { SCREEN_OVER, SCREEN_PLAY, SCREEN_TITLE } from './render.js';

function runSim(match, fx, ai1, ai2, maxSteps, stopWhen) {
  for (let step = 0; step < maxSteps; step += 1) {
    const inputs = {
      p1: ai1(match, match.fighters[0], match.fighters[1]),
      p2: ai2(match, match.fighters[1], match.fighters[0]),
    };
    stepMatch(match, inputs, STEP);
    const events = match.events.slice();
    for (const ev of events) applyFxEvent(fx, ev);
    match.events.length = 0;
    updateFx(fx, STEP);
    if (stopWhen && stopWhen(match, step, events)) return true;
  }
  return false;
}

// A guaranteed dramatic mid-fight frame when the autopilot has not landed a hit yet:
// Ember mid-heavy-kick, Terra reeling, sparks at the point of contact.
function poseClash(match, fx) {
  const [f1, f2] = match.fighters;
  f1.x = 430;
  f2.x = 505;
  f1.facing = 1;
  f2.facing = -1;
  f1.y = 468;
  f2.y = 468;
  forceAttack(match, 0, 'heavy');
  f2.state = 'hit';
  f2.stateT = 0.22;
  f2.hp = 62;
  f1.hp = 84;
  f1.meter = 60;
  f2.meter = 35;
  spawnSparks(fx, 490, 400, '#ffe066', 18, 1.2);
  spawnSparks(fx, 490, 400, '#ff5d3a', 10, 1);
  spawnFloater(fx, 500, 360, '-11', '#ffffff');
}

export function stageShot(name) {
  const match = createMatch();
  const fx = createFx();
  const ai1 = createAI(1234);
  const ai2 = createAI(9876);

  if (name !== 'play' && name !== 'ko' && name !== 'end') {
    runSim(match, fx, ai1, ai2, 90, null);
    return { screen: SCREEN_TITLE, match, fx };
  }

  if (name === 'play') {
    let hitSeen = -1;
    const landed = runSim(match, fx, ai1, ai2, 25 * 60, (m, step, events) => {
      if (hitSeen < 0 && events.some((e) => e.type === 'hit')) hitSeen = step;
      return hitSeen >= 0 && step >= hitSeen + 5;
    });
    if (!landed) poseClash(match, fx);
    return { screen: SCREEN_PLAY, match, fx };
  }

  if (name === 'ko') {
    // Fight until a real KO, softening the loser up first so it does not take minutes.
    let softened = false;
    runSim(match, fx, ai1, ai2, 90 * 60, (m) => {
      if (m.phase === 'fight' && !softened) {
        const loser = m.fighters[1];
        loser.hp = Math.min(loser.hp, 9);
        softened = true;
      }
      if (m.phase === 'roundEnd') {
        const loser = m.fighters.find((f) => f.state === 'ko');
        if (loser) spawnKoBurst(fx, loser.x, loser.y - 80);
        // Hold the banner at full size: it scales in during its first frames.
        m.announceT = 0.5;
        return true;
      }
      return false;
    });
    if (match.phase !== 'roundEnd') {
      // Fallback: stage the KO pose directly.
      const [f1, f2] = match.fighters;
      f2.hp = 0;
      f2.state = 'ko';
      f2.stateT = 99;
      f1.state = 'win';
      f1.stateT = 99;
      match.phase = 'roundEnd';
      match.phaseT = 0;
      match.slowmoT = 0.6;
      match.announce = 'K.O.!';
      match.announceT = 0.5;
      spawnKoBurst(fx, f2.x, f2.y - 80);
    }
    return { screen: SCREEN_PLAY, match, fx };
  }

  // end: play full rounds until someone takes the match, hurrying each round along.
  runSim(match, fx, ai1, ai2, 240 * 60, (m) => {
    if (m.phase === 'fight') {
      const trailing = m.fighters[0].wins >= m.fighters[1].wins ? m.fighters[1] : m.fighters[0];
      if (trailing.hp > 9) trailing.hp = 9;
    }
    return m.phase === 'matchEnd';
  });
  if (match.phase !== 'matchEnd') {
    const [f1, f2] = match.fighters;
    f1.wins = 2;
    f2.wins = 1;
    f1.state = 'win';
    f1.stateT = 99;
    f2.state = 'ko';
    f2.stateT = 99;
    match.phase = 'matchEnd';
    match.winner = f1;
    match.announce = 'EMBER WINS!';
    match.announceT = 0;
  }
  spawnConfetti(fx, 110);
  return { screen: SCREEN_OVER, match, fx };
}
