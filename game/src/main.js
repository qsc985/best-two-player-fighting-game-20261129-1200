// Ember Clash — boot and the one loop. Input is read once per frame, the match advances
// in fixed 1/60 s steps, and the renderer paints what is there. Screens: title, play
// (with a pause overlay) and the winner screen. ?shot=start|play|ko|end stages that
// scene instead of running the loop, paints it twice and sets window.__shotReady.
import { MAX_HP, STEP } from './config.js';
import { createMatch, neutralInput, stepMatch } from './combat.js';
import { ACTION_CONFIRM, ACTION_MUTE, ACTION_PAUSE, ACTION_REMATCH, createInput } from './input.js';
import { createAudio } from './audio.js';
import { createRenderer, SCREEN_OVER, SCREEN_PLAY, SCREEN_TITLE } from './render.js';
import { applyFxEvent, createFx, spawnFireballTrail, updateFx } from './fx.js';
import { createAI } from './ai.js';
import { stageShot } from './shots.js';

const MAX_FRAME = 0.25;

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');

const canvas = document.getElementById('game');
const status = document.getElementById('status');
const renderer = createRenderer(canvas);
const audio = createAudio();

function runShot(name) {
  const scene = stageShot(name);
  let painted = 0;
  function paint() {
    renderer.draw(scene.match, scene.fx, scene.screen, false, 1.2, false);
    painted += 1;
    if (painted < 2) requestAnimationFrame(paint);
    else window.__shotReady = true;
  }
  requestAnimationFrame(paint);
}

function runGame() {
  const input = createInput(canvas);
  const fx = createFx();
  let screen = SCREEN_TITLE;
  let match = createMatch();
  let paused = false;
  let muted = false;
  let accumulator = 0;
  let last = performance.now();
  let elapsed = 0;
  // Attract mode: after 12 idle seconds the title runs a demo bout behind the menu.
  const demoAi1 = createAI(555);
  const demoAi2 = createAI(777);
  let titleIdle = 0;

  function announce(message) {
    status.textContent = message;
  }

  function startMatch() {
    match = createMatch();
    screen = SCREEN_PLAY;
    paused = false;
    titleIdle = 0;
    audio.unlock();
    audio.startMusic();
    announce('Round 1. Ember versus Terra. Fight!');
  }

  function backToTitle() {
    match = createMatch();
    screen = SCREEN_TITLE;
    paused = false;
    announce('Ember Clash. Press Enter or click to fight.');
  }

  // One combat event becomes sound and particles.
  function handleEvent(ev) {
    switch (ev.type) {
      case 'hit':
        audio.punch(ev.heavy ? 1 : 0.7);
        break;
      case 'block':
        audio.blockHit();
        break;
      case 'whiff':
        audio.whiff();
        break;
      case 'jump':
        audio.jump();
        break;
      case 'land':
        audio.land();
        break;
      case 'special':
        audio.specialCast();
        break;
      case 'ko':
        audio.koBoom();
        break;
      case 'bell':
      case 'fight':
      case 'round':
      case 'timeup':
        audio.bell();
        break;
      case 'matchEnd':
        audio.bell();
        break;
      default:
        break;
    }
    applyFxEvent(fx, ev);
  }

  function handleActions() {
    const actions = input.takeActions();
    if (actions & ACTION_MUTE) {
      muted = !audio.toggleMusic();
      announce(muted ? 'Music off.' : 'Music on.');
    }
    if (actions & ACTION_REMATCH && (screen === SCREEN_PLAY || screen === SCREEN_OVER)) {
      audio.click();
      startMatch();
      return;
    }
    if (actions & ACTION_CONFIRM) {
      audio.unlock();
      if (screen === SCREEN_TITLE) {
        audio.click();
        startMatch();
      } else if (screen === SCREEN_OVER) {
        audio.click();
        backToTitle();
      } else if (paused) {
        paused = false;
        announce('Playing.');
      }
      return;
    }
    if (actions & ACTION_PAUSE && screen === SCREEN_PLAY) {
      paused = !paused;
      announce(paused ? 'Paused.' : 'Playing.');
    }
  }

  function step() {
    if (screen === SCREEN_TITLE) {
      if (titleIdle > 12) {
        // Demo bout behind the title: the autopilot fights both sides until a key
        // press starts a fresh match, so the demo never leaks into a real game.
        if (match.phase === 'matchEnd') match = createMatch();
        stepMatch(match, {
          p1: demoAi1(match, match.fighters[0], match.fighters[1]),
          p2: demoAi2(match, match.fighters[1], match.fighters[0]),
        });
        for (const ev of match.events) applyFxEvent(fx, ev);
        match.events.length = 0;
      } else {
        // The fighters idle on the stage behind the title.
        stepMatch(match, { p1: neutralInput(), p2: neutralInput() });
      }
      return;
    }
    if (paused) return;
    const players = input.readPlayers();
    stepMatch(match, players);
    for (const ev of match.events) handleEvent(ev);
    match.events.length = 0;
    if (match.phase === 'matchEnd' && screen === SCREEN_PLAY) {
      screen = SCREEN_OVER;
      const winner = match.winner;
      announce(`${winner.def.name} wins the match, ${winner.wins} rounds to ${match.fighters.find((f) => f !== winner).wins}. Press R for a rematch.`);
    }
  }

  function frame(now) {
    requestAnimationFrame(frame);
    const dt = Math.min((now - last) / 1000, MAX_FRAME);
    last = now;
    elapsed += dt;
    handleActions();
    if (screen === SCREEN_TITLE) titleIdle += dt;
    else titleIdle = 0;
    if (!paused) {
      accumulator += dt;
      let steps = 0;
      while (accumulator >= STEP && steps < 5) {
        step();
        accumulator -= STEP;
        steps += 1;
      }
      if (steps === 5) accumulator = 0;
    }
    // Health-bar ghosts ease toward the real health.
    for (const f of match.fighters) {
      if (f.ghostHp === undefined) f.ghostHp = f.hp;
      if (f.ghostHp > f.hp) {
        f.ghostHp = Math.max(f.hp, f.ghostHp - 42 * dt);
      } else {
        f.ghostHp = f.hp;
      }
    }
    // Fireballs leave a trail of sparks.
    for (const p of match.projectiles) {
      if (p.kind === 'fireball') spawnFireballTrail(fx, p.x, p.y, '#ffb347');
    }
    updateFx(fx, dt);
    renderer.draw(match, fx, screen, paused, elapsed, muted);
  }

  document.addEventListener('visibilitychange', () => {
    if (document.hidden && screen === SCREEN_PLAY) {
      paused = true;
      announce('Paused.');
    }
  });

  announce('Ember Clash. Press Enter or click to fight.');
  requestAnimationFrame(frame);
}

if (shot) runShot(shot);
else runGame();
