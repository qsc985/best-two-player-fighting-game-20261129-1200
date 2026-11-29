// Ember Clash — everything the eye sees, drawn on one canvas at 960x540 and scaled to
// the window. The sunset dojo (gradient sky, low sun, mountain silhouettes, wooden stage,
// flickering torches and lanterns), two fighters drawn as original vector figures whose
// pose follows their combat state, and the HUD: health bars with a draining ghost, round
// pips, the timer, meter bars, combo calls and the big centre announcements.
import { ARENA_LEFT, ARENA_RIGHT, FLOOR_Y, MAX_HP, MAX_METER, VIEW_HEIGHT, VIEW_WIDTH } from './config.js';
import { drawFx } from './fx.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_OVER = 'over';

const FONT = 'system-ui, -apple-system, "Segoe UI", sans-serif';

export function createRenderer(canvas) {
  const ctx = canvas.getContext('2d');
  const state = { width: VIEW_WIDTH, height: VIEW_HEIGHT, scale: 1 };

  function fit() {
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    const scale = Math.min(window.innerWidth / VIEW_WIDTH, window.innerHeight / VIEW_HEIGHT);
    canvas.width = Math.floor(VIEW_WIDTH * scale * dpr);
    canvas.height = Math.floor(VIEW_HEIGHT * scale * dpr);
    canvas.style.width = `${Math.floor(VIEW_WIDTH * scale)}px`;
    canvas.style.height = `${Math.floor(VIEW_HEIGHT * scale)}px`;
    state.scale = (VIEW_WIDTH * scale * dpr) / VIEW_WIDTH;
  }
  fit();
  window.addEventListener('resize', fit);

  function drawBackground(t) {
    // Sunset sky.
    const sky = ctx.createLinearGradient(0, 0, 0, FLOOR_Y);
    sky.addColorStop(0, '#2b1a4e');
    sky.addColorStop(0.45, '#7a2d5e');
    sky.addColorStop(0.75, '#e2603a');
    sky.addColorStop(1, '#ffb347');
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, VIEW_WIDTH, FLOOR_Y + 4);

    // Low sun with a warm halo.
    const sunX = 480;
    const sunY = 330;
    const halo = ctx.createRadialGradient(sunX, sunY, 10, sunX, sunY, 150);
    halo.addColorStop(0, 'rgba(255, 214, 120, 0.9)');
    halo.addColorStop(1, 'rgba(255, 214, 120, 0)');
    ctx.fillStyle = halo;
    ctx.fillRect(sunX - 150, sunY - 150, 300, 300);
    ctx.fillStyle = '#ffd97a';
    ctx.beginPath();
    ctx.arc(sunX, sunY, 52, 0, Math.PI * 2);
    ctx.fill();

    // Mountain silhouettes, two layers.
    ctx.fillStyle = '#4a2358';
    ctx.beginPath();
    ctx.moveTo(0, FLOOR_Y);
    ctx.lineTo(0, 340); ctx.lineTo(150, 250); ctx.lineTo(300, 350); ctx.lineTo(430, 270);
    ctx.lineTo(600, 360); ctx.lineTo(760, 260); ctx.lineTo(960, 350); ctx.lineTo(960, FLOOR_Y);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#33173f';
    ctx.beginPath();
    ctx.moveTo(0, FLOOR_Y);
    ctx.lineTo(0, 400); ctx.lineTo(220, 330); ctx.lineTo(420, 410); ctx.lineTo(640, 330);
    ctx.lineTo(820, 400); ctx.lineTo(960, 360); ctx.lineTo(960, FLOOR_Y);
    ctx.closePath();
    ctx.fill();

    // Dojo pillars and hanging lanterns.
    for (const x of [70, 890]) {
      ctx.fillStyle = '#3a1f2b';
      ctx.fillRect(x - 14, 150, 28, FLOOR_Y - 150);
      ctx.fillStyle = '#5c2f3d';
      ctx.fillRect(x - 20, 140, 40, 14);
      ctx.fillRect(x - 20, FLOOR_Y - 10, 40, 10);
    }
    for (const [x, sway] of [[170, 0], [790, 1]]) {
      const swing = Math.sin(t * 1.2 + sway * 2) * 4;
      ctx.strokeStyle = '#2a1520';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x + swing, 58);
      ctx.stroke();
      const flicker = 0.85 + Math.sin(t * 7 + x) * 0.15;
      ctx.fillStyle = `rgba(255, 190, 90, ${0.25 * flicker})`;
      ctx.beginPath();
      ctx.arc(x + swing, 78, 26, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#ff5d3a';
      ctx.beginPath();
      ctx.ellipse(x + swing, 78, 13, 18, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#ffd97a';
      ctx.fillRect(x + swing - 13, 70, 26, 5);
      ctx.fillRect(x + swing - 13, 82, 26, 5);
    }

    // Wooden stage.
    const wood = ctx.createLinearGradient(0, FLOOR_Y, 0, VIEW_HEIGHT);
    wood.addColorStop(0, '#7a4a2b');
    wood.addColorStop(1, '#4a2a16');
    ctx.fillStyle = wood;
    ctx.fillRect(0, FLOOR_Y, VIEW_WIDTH, VIEW_HEIGHT - FLOOR_Y);
    ctx.fillStyle = '#8d5a33';
    ctx.fillRect(0, FLOOR_Y, VIEW_WIDTH, 8);
    ctx.strokeStyle = 'rgba(0,0,0,0.25)';
    ctx.lineWidth = 2;
    for (let x = 60; x < VIEW_WIDTH; x += 120) {
      ctx.beginPath();
      ctx.moveTo(x, FLOOR_Y + 8);
      ctx.lineTo(x, VIEW_HEIGHT);
      ctx.stroke();
    }
    // Torches at the stage corners.
    for (const x of [ARENA_LEFT + 6, ARENA_RIGHT - 6]) {
      ctx.fillStyle = '#2a1520';
      ctx.fillRect(x - 3, FLOOR_Y - 34, 6, 34);
      const flame = 0.8 + Math.sin(t * 9 + x) * 0.2;
      ctx.fillStyle = `rgba(255, 150, 50, ${0.5 * flame})`;
      ctx.beginPath();
      ctx.arc(x, FLOOR_Y - 44, 16 * flame, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#ffb347';
      ctx.beginPath();
      ctx.ellipse(x, FLOOR_Y - 46, 5, 10 + 3 * flame, 0, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // ---- fighter drawing -------------------------------------------------------
  // Figures are drawn facing right in local space, then flipped by `facing`. Poses come
  // from the combat state: attack progress stretches the striking limb, hit leans the
  // body back, crouch squashes it, KO lays it flat.
  function limb(x1, y1, x2, y2, width, color) {
    ctx.strokeStyle = color;
    ctx.lineWidth = width;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(x1, y1);
    ctx.lineTo(x2, y2);
    ctx.stroke();
  }

  function drawFighter(f, t) {
    const def = f.def;
    const isEmber = def.id === 'ember';
    const crouched = (f.state === 'crouch' || f.state === 'blockstun') && f.onGround;
    const h = crouched ? def.crouchHeight : def.height;
    const bob = f.state === 'idle' ? Math.sin(t * 2.4 + (isEmber ? 0 : 2)) * 2 : 0;
    const lean = f.state === 'hit' ? -0.28 : f.state === 'block' || f.state === 'blockstun' ? 0.12 : f.state === 'walk' ? 0.08 : 0;
    const crouchScale = crouched ? 0.72 : 1;

    ctx.save();
    ctx.translate(f.x, f.y);
    // Ground shadow.
    const airH = Math.max(0, FLOOR_Y - f.y);
    ctx.fillStyle = `rgba(0,0,0,${0.35 - Math.min(0.25, airH / 600)})`;
    ctx.beginPath();
    ctx.ellipse(0, 4, 34 - Math.min(16, airH / 12), 6, 0, 0, Math.PI * 2);
    ctx.fill();

    if (f.state === 'ko') {
      ctx.scale(f.facing, 1);
      ctx.fillStyle = def.dark;
      ctx.beginPath();
      ctx.ellipse(-6, -8, 46, 13, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = def.color;
      ctx.beginPath();
      ctx.arc(-52, -10, 13, 0, Math.PI * 2);
      ctx.fill();
      if (isEmber) {
        ctx.fillStyle = def.color;
        ctx.beginPath();
        ctx.moveTo(-58, -20); ctx.lineTo(-50, -32); ctx.lineTo(-46, -18);
        ctx.closePath();
        ctx.fill();
      }
      // Dizzy stars.
      ctx.fillStyle = '#ffe066';
      for (let i = 0; i < 3; i += 1) {
        const a = t * 2 + (i * Math.PI * 2) / 3;
        ctx.beginPath();
        ctx.arc(-52 + Math.cos(a) * 22, -34 + Math.sin(a) * 6, 3, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
      return;
    }

    ctx.scale(f.facing, 1);
    ctx.translate(0, bob);
    ctx.rotate(lean);
    ctx.scale(1, crouchScale);

    const top = -h;
    const hipY = -h * 0.48;
    const shoulderY = top + h * 0.22;

    // Tail (Ember) sways behind the body.
    if (isEmber) {
      const wag = Math.sin(t * 3.2) * 6;
      ctx.strokeStyle = def.color;
      ctx.lineWidth = 13;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(-14, hipY + 6);
      ctx.quadraticCurveTo(-38, hipY - 6 + wag, -34, hipY - 34 + wag);
      ctx.stroke();
      ctx.strokeStyle = def.light;
      ctx.lineWidth = 7;
      ctx.beginPath();
      ctx.moveTo(-30, hipY - 26 + wag);
      ctx.quadraticCurveTo(-36, hipY - 32 + wag, -34, hipY - 34 + wag);
      ctx.stroke();
    }

    // Legs: walk cycle, crouch bend, jump tuck.
    const step = f.state === 'walk' ? Math.sin(f.walkCycle) * 12 : 0;
    const legSpread = f.state === 'crouch' ? 16 : 10;
    if (f.state === 'jump') {
      limb(-4, hipY, -16, hipY + 26, 9, def.dark);
      limb(6, hipY, 18, hipY + 22, 9, def.dark);
    } else {
      limb(-4, hipY, -legSpread + step, 0, 10, def.dark);
      limb(6, hipY, legSpread - step, 0, 10, def.dark);
    }

    // Torso.
    const torsoW = isEmber ? 26 : 36;
    ctx.fillStyle = def.color;
    ctx.beginPath();
    ctx.roundRect(-torsoW / 2, top + h * 0.16, torsoW, h * 0.38, 9);
    ctx.fill();
    // Belly / chest plate.
    ctx.fillStyle = isEmber ? def.light : def.dark;
    ctx.beginPath();
    ctx.roundRect(-torsoW / 2 + 4, top + h * 0.24, torsoW - 8, h * 0.24, 7);
    ctx.fill();
    // Belt.
    ctx.fillStyle = '#2a1520';
    ctx.fillRect(-torsoW / 2, hipY - 4, torsoW, 7);

    // Head.
    const headY = top + 8;
    ctx.fillStyle = def.color;
    ctx.beginPath();
    ctx.arc(6, headY, 15, 0, Math.PI * 2);
    ctx.fill();
    if (isEmber) {
      // Fox ears.
      ctx.fillStyle = def.color;
      ctx.beginPath();
      ctx.moveTo(-4, headY - 10); ctx.lineTo(0, headY - 28); ctx.lineTo(8, headY - 12);
      ctx.closePath();
      ctx.fill();
      ctx.beginPath();
      ctx.moveTo(10, headY - 12); ctx.lineTo(18, headY - 26); ctx.lineTo(20, headY - 8);
      ctx.closePath();
      ctx.fill();
      // Headband tails.
      ctx.strokeStyle = def.accent;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(-6, headY - 4);
      ctx.quadraticCurveTo(-18, headY + Math.sin(t * 3) * 3, -14, headY + 14);
      ctx.stroke();
    } else {
      // Stone brow and shoulders.
      ctx.fillStyle = def.dark;
      ctx.fillRect(-6, headY - 14, 26, 7);
      ctx.fillStyle = def.light;
      ctx.beginPath();
      ctx.arc(-10, shoulderY + 2, 12, 0, Math.PI * 2);
      ctx.arc(22, shoulderY + 2, 12, 0, Math.PI * 2);
      ctx.fill();
      // Cracks.
      ctx.strokeStyle = 'rgba(0,0,0,0.35)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(-8, top + h * 0.2); ctx.lineTo(-2, top + h * 0.3); ctx.lineTo(-8, top + h * 0.38);
      ctx.stroke();
    }
    // Eyes: determined, glowing white while charging a special.
    const glow = f.state === 'special' ? '#ffffff' : def.accent;
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(12, headY - 2, 3, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#1a0f14';
    ctx.beginPath();
    ctx.arc(13, headY - 2, 1.4, 0, Math.PI * 2);
    ctx.fill();

    // Arms: pose by state. Attack progress stretches the striking arm forward.
    let frontArm = [14, shoulderY + 6, 30, shoulderY + 14];
    let backArm = [-8, shoulderY + 6, -20, shoulderY + 20];
    if (f.state === 'jab' || f.state === 'heavy' || f.state === 'special') {
      const move = f.attack;
      const total = move.startup + move.active + move.recovery;
      const elapsed = total - f.stateT * 60;
      const reach = Math.min(1, elapsed / Math.max(1, move.startup));
      const retract = elapsed > move.startup + move.active
        ? 1 - (elapsed - move.startup - move.active) / move.recovery
        : 1;
      const ext = reach * retract;
      if (f.state === 'heavy') {
        // Heavy is a lunging kick for Ember, a slam for Terra.
        frontArm = [14, shoulderY + 6, 30 + 44 * ext, shoulderY + 26];
        backArm = [-8, shoulderY + 6, -16, shoulderY + 26];
      } else if (f.state === 'special') {
        frontArm = [14, shoulderY + 6, 30 + 26 * ext, shoulderY + 2];
        backArm = [-8, shoulderY + 6, 6 + 26 * ext, shoulderY + 12];
        // Charging glow between the hands.
        const glowR = 6 + 8 * ext;
        const g = ctx.createRadialGradient(34 + 20 * ext, shoulderY + 6, 1, 34 + 20 * ext, shoulderY + 6, glowR * 2);
        g.addColorStop(0, isEmber ? 'rgba(255,180,80,0.95)' : 'rgba(140,240,228,0.95)');
        g.addColorStop(1, 'rgba(255,120,40,0)');
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.arc(34 + 20 * ext, shoulderY + 6, glowR * 2, 0, Math.PI * 2);
        ctx.fill();
      } else {
        frontArm = [14, shoulderY + 6, 30 + 30 * ext, shoulderY + 8];
      }
    } else if (f.state === 'block' || f.state === 'blockstun') {
      frontArm = [14, shoulderY + 6, 26, shoulderY + 2];
      backArm = [-8, shoulderY + 6, 20, shoulderY + 12];
    } else if (f.state === 'hit') {
      frontArm = [14, shoulderY + 6, 4, shoulderY - 14];
      backArm = [-8, shoulderY + 6, -18, shoulderY - 8];
    } else if (f.state === 'win') {
      frontArm = [14, shoulderY + 6, 22, shoulderY - 34];
      backArm = [-8, shoulderY + 6, -20, shoulderY + 20];
    } else if (f.state === 'crouch') {
      frontArm = [14, shoulderY + 6, 28, shoulderY + 22];
      backArm = [-8, shoulderY + 6, -18, shoulderY + 24];
    }
    const fistR = isEmber ? 7 : 10;
    limb(backArm[0], backArm[1], backArm[2], backArm[3], 8, def.dark);
    limb(frontArm[0], frontArm[1], frontArm[2], frontArm[3], 9, def.color);
    ctx.fillStyle = isEmber ? def.light : def.accent;
    ctx.beginPath();
    ctx.arc(frontArm[2], frontArm[3], fistR, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.arc(backArm[2], backArm[3], fistR - 1, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  function drawProjectiles(match) {
    for (const p of match.projectiles) {
      if (p.kind === 'fireball') {
        const g = ctx.createRadialGradient(p.x, p.y, 1, p.x, p.y, 26);
        g.addColorStop(0, 'rgba(255, 240, 160, 0.95)');
        g.addColorStop(0.4, 'rgba(255, 140, 50, 0.85)');
        g.addColorStop(1, 'rgba(255, 80, 20, 0)');
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.arc(p.x, p.y, 26, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#fff3c4';
        ctx.beginPath();
        ctx.arc(p.x, p.y, 9, 0, Math.PI * 2);
        ctx.fill();
      } else {
        ctx.fillStyle = '#8ff0e4';
        ctx.beginPath();
        ctx.ellipse(p.x, p.y, 18, 12, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#4ecdc4';
        ctx.beginPath();
        ctx.ellipse(p.x, p.y + 4, 22, 8, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#e8f6f3';
        ctx.beginPath();
        ctx.arc(p.x, p.y - 4, 6, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }

  function drawBar(x, y, width, height, fraction, ghostFraction, color, flip) {
    ctx.fillStyle = 'rgba(10, 8, 18, 0.85)';
    ctx.fillRect(x - 2, y - 2, width + 4, height + 4);
    ctx.fillStyle = '#3d2b3d';
    ctx.fillRect(x, y, width, height);
    const ghostW = width * Math.max(0, Math.min(1, ghostFraction));
    const fillW = width * Math.max(0, Math.min(1, fraction));
    ctx.fillStyle = '#f5f0e6';
    if (flip) ctx.fillRect(x + width - ghostW, y, ghostW, height);
    else ctx.fillRect(x, y, ghostW, height);
    const grad = ctx.createLinearGradient(x, y, x, y + height);
    grad.addColorStop(0, color);
    grad.addColorStop(1, '#ffdf6b');
    ctx.fillStyle = grad;
    if (flip) ctx.fillRect(x + width - fillW, y, fillW, height);
    else ctx.fillRect(x, y, fillW, height);
  }

  function drawHud(match) {
    const [f1, f2] = match.fighters;
    const barW = 380;
    const barH = 20;
    const y = 22;

    // Health bars drain toward the centre; the pale ghost lags behind the damage.
    drawBar(28, y, barW, barH, f1.hp / MAX_HP, (f1.ghostHp ?? f1.hp) / MAX_HP, '#ff5d3a', false);
    drawBar(VIEW_WIDTH - 28 - barW, y, barW, barH, f2.hp / MAX_HP, (f2.ghostHp ?? f2.hp) / MAX_HP, '#4ecdc4', true);

    ctx.font = `bold 17px ${FONT}`;
    ctx.textAlign = 'left';
    ctx.fillStyle = '#fff';
    ctx.shadowColor = 'rgba(0,0,0,0.8)';
    ctx.shadowBlur = 4;
    ctx.fillText(f1.def.name, 30, y - 6);
    ctx.textAlign = 'right';
    ctx.fillText(f2.def.name, VIEW_WIDTH - 30, y - 6);
    ctx.shadowBlur = 0;

    // Round pips.
    for (let i = 0; i < 2; i += 1) {
      ctx.fillStyle = i < f1.wins ? '#ffe066' : 'rgba(255,255,255,0.25)';
      ctx.beginPath();
      ctx.arc(44 + i * 22, y + barH + 14, 7, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = i < f2.wins ? '#ffe066' : 'rgba(255,255,255,0.25)';
      ctx.beginPath();
      ctx.arc(VIEW_WIDTH - 44 - i * 22, y + barH + 14, 7, 0, Math.PI * 2);
      ctx.fill();
    }

    // Timer in a hexagon.
    const cx = VIEW_WIDTH / 2;
    ctx.fillStyle = 'rgba(10, 8, 18, 0.9)';
    ctx.beginPath();
    for (let i = 0; i < 6; i += 1) {
      const a = (Math.PI / 3) * i - Math.PI / 6;
      const px = cx + Math.cos(a) * 30;
      const py = y + barH / 2 + Math.sin(a) * 30;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = match.timer <= 10 ? '#ff5d3a' : '#ffe066';
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.font = `bold 26px ${FONT}`;
    ctx.textAlign = 'center';
    ctx.fillStyle = match.timer <= 10 ? '#ff8a70' : '#fff';
    ctx.fillText(String(Math.ceil(match.timer)), cx, y + barH / 2 + 9);

    // Meter bars under the health bars.
    const meterY = y + barH + 26;
    const meters = [[f1, 28, false], [f2, VIEW_WIDTH - 28 - 220, true]];
    for (const [f, x, flip] of meters) {
      ctx.fillStyle = 'rgba(10, 8, 18, 0.85)';
      ctx.fillRect(x - 1, meterY - 1, 222, 10);
      ctx.fillStyle = '#3d2b3d';
      ctx.fillRect(x, meterY, 220, 8);
      const mw = 220 * (f.meter / MAX_METER);
      ctx.fillStyle = f.meter >= 50 ? '#ffe066' : '#c9a227';
      if (flip) ctx.fillRect(x + 220 - mw, meterY, mw, 8);
      else ctx.fillRect(x, meterY, mw, 8);
    }
    ctx.font = `bold 11px ${FONT}`;
    ctx.textAlign = 'left';
    ctx.fillStyle = 'rgba(255,255,255,0.75)';
    ctx.fillText('METER — F+G / K+L for special', 28, meterY + 22);
    ctx.textAlign = 'right';
    ctx.fillText('METER — F+G / K+L for special', VIEW_WIDTH - 28, meterY + 22);

    // Combo callout.
    for (const [f, side] of [[f1, 1], [f2, -1]]) {
      if (f.combo >= 2) {
        ctx.font = `bold 30px ${FONT}`;
        ctx.textAlign = side === 1 ? 'left' : 'right';
        ctx.fillStyle = '#ffe066';
        ctx.shadowColor = 'rgba(0,0,0,0.8)';
        ctx.shadowBlur = 6;
        ctx.fillText(`${f.combo} HITS!`, side === 1 ? 34 : VIEW_WIDTH - 34, 150);
        ctx.shadowBlur = 0;
      }
    }
  }

  function drawAnnouncement(match) {
    if (!match.announce || match.announceT > 1.6) return;
    const pop = match.announceT < 0.18 ? match.announceT / 0.18 : 1;
    const fade = match.announceT > 1.2 ? Math.max(0, 1 - (match.announceT - 1.2) / 0.4) : 1;
    ctx.save();
    ctx.globalAlpha = fade;
    ctx.translate(VIEW_WIDTH / 2, 210);
    ctx.scale(pop, pop);
    ctx.font = `bold 64px ${FONT}`;
    ctx.textAlign = 'center';
    ctx.lineWidth = 10;
    ctx.strokeStyle = 'rgba(20, 8, 20, 0.85)';
    ctx.strokeText(match.announce, 0, 0);
    const grad = ctx.createLinearGradient(0, -50, 0, 10);
    grad.addColorStop(0, '#ffe066');
    grad.addColorStop(1, '#ff7a2f');
    ctx.fillStyle = match.announce === 'K.O.!' ? '#ff3b30' : grad;
    ctx.fillText(match.announce, 0, 0);
    ctx.restore();
  }

  function drawTitle(t, muted) {
    ctx.fillStyle = 'rgba(16, 8, 24, 0.62)';
    ctx.fillRect(0, 0, VIEW_WIDTH, VIEW_HEIGHT);
    ctx.textAlign = 'center';
    const glowPulse = 0.7 + Math.sin(t * 2) * 0.3;
    ctx.font = `bold 84px ${FONT}`;
    ctx.lineWidth = 12;
    ctx.strokeStyle = 'rgba(20, 8, 20, 0.9)';
    ctx.strokeText('EMBER CLASH', VIEW_WIDTH / 2, 130);
    const titleGrad = ctx.createLinearGradient(0, 60, 0, 140);
    titleGrad.addColorStop(0, '#ffe066');
    titleGrad.addColorStop(0.5, '#ff7a2f');
    titleGrad.addColorStop(1, '#ff5d8f');
    ctx.fillStyle = titleGrad;
    ctx.fillText('EMBER CLASH', VIEW_WIDTH / 2, 130);
    ctx.font = `bold 22px ${FONT}`;
    ctx.fillStyle = `rgba(255, 255, 255, ${glowPulse})`;
    ctx.fillText('A TWO-PLAYER FIGHTING GAME  ·  BEST OF 3  ·  60-SECOND ROUNDS', VIEW_WIDTH / 2, 168);

    ctx.font = `bold 26px ${FONT}`;
    ctx.fillStyle = '#ffb347';
    ctx.fillText('EMBER — the Fox Spark', 250, 300);
    ctx.fillStyle = '#8ff0e4';
    ctx.fillText('TERRA — the Stone Warden', 710, 300);
    ctx.font = `15px ${FONT}`;
    ctx.fillStyle = 'rgba(255,255,255,0.8)';
    ctx.fillText('Fast · Foxfire Bolt', 250, 326);
    ctx.fillText('Heavy · Quake Wave', 710, 326);

    ctx.font = `bold 18px ${FONT}`;
    ctx.fillStyle = '#fff';
    ctx.fillText('HOW TO FIGHT', VIEW_WIDTH / 2, 380);
    ctx.font = `16px ${FONT}`;
    ctx.fillStyle = 'rgba(255,255,255,0.9)';
    ctx.fillText('P1  A/D move · W jump · S crouch · F jab · G heavy · F+G special · hold away to block', VIEW_WIDTH / 2, 408);
    ctx.fillText('P2  ←/→ move · ↑ jump · ↓ crouch · K jab · L heavy · K+L special · hold away to block', VIEW_WIDTH / 2, 432);
    ctx.fillText('P pause · R rematch · M music', VIEW_WIDTH / 2, 456);
    ctx.font = `bold 20px ${FONT}`;
    ctx.fillStyle = `rgba(255, 224, 102, ${glowPulse})`;
    ctx.fillText('PRESS ENTER OR CLICK TO FIGHT', VIEW_WIDTH / 2, 505);
    if (muted) {
      ctx.font = `14px ${FONT}`;
      ctx.fillStyle = 'rgba(255,255,255,0.6)';
      ctx.fillText('music off (M)', VIEW_WIDTH / 2, 528);
    }
  }

  function drawPause() {
    ctx.fillStyle = 'rgba(10, 6, 16, 0.7)';
    ctx.fillRect(0, 0, VIEW_WIDTH, VIEW_HEIGHT);
    ctx.textAlign = 'center';
    ctx.font = `bold 52px ${FONT}`;
    ctx.fillStyle = '#fff';
    ctx.fillText('PAUSED', VIEW_WIDTH / 2, 240);
    ctx.font = `18px ${FONT}`;
    ctx.fillStyle = 'rgba(255,255,255,0.85)';
    ctx.fillText('P1  A/D · W · S · F jab · G heavy · F+G special', VIEW_WIDTH / 2, 290);
    ctx.fillText('P2  ←/→ · ↑ · ↓ · K jab · L heavy · K+L special', VIEW_WIDTH / 2, 318);
    ctx.fillText('P or Esc to resume · R to rematch', VIEW_WIDTH / 2, 352);
  }

  function drawWinner(match) {
    const winner = match.winner;
    if (!winner) return;
    ctx.fillStyle = 'rgba(16, 8, 24, 0.55)';
    ctx.fillRect(0, 0, VIEW_WIDTH, VIEW_HEIGHT);
    ctx.textAlign = 'center';
    ctx.font = `bold 72px ${FONT}`;
    ctx.lineWidth = 12;
    ctx.strokeStyle = 'rgba(20, 8, 20, 0.9)';
    ctx.strokeText(`${winner.def.name} WINS!`, VIEW_WIDTH / 2, 220);
    ctx.fillStyle = winner.def.color;
    ctx.fillText(`${winner.def.name} WINS!`, VIEW_WIDTH / 2, 220);
    ctx.font = `bold 24px ${FONT}`;
    ctx.fillStyle = '#fff';
    const [f1, f2] = match.fighters;
    ctx.fillText(`${f1.def.name} ${f1.wins} — ${f2.wins} ${f2.def.name}`, VIEW_WIDTH / 2, 268);
    ctx.font = `20px ${FONT}`;
    ctx.fillStyle = 'rgba(255,255,255,0.9)';
    ctx.fillText('Press R for a rematch · Enter for the title screen', VIEW_WIDTH / 2, 320);
  }

  function draw(match, fx, screen, paused, t, muted) {
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.scale(state.scale, state.scale);
    const shake = match.shake || 0;
    const sx = shake > 0 ? (Math.random() - 0.5) * shake : 0;
    const sy = shake > 0 ? (Math.random() - 0.5) * shake : 0;
    ctx.translate(sx, sy);

    drawBackground(t);
    for (const e of fx.embers) {
      ctx.globalAlpha = Math.max(0, e.life / e.maxLife) * 0.8;
      ctx.fillStyle = e.hue;
      ctx.beginPath();
      ctx.arc(e.x, e.y, e.size, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;

    if (screen === SCREEN_TITLE) {
      for (const f of match.fighters) drawFighter(f, t);
      drawTitle(t, muted);
    } else {
      drawProjectiles(match);
      for (const f of match.fighters) drawFighter(f, t);
      drawFx(ctx, fx);
      drawHud(match);
      drawAnnouncement(match);
      if (screen === SCREEN_OVER) drawWinner(match);
      if (paused) drawPause();
    }
  }

  return { draw };
}
