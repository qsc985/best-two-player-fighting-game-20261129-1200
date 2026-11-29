// Ember Clash — particles and floating text: hit sparks, dust, embers, confetti and the
// damage numbers that pop off a landed blow. Pure presentation: the combat engine only
// reports events, this module turns them into things the eye can follow.
export function createFx() {
  return {
    sparks: [],
    dust: [],
    embers: [],
    floaters: [],
    flash: 0,
  };
}

function rand(min, max) {
  return min + Math.random() * (max - min);
}

export function spawnSparks(fx, x, y, color, count = 14, power = 1) {
  for (let i = 0; i < count; i += 1) {
    const angle = Math.random() * Math.PI * 2;
    const speed = rand(90, 320) * power;
    fx.sparks.push({
      x, y,
      vx: Math.cos(angle) * speed,
      vy: Math.sin(angle) * speed - 60,
      life: rand(0.18, 0.4),
      maxLife: 0.4,
      color,
      size: rand(2, 5),
    });
  }
}

export function spawnBlockSparks(fx, x, y) {
  spawnSparks(fx, x, y, '#9fd8ff', 8, 0.6);
}

export function spawnDust(fx, x, y, count = 6) {
  for (let i = 0; i < count; i += 1) {
    fx.dust.push({
      x: x + rand(-14, 14), y: y - rand(0, 4),
      vx: rand(-50, 50), vy: rand(-70, -10),
      life: rand(0.3, 0.6), maxLife: 0.6, size: rand(4, 9),
    });
  }
}

export function spawnFireballTrail(fx, x, y, color) {
  fx.sparks.push({
    x: x + rand(-6, 6), y: y + rand(-8, 8),
    vx: rand(-30, 30), vy: rand(-20, 20),
    life: 0.22, maxLife: 0.22, color, size: rand(3, 6),
  });
}

export function spawnKoBurst(fx, x, y) {
  spawnSparks(fx, x, y, '#ffe066', 34, 1.8);
  spawnSparks(fx, x, y, '#ff7a2f', 22, 1.4);
  spawnSparks(fx, x, y, '#ffffff', 12, 1.1);
  fx.flash = 0.5;
}

export function spawnConfetti(fx, count = 90) {
  const colors = ['#ff7a2f', '#4ecdc4', '#ffe066', '#ff5d8f', '#8ff0e4', '#ffffff'];
  for (let i = 0; i < count; i += 1) {
    fx.sparks.push({
      x: rand(40, 920), y: rand(-40, 120),
      vx: rand(-40, 40), vy: rand(60, 190),
      life: rand(1.2, 2.4), maxLife: 2.4,
      color: colors[i % colors.length], size: rand(3, 6), confetti: true,
    });
  }
}

export function spawnFloater(fx, x, y, text, color) {
  fx.floaters.push({ x, y, text, color, life: 0.8, maxLife: 0.8 });
}

export function spawnEmber(fx) {
  fx.embers.push({
    x: rand(0, 960), y: 540 + rand(0, 40),
    vx: rand(-12, 12), vy: rand(-46, -18),
    life: rand(3, 6), maxLife: 6, size: rand(1.5, 3.5),
    hue: Math.random() < 0.7 ? '#ffb347' : '#ff5d8f',
  });
}

// Turn one combat event into the particles and floating text it deserves. The live game
// calls this for every event the match reports; the screenshot stager calls it too, so a
// staged frame shows exactly the effects a real hit makes.
export function applyFxEvent(fx, ev) {
  switch (ev.type) {
    case 'hit':
      spawnSparks(fx, ev.x, ev.y, ev.heavy ? '#ff5d3a' : '#ffe066', ev.heavy ? 20 : 13, ev.heavy ? 1.4 : 1);
      spawnFloater(fx, ev.x, ev.y - 30, `-${ev.damage}`, '#ffffff');
      break;
    case 'block':
      spawnBlockSparks(fx, ev.x, ev.y);
      spawnFloater(fx, ev.x, ev.y - 30, `-${ev.damage}`, '#9fd8ff');
      break;
    case 'land':
      spawnDust(fx, ev.x, ev.y, 5);
      break;
    case 'ko':
      spawnKoBurst(fx, ev.x, ev.y);
      break;
    case 'projectileClash':
      spawnSparks(fx, ev.x, ev.y, '#8ff0e4', 16, 1);
      break;
    case 'matchEnd':
      spawnConfetti(fx, 110);
      break;
    default:
      break;
  }
}

export function updateFx(fx, dt) {
  if (fx.flash > 0) fx.flash = Math.max(0, fx.flash - dt * 1.6);
  for (const list of [fx.sparks, fx.dust, fx.embers]) {
    for (const p of list) {
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.life -= dt;
      if (p.confetti) p.vx += Math.sin(p.life * 12) * 30 * dt;
      else p.vy += 500 * dt * (list === fx.sparks ? 1 : 0.15);
    }
  }
  fx.sparks = fx.sparks.filter((p) => p.life > 0);
  fx.dust = fx.dust.filter((p) => p.life > 0);
  fx.embers = fx.embers.filter((p) => p.life > 0);
  for (const f of fx.floaters) {
    f.y -= 55 * dt;
    f.life -= dt;
  }
  fx.floaters = fx.floaters.filter((f) => f.life > 0);
  if (fx.embers.length < 26 && Math.random() < 0.3) spawnEmber(fx);
}

export function drawFx(ctx, fx) {
  for (const p of fx.dust) {
    const alpha = Math.max(0, p.life / p.maxLife) * 0.4;
    ctx.fillStyle = `rgba(214, 196, 164, ${alpha})`;
    ctx.beginPath();
    ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
    ctx.fill();
  }
  for (const p of fx.sparks) {
    const alpha = Math.max(0, p.life / p.maxLife);
    ctx.globalAlpha = alpha;
    ctx.strokeStyle = p.color;
    ctx.lineWidth = p.size * 0.7;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(p.x - p.vx * 0.03, p.y - p.vy * 0.03);
    ctx.lineTo(p.x, p.y);
    ctx.stroke();
    if (p.confetti) {
      ctx.fillStyle = p.color;
      ctx.fillRect(p.x - p.size / 2, p.y - p.size / 2, p.size, p.size * 0.6);
    }
  }
  ctx.globalAlpha = 1;
  for (const f of fx.floaters) {
    const alpha = Math.max(0, f.life / f.maxLife);
    ctx.globalAlpha = alpha;
    ctx.font = 'bold 26px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.lineWidth = 4;
    ctx.strokeStyle = 'rgba(0,0,0,0.7)';
    ctx.strokeText(f.text, f.x, f.y);
    ctx.fillStyle = f.color;
    ctx.fillText(f.text, f.x, f.y);
  }
  ctx.globalAlpha = 1;
  if (fx.flash > 0) {
    ctx.fillStyle = `rgba(255, 255, 240, ${fx.flash * 0.55})`;
    ctx.fillRect(0, 0, 960, 540);
  }
}
