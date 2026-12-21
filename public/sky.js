import { normalizePhase, phaseToStopIndex, remainingStopSeconds, stopIndexToPhase } from "./orbit-loop.js";
import { randomStream } from "./random.js";

const TAU = Math.PI * 2;
const { sin, cos, PI } = Math;
const steps = 960;
const HALF = steps / 2;
const QUARTER = steps / 4;

function surface(width, height, scale = 1) {
  const canvas = document.createElement("canvas");
  canvas.width = Math.max(1, Math.round(width * scale));
  canvas.height = Math.max(1, Math.round(height * scale));
  const ctx = canvas.getContext("2d");
  ctx.scale(scale, scale);
  return ctx;
}

function makeStar(color, rays) {
  const ctx = surface(96, 96);
  ctx.translate(48, 48);
  const light = ctx.createRadialGradient(0, 0, 0, 0, 0, 48);
  light.addColorStop(0, "#fff9cf");
  light.addColorStop(.06, color + "ee");
  light.addColorStop(.22, color + "4a");
  light.addColorStop(1, color + "00");
  ctx.fillStyle = light;
  ctx.fillRect(-48, -48, 96, 96);
  if (rays) {
    ctx.fillStyle = "#fffbda";
    for (let i = 0; i < 4; i++) {
      ctx.beginPath();
      ctx.moveTo(0, i % 2 ? -24 : -32);
      ctx.quadraticCurveTo(1, -1, 10, 0);
      ctx.lineTo(-10, 0);
      ctx.quadraticCurveTo(-1, -1, 0, i % 2 ? -24 : -32);
      ctx.fill();
      ctx.rotate(TAU / 4);
    }
  }
  return ctx.canvas;
}

const star = makeStar("#ffb147", true);
const ember = makeStar("#ffaa44", false);
const frost = makeStar("#79e8ff", false);

// Sample one tilted elliptical orbit.
// cos(t) >= 0 is the upper/back arc (behind portrait frame).
// cos(t) < 0  is the lower/front arc (wraps in front of portrait frame edges).
function orbit(rx, ry, tilt, spread) {
  const points = [];
  for (let n = 0; n < steps; n++) {
    const t = TAU * n / steps;
    const x = rx * sin(t);
    const y = -ry * cos(t) - tilt * sin(t);
    const dx = rx * cos(t);
    const dy = ry * sin(t) - tilt * cos(t);
    const width = spread * (.16 + .84 * sin(t * 3 + .45) ** 2) / Math.hypot(dx, dy);
    const front = -cos(t); // > 0 in front arc, <= 0 in back arc
    points.push({ x, y, nx: -dy * width, ny: dx * width, front });
  }
  return points;
}

function traceRange(ctx, points, start, length, offset = 0) {
  ctx.beginPath();
  for (let i = 0; i <= length; i++) {
    const { x, y, nx, ny } = points[(start + i + steps * 4) % steps];
    if (i === 0) ctx.moveTo(x + nx * offset, y + ny * offset);
    else ctx.lineTo(x + nx * offset, y + ny * offset);
  }
  ctx.stroke();
}

function renderBraidHalf(points, rx, ry, tilt, spread, scale, random, isFront, frameHalf) {
  const width = (rx + spread * 3) * 2;
  const height = (ry + Math.abs(tilt) + spread * 3) * 2;
  const ctx = surface(width, height, scale);
  ctx.translate(width / 2, height / 2);
  ctx.globalCompositeOperation = "lighter";

  const gradient = ctx.createLinearGradient(0, -ry, 0, ry);
  gradient.addColorStop(0, "#ffc164");
  gradient.addColorStop(.42, "#ea8e34");
  gradient.addColorStop(.72, "#ffbd63");
  gradient.addColorStop(1, "#5fe7ff");
  ctx.strokeStyle = gradient;

  // Back arc: n in [3*QUARTER - 10, steps + QUARTER + 10]
  // Front arc: n in [QUARTER - 10, 3*QUARTER + 10]
  const start = isFront ? QUARTER - 8 : 3 * QUARTER - 8;
  const len = HALF + 16;

  for (const [thickness, opacity] of [[2.4, .026], [1.1, .042], [.42, .055], [.16, .095]]) {
    ctx.lineWidth = Math.max(.5, spread * thickness);
    ctx.globalAlpha = opacity;
    traceRange(ctx, points, start, len);
  }
  for (let i = 0; i < 33; i++) {
    const offset = sin(i * 2.4) * random();
    ctx.lineWidth = i ? random() * .7 + .18 : 1.25;
    ctx.globalAlpha = i ? .055 + random() * .12 : .74;
    traceRange(ctx, points, start, len, offset);
  }

  for (let i = 0; i < rx * 8; i++) {
    const n = (start + Math.floor(random() * len) + steps) % steps;
    const p = points[n];
    const offset = (random() - .5) * (random() + .18) * 3.3;
    const x = p.x + p.nx * offset + (random() - .5) * spread * .36;
    const y = p.y + p.ny * offset + (random() - .5) * spread * .36;
    const size = random() ** 3 * 1.25 + .34;
    ctx.globalAlpha = random() * .82;
    ctx.fillStyle = y > ry * .76 ? "#aaf9ff" : "#ffcc83";
    ctx.fillRect(x, y, size, size);
  }

  // On the front arc, gently attenuate the inner portrait core so the glowing ribbon
  // sweeps visibly across the brass frame edges without ever occluding portrait faces/icons.
  if (isFront && frameHalf > 0) {
    ctx.globalCompositeOperation = "destination-out";
    ctx.globalAlpha = 1;
    const veil = ctx.createRadialGradient(0, 0, frameHalf * .38, 0, 0, frameHalf * 1.04);
    veil.addColorStop(0, "rgba(0,0,0,0.72)");
    veil.addColorStop(.72, "rgba(0,0,0,0.52)");
    veil.addColorStop(.93, "rgba(0,0,0,0.12)");
    veil.addColorStop(1, "rgba(0,0,0,0)");
    ctx.fillStyle = veil;
    ctx.fillRect(-frameHalf * 1.15, -frameHalf * 1.15, frameHalf * 2.3, frameHalf * 2.3);
  }

  return ctx.canvas;
}

function drawStar(ctx, sprite, x, y, size, alpha) {
  if (alpha <= 0.005 || size <= 0.5) return;
  ctx.globalAlpha = alpha;
  ctx.drawImage(sprite, x - size / 2, y - size / 2, size, size);
}

function makeRibbon(rx, ry, tilt, spread, scale, random, frameHalf) {
  const points = orbit(rx, ry, tilt, spread);
  const backImg = renderBraidHalf(points, rx, ry, tilt, spread, scale, random, false, frameHalf);
  const frontImg = renderBraidHalf(points, rx, ry, tilt, spread, scale, random, true, frameHalf);
  const w = backImg.width / scale;
  const h = backImg.height / scale;

  const motes = Array.from({ length: Math.round(rx * .7) }, () => ({
    phase: random(),
    speed: .015 + random() * .035,
    offset: (random() - .5) * 3.3,
    size: 3 + random() ** 2 * 13
  }));

  function centerVeil(x, y) {
    if (!frameHalf) return 1;
    const r = Math.hypot(x, y) / frameHalf;
    if (r >= 1.04) return 1;
    if (r <= 0.55) return 0.32;
    return 0.32 + 0.68 * ((r - 0.55) / 0.49);
  }

  function getPoint(phase) {
    const head = normalizePhase(phase) * steps;
    const n = Math.floor(head);
    const frac = head - n;
    const a = points[n];
    const b = points[(n + 1) % steps];
    return {
      x: a.x + (b.x - a.x) * frac,
      y: a.y + (b.y - a.y) * frac,
      front: a.front,
      index: n
    };
  }

  function drawComet(ctx, phase, isFront, tailStrength = 1) {
    const p = getPoint(phase);
    const belongsFront = p.front > 0;
    if (belongsFront !== isFront) return;
    const veil = isFront ? (0.45 + 0.55 * centerVeil(p.x, p.y)) : 1;
    const n = p.index;

    for (let i = 0; i < 14; i++) {
      ctx.lineWidth = 1.9 - i * .115;
      ctx.strokeStyle = p.y > ry * .68 ? "#9bf3ff" : "#ffdf91";
      ctx.globalAlpha = .95 * tailStrength * veil * (1 - i / 14) ** 2;
      traceRange(ctx, points, n + steps - 6 * (i + 1), 6);
    }
    drawStar(ctx, ember, p.x, p.y, spread * 4.2, (.62 + .23 * tailStrength) * veil);
    drawStar(ctx, star, p.x, p.y, Math.min(54, spread * 2), veil);
  }

  function drawLayer(ctx, orbitTime, ambientTime, isFront, orbitState = {}) {
    const {
      stopCount = 0,
      phase = .19,
      activeStop = -1,
      speed = 1,
      paused = false
    } = orbitState;

    ctx.save();
    ctx.globalCompositeOperation = "lighter";
    ctx.drawImage(isFront ? frontImg : backImg, -w / 2, -h / 2, w, h);

    // Slowly breathing braided filaments within each half
    ctx.lineWidth = .8;
    ctx.strokeStyle = isFront ? "#ffe8b446" : "#ffe3a153";
    const start = isFront ? QUARTER : 3 * QUARTER;
    for (const offset of [-1, -.45, .8]) {
      traceRange(ctx, points, start, HALF, offset * sin(orbitTime * .58 + offset));
    }

    for (const mote of motes) {
      const step = (mote.phase + orbitTime * mote.speed) % 1 * steps;
      const index = Math.floor(step);
      const p = points[index];
      const belongsFront = p.front > 0;
      if (belongsFront !== isFront) continue;
      const q = points[(index + 1) % steps];
      let alpha = .45 + .45 * sin(6 * mote.phase + ambientTime * mote.speed * 84);
      const offset = mote.offset + .15 * cos(orbitTime + mote.phase * 9);
      const x = p.x + (q.x - p.x) * (step - index) + p.nx * offset;
      const y = p.y + (q.y - p.y) * (step - index) + p.ny * offset;
      if (isFront) alpha *= centerVeil(x, y);
      drawStar(ctx, p.y > ry * .76 ? frost : ember, x, y, mote.size, alpha);
    }

    // Orbital waypoints mapped 1-to-1 to lit pixel tiles
    if (stopCount > 0) {
      for (let i = 0; i < stopCount; i++) {
        const wp = getPoint(i / stopCount);
        const belongsFront = wp.front > 0;
        if (belongsFront !== isFront) continue;
        const veil = isFront ? (0.45 + 0.55 * centerVeil(wp.x, wp.y)) : 1;
        const isActive = i === activeStop;
        const pulse = isActive
          ? (paused ? 0.72 : 0.86 + 0.14 * sin(ambientTime * 4.2))
          : 0.45 + 0.15 * sin(ambientTime * 1.4 + i * 0.9);
        if (isActive) {
          drawStar(ctx, ember, wp.x, wp.y, Math.max(16, spread * 1.7), 0.72 * veil * pulse);
          drawStar(ctx, star, wp.x, wp.y, Math.min(26, Math.max(12, spread * 1.05)), 0.95 * veil * pulse);
        } else {
          drawStar(ctx, wp.y > ry * .76 ? frost : ember, wp.x, wp.y, Math.min(13, Math.max(7, spread * .48)), 0.62 * veil * pulse);
        }
      }
      drawComet(ctx, phase, isFront, 0.3 + 0.7 * speed);
    } else {
      // Fallback twin comets when there are no lit product waypoints
      for (const basePhase of [.19, .69]) {
        drawComet(ctx, basePhase + orbitTime / 15, isFront, 1);
      }
    }

    ctx.restore();
  }

  return { points, getPoint, drawLayer };
}

function makeGalaxy(side, scale, random) {
  const radius = side * .46;
  const cloud = surface(side, side, scale);
  cloud.translate(side / 2, side / 2);
  cloud.globalCompositeOperation = "lighter";
  const halo = cloud.createRadialGradient(0, 0, 0, 0, 0, radius);
  halo.addColorStop(0, "#fff4bf");
  halo.addColorStop(.09, "#ffad458c");
  halo.addColorStop(.29, "#ee973328");
  halo.addColorStop(.58, "#50abd51a");
  halo.addColorStop(1, "#1eaeed00");
  cloud.fillStyle = halo;
  cloud.fillRect(-radius, -radius, 2 * radius, 2 * radius);

  const twist = r => 5.3 * Math.log(1 + 2.8 * r);
  const mist = cloud.createRadialGradient(0, 0, 0, 0, 0, radius);
  mist.addColorStop(0, "#fff4bb");
  mist.addColorStop(.35, "#ffbb63");
  mist.addColorStop(.64, "#9fe9ff");
  mist.addColorStop(1, "#48a8ff00");
  cloud.strokeStyle = mist;
  cloud.fillStyle = mist;
  for (const arm of [0, 2.02, 4.28]) {
    for (let filament = 0; filament < 28; filament++) {
      const offset = (random() - .5) * .64;
      const pitch = (random() - .5) * .47;
      cloud.globalAlpha = .035 + random() ** 3 * .19;
      cloud.lineWidth = .25 + random() * .65;
      cloud.beginPath();
      for (let i = 0; i <= 200; i++) {
        const r = i / 200;
        const a = arm + offset + twist(r) + pitch * r;
        cloud.lineTo(radius * r * cos(a), radius * r * sin(a));
      }
      cloud.stroke();
    }
    for (let i = 0; i < 9500; i++) {
      const r = random() ** .82;
      const a = arm + twist(r) + (random() + random() - 1) * .8;
      const jitter = radius * (.025 + .25 * r * random() ** 2);
      const x = radius * r * cos(a) + (random() - .5) * jitter;
      const y = radius * r * sin(a) + (random() - .5) * jitter;
      const size = .38 + random() ** 5 * 1.42;
      cloud.globalAlpha = random() * .84;
      cloud.fillRect(x, y, size, size);
    }
  }

  const stars = Array.from({ length: 155 }, (_, index) => {
    const r = .1 + random() * .86;
    return {
      r,
      angle: twist(r) + index % 3 * TAU / 3 + random() - .5,
      size: 3 + random() ** 4 * 16,
      speed: .04 + .085 * (1 - r)
    };
  });
  return (ctx, time) => {
    ctx.save();
    ctx.globalCompositeOperation = "lighter";
    ctx.rotate(-.4);
    ctx.save();
    ctx.scale(1, .68);
    ctx.rotate(-time * .075);
    ctx.drawImage(cloud.canvas, -side / 2, -side / 2, side, side);
    ctx.restore();
    for (const dot of stars) {
      const a = dot.angle - time * dot.speed;
      const sprite = dot.size > 17 ? star : dot.r < .52 ? ember : frost;
      drawStar(ctx, sprite, radius * dot.r * cos(a), .68 * radius * dot.r * sin(a),
        dot.size, .54 + .43 * sin(dot.angle * 19 + time * 1.8));
    }
    ctx.restore();
    drawStar(ctx, star, 0, 0, side * (.19 + .024 * sin(time * 1.7)), 1);
  };
}

export function createSky(canvas, frontCanvas, wall, count, options = {}) {
  const ctx = canvas.getContext("2d");
  const frontCtx = frontCanvas?.getContext("2d");
  const frameEl = options.frame;
  const landscapeEl = options.landscape;
  const sheenEl = options.sheen;
  const lanternEl = options.lantern;
  const finePointer = matchMedia("(hover: hover) and (pointer: fine)");

  // Keep a living starfield & shockwave canvas inside .mist even after count >= 20
  const inner = document.createElement("canvas");
  inner.className = "mist-canvas";
  document.querySelector(".mist").append(inner);
  const innerCtx = inner.getContext("2d");
  const galaxyOpacity = count < 20 ? 1 - count / 20 : 0;

  let width = 0, height = 0, center = 0, side = 0;
  let wallLeft = 0, wallTop = 0, wallPageLeft = 0, wallPageTop = 0;
  let ribbon = null, core = null;
  let dust = [];
  let mistStars = [];

  // Interactive particles, meteors, waves, and constellation tether
  const sparks = [];
  const meteors = [];
  const waves = [];
  const MAX_SPARKS = 240;

  // Orbital loop clock & waypoint mapping state
  let orbitTime = 0;
  let orbitPhase = 0.19;
  let orbitSpeed = 1;
  let orbitCometSpeed = 1;
  let orbitPaused = false;
  let orbitHolding = false;
  let orbitStopCount = 0;
  let orbitStepSeconds = 3.8;
  let orbitOnStop = null;
  let activeOrbitStop = -1;
  let lastReportedStop = -1;

  // Orbital comet -> active pixel tile sightline
  const orbitLink = {
    active: false,
    alpha: 0,
    col: 0,
    row: 0,
    x2: 0, y2: 0,
    tx2: 0, ty2: 0
  };

  // Spring-damped parallax & pointer state
  let dx = 0, dy = 0, vx = 0, vy = 0;
  let targetX = 0, targetY = 0;
  let pointerClientX = -999, pointerClientY = -999;
  let pointerPrevX = -999, pointerPrevY = -999;
  let pointerVelX = 0, pointerVelY = 0;
  let pointerInWall = false;
  let wallLocalX = 0.5, wallLocalY = 0.5;
  let smoothWallX = 0.5, smoothWallY = 0.5;
  let lanternOpacity = 0;

  // Tether state (hovered tile -> preview card pointer tip)
  const tether = {
    active: false,
    alpha: 0,
    x1: 0, y1: 0, tx1: 0, ty1: 0,
    x2: 0, y2: 0, tx2: 0, ty2: 0
  };

  let frameId = 0, lastTime = 0, elapsed = 0;
  let running = false;
  let reducedMotion = false;

  function syncWallMetrics() {
    const bounds = wall.getBoundingClientRect();
    side = bounds.width;
    wallLeft = bounds.left;
    wallTop = bounds.top;
    wallPageLeft = bounds.left + scrollX;
    wallPageTop = bounds.top + scrollY;
    center = wallPageTop + side / 2;
    if (orbitLink.active && side > 0) {
      const cell = side / 10;
      orbitLink.tx2 = wallPageLeft + (orbitLink.col + 0.5) * cell;
      orbitLink.ty2 = wallPageTop + (orbitLink.row + 0.5) * cell;
    }
  }

  function getOrbitPagePoint(phase) {
    if (!ribbon || !width) return null;
    const p = ribbon.getPoint(phase);
    const isFront = p.front > 0;
    return {
      x: width / 2 + dx * (isFront ? 15 : 9) + p.x,
      y: center + dy * (isFront ? 11 : 7) + p.y,
      isFront
    };
  }

  function resize() {
    const random = randomStream(7829);
    const scale = Math.min(window.devicePixelRatio || 1, 2, 2400 / Math.max(1, innerWidth));
    width = canvas.clientWidth;
    height = canvas.clientHeight;
    if (!width || !height) return;

    canvas.width = Math.round(width * scale);
    canvas.height = Math.round(height * scale);
    ctx.setTransform(scale, 0, 0, scale, 0, 0);

    if (frontCanvas && frontCtx) {
      frontCanvas.width = Math.round(width * scale);
      frontCanvas.height = Math.round(height * scale);
      frontCtx.setTransform(scale, 0, 0, scale, 0, 0);
    }

    syncWallMetrics();
    const narrow = side > width * .63;
    const rx = width * (narrow ? .56 : .45);
    const ry = narrow ? side / 2 + 15 : Math.min(height * .19, width * .145);
    ribbon = makeRibbon(
      rx, ry,
      ry * (narrow ? .1 : .42),
      Math.min(34, width * .022),
      scale, random,
      narrow ? 0 : side * .5
    );

    if (side > 0) {
      inner.width = inner.height = Math.round(side * scale);
      innerCtx.setTransform(scale, 0, 0, scale, 0, 0);
      core = galaxyOpacity > 0 ? makeGalaxy(side, scale, random) : null;
      mistStars = Array.from({ length: 95 }, () => ({
        x: random() * side,
        y: random() * side,
        size: 1.4 + random() ** 3 * 5.2,
        speed: .12 + random() * .35,
        phase: random() * TAU,
        cool: random() > .62
      }));
    }

    dust = Array.from({ length: Math.min(280, Math.floor(width * height / 4900)) }, () => ({
      x: random() * width,
      y: random() * height,
      ox: 0, oy: 0,
      vx: 0, vy: 0,
      speed: 1 + random() * 5,
      radius: random() ** 5 * 18 + 3,
      phase: random() * TAU
    }));

    draw(0);
  }

  function spawnSparks(pageX, pageY, amount = 10, {
    speedMin = 18,
    speedMax = 95,
    inheritVx = 0,
    inheritVy = 0,
    cyanChance = 0.25,
    lifeMin = 0.45,
    lifeMax = 1.05,
    sizeMin = 3.5,
    sizeMax = 10
  } = {}) {
    for (let i = 0; i < amount; i++) {
      if (sparks.length >= MAX_SPARKS) sparks.shift();
      const angle = Math.random() * TAU;
      const spd = speedMin + Math.random() * (speedMax - speedMin);
      sparks.push({
        x: pageX,
        y: pageY,
        vx: cos(angle) * spd + inheritVx * 0.28,
        vy: sin(angle) * spd + inheritVy * 0.28 - 10,
        life: 0,
        maxLife: lifeMin + Math.random() * (lifeMax - lifeMin),
        size: sizeMin + Math.random() * (sizeMax - sizeMin),
        sprite: Math.random() < cyanChance ? frost : Math.random() < 0.2 ? star : ember
      });
    }
  }

  function drawOrbitLink(fctx) {
    if (orbitLink.alpha <= 0.01 || orbitStopCount <= 0) return;
    const start = getOrbitPagePoint(orbitPhase);
    if (!start) return;

    const x1 = start.x;
    const y1 = start.y;
    const x2 = orbitLink.x2;
    const y2 = orbitLink.y2;
    const alpha = orbitLink.alpha;
    const dist = Math.hypot(x2 - x1, y2 - y1);
    const midX = (x1 + x2) * 0.5;
    const midY = (y1 + y2) * 0.5 - Math.min(42, dist * 0.14);

    fctx.save();
    fctx.globalCompositeOperation = "lighter";

    const grad = fctx.createLinearGradient(x1, y1, x2, y2);
    grad.addColorStop(0, "rgba(155, 243, 255, 0.85)");
    grad.addColorStop(0.5, "rgba(248, 212, 152, 0.42)");
    grad.addColorStop(1, "rgba(255, 229, 168, 0.88)");

    fctx.strokeStyle = grad;
    fctx.lineWidth = 2.4;
    fctx.globalAlpha = alpha * 0.18;
    fctx.beginPath();
    fctx.moveTo(x1, y1);
    fctx.quadraticCurveTo(midX, midY, x2, y2);
    fctx.stroke();

    fctx.lineWidth = 0.95;
    fctx.globalAlpha = alpha * 0.58;
    fctx.beginPath();
    fctx.moveTo(x1, y1);
    fctx.quadraticCurveTo(midX, midY, x2, y2);
    fctx.stroke();

    const u = (elapsed * 1.15) % 1;
    const inv = 1 - u;
    const px = inv * inv * x1 + 2 * inv * u * midX + u * u * x2;
    const py = inv * inv * y1 + 2 * inv * u * midY + u * u * y2;
    drawStar(fctx, frost, px, py, 13, alpha * 0.78);
    drawStar(fctx, ember, x2, y2, 12, alpha * 0.65);

    fctx.restore();
  }

  function drawTether(fctx) {
    if (tether.alpha <= 0.01) return;
    const { x1, y1, x2, y2, alpha } = tether;
    const midX = (x1 + x2) * 0.5;
    const midY = (y1 + y2) * 0.5 - Math.min(34, Math.abs(x2 - x1) * 0.14);

    fctx.save();
    fctx.globalCompositeOperation = "lighter";

    // Soft outer glow thread
    const grad = fctx.createLinearGradient(x1, y1, x2, y2);
    grad.addColorStop(0, "rgba(255, 226, 158, 0.92)");
    grad.addColorStop(0.55, "rgba(248, 212, 152, 0.45)");
    grad.addColorStop(1, "rgba(130, 232, 255, 0.78)");

    fctx.strokeStyle = grad;
    fctx.lineWidth = 3.2;
    fctx.globalAlpha = alpha * 0.22;
    fctx.beginPath();
    fctx.moveTo(x1, y1);
    fctx.quadraticCurveTo(midX, midY, x2, y2);
    fctx.stroke();

    // Crisp inner golden filament
    fctx.lineWidth = 1.1;
    fctx.globalAlpha = alpha * 0.78;
    fctx.beginPath();
    fctx.moveTo(x1, y1);
    fctx.quadraticCurveTo(midX, midY, x2, y2);
    fctx.stroke();

    // Traveling light pearl along the Bezier thread
    const u = (elapsed * 0.95) % 1;
    const inv = 1 - u;
    const px = inv * inv * x1 + 2 * inv * u * midX + u * u * x2;
    const py = inv * inv * y1 + 2 * inv * u * midY + u * u * y2;
    drawStar(fctx, star, px, py, 16, alpha * 0.9);
    drawStar(fctx, ember, x1, y1, 14, alpha * 0.8);
    drawStar(fctx, frost, x2, y2, 12, alpha * 0.72);

    fctx.restore();
  }

  function updateAndDrawMeteors(fctx, dt) {
    if (!meteors.length) return;
    fctx.save();
    fctx.globalCompositeOperation = "lighter";
    for (let i = meteors.length - 1; i >= 0; i--) {
      const m = meteors[i];
      m.age += dt * 1000;
      if (m.age < m.delay) continue;

      const tRaw = Math.min(1, (m.age - m.delay) / m.duration);
      // Fast confident ease-out arrival
      const t = 1 - (1 - tRaw) ** 3;
      const inv = 1 - t;
      const x = inv * inv * m.sx + 2 * inv * t * m.cx + t * t * m.tx;
      const y = inv * inv * m.sy + 2 * inv * t * m.cy + t * t * m.ty;

      // Draw tapered glowing comet tail using previous sample points along the curve
      const tailSegments = 8;
      for (let s = 0; s < tailSegments; s++) {
        const ts0 = Math.max(0, tRaw - s * 0.036);
        const ts1 = Math.max(0, tRaw - (s + 1) * 0.036);
        const e0 = 1 - (1 - ts0) ** 3;
        const e1 = 1 - (1 - ts1) ** 3;
        const x0 = (1 - e0) ** 2 * m.sx + 2 * (1 - e0) * e0 * m.cx + e0 * e0 * m.tx;
        const y0 = (1 - e0) ** 2 * m.sy + 2 * (1 - e0) * e0 * m.cy + e0 * e0 * m.ty;
        const x1 = (1 - e1) ** 2 * m.sx + 2 * (1 - e1) * e1 * m.cx + e1 * e1 * m.tx;
        const y1 = (1 - e1) ** 2 * m.sy + 2 * (1 - e1) * e1 * m.cy + e1 * e1 * m.ty;

        fctx.strokeStyle = s < 3 ? "#fff4c6" : "#ffbc58";
        fctx.lineWidth = (1 - s / tailSegments) * 2.4;
        fctx.globalAlpha = (1 - s / tailSegments) ** 1.8 * (1 - tRaw * 0.25);
        fctx.beginPath();
        fctx.moveTo(x0, y0);
        fctx.lineTo(x1, y1);
        fctx.stroke();
      }

      drawStar(fctx, ember, x, y, 22, 0.9);
      drawStar(fctx, star, x, y, 26, 1);

      if (tRaw >= 1) {
        spawnSparks(m.tx, m.ty, 10, {
          speedMin: 24,
          speedMax: 85,
          cyanChance: 0.18,
          lifeMin: 0.35,
          lifeMax: 0.78,
          sizeMin: 4,
          sizeMax: 11
        });
        if (m.onHit) m.onHit();
        meteors.splice(i, 1);
      }
    }
    fctx.restore();
  }

  function updateAndDrawSparks(fctx, dt) {
    if (!sparks.length) return;
    fctx.save();
    fctx.globalCompositeOperation = "lighter";
    const drag = Math.exp(-dt * 2.8);
    for (let i = sparks.length - 1; i >= 0; i--) {
      const p = sparks[i];
      p.life += dt;
      if (p.life >= p.maxLife) {
        sparks.splice(i, 1);
        continue;
      }
      p.vx *= drag;
      p.vy = p.vy * drag - 14 * dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      const prog = p.life / p.maxLife;
      const alpha = prog < 0.15 ? prog / 0.15 : (1 - prog) ** 1.5;
      const size = p.size * (1 - prog * 0.45);
      drawStar(fctx, p.sprite, p.x, p.y, size, alpha * 0.9);
    }
    fctx.restore();
  }

  function updateAndDrawInner(dt) {
    if (!side) return;
    innerCtx.clearRect(0, 0, side, side);

    // Optional early-stage spiral galaxy (< 20 products)
    if (core && galaxyOpacity > 0) {
      innerCtx.save();
      innerCtx.translate(side / 2, side / 2);
      innerCtx.globalAlpha = galaxyOpacity;
      core(innerCtx, elapsed);
      innerCtx.restore();
    }

    // Subtle living starlight suspended inside the mist (illuminated by pointer lantern)
    innerCtx.save();
    innerCtx.globalCompositeOperation = "lighter";
    const lx = smoothWallX * side;
    const ly = smoothWallY * side;
    const lanternRadius = side * 0.3;

    for (const s of mistStars) {
      const sx = (s.x + sin(elapsed * s.speed + s.phase) * 7 + side) % side;
      const sy = (s.y - elapsed * s.speed * 5 % side + side) % side;
      let alpha = 0.12 + 0.14 * sin(elapsed * (1.2 + s.speed) + s.phase);
      let boost = 1;
      if (lanternOpacity > 0.01) {
        const dist = Math.hypot(sx - lx, sy - ly);
        if (dist < lanternRadius) {
          const proximity = (1 - dist / lanternRadius) ** 2 * lanternOpacity;
          alpha += proximity * 0.62;
          boost += proximity * 0.85;
        }
      }
      drawStar(innerCtx, s.cool ? frost : ember, sx, sy, s.size * boost, Math.min(0.92, alpha));
    }

    // Overlapping physical shockwave rings inside the fog
    for (let i = waves.length - 1; i >= 0; i--) {
      const wv = waves[i];
      wv.age += dt;
      if (wv.age >= wv.duration) {
        waves.splice(i, 1);
        continue;
      }
      const p = wv.age / wv.duration;
      const easeOut = 1 - (1 - p) ** 2.6;
      const r = wv.minR + (wv.maxR - wv.minR) * easeOut;
      const alpha = (1 - p) ** 1.8 * wv.strength;

      innerCtx.strokeStyle = wv.cool ? "#89ecff" : "#ffdf99";
      innerCtx.lineWidth = Math.max(0.8, (1 - p) * 2.6);
      innerCtx.globalAlpha = alpha * 0.55;
      innerCtx.beginPath();
      innerCtx.arc(wv.x, wv.y, r, 0, TAU);
      innerCtx.stroke();

      // Secondary trailing harmonic ring
      if (r > 18) {
        innerCtx.strokeStyle = "#fff1c7";
        innerCtx.lineWidth = Math.max(0.5, (1 - p) * 1.1);
        innerCtx.globalAlpha = alpha * 0.32;
        innerCtx.beginPath();
        innerCtx.arc(wv.x, wv.y, r * 0.78, 0, TAU);
        innerCtx.stroke();
      }
    }
    innerCtx.restore();
  }

  function applyDepthParallax(dt) {
    if (reducedMotion) return;
    const fine = finePointer.matches;
    if (landscapeEl) {
      const bx = -dx * 14;
      const by = -dy * 9;
      landscapeEl.style.transform = `translate3d(${bx.toFixed(2)}px, ${by.toFixed(2)}px, 0) scale(1.045)`;
    }
    if (frameEl && fine) {
      const rotY = dx * 2.8;
      const rotX = -dy * 2.8;
      frameEl.style.transform = `perspective(1200px) rotateX(${rotX.toFixed(3)}deg) rotateY(${rotY.toFixed(3)}deg)`;
    }
    if (sheenEl && fine) {
      const sx = 50 + dx * 38;
      const sy = 50 + dy * 38;
      sheenEl.style.background = `radial-gradient(circle at ${sx.toFixed(1)}% ${sy.toFixed(1)}%, rgba(255, 232, 178, 0.22), rgba(255, 206, 122, 0.06) 24%, transparent 56%)`;
    }
    if (lanternEl) {
      const easeL = 1 - Math.exp(-dt * 12);
      const targetOp = pointerInWall && fine ? 1 : 0;
      lanternOpacity += (targetOp - lanternOpacity) * easeL;
      smoothWallX += (wallLocalX - smoothWallX) * easeL;
      smoothWallY += (wallLocalY - smoothWallY) * easeL;
      if (lanternOpacity > 0.005 && side > 0) {
        lanternEl.style.opacity = lanternOpacity.toFixed(3);
        lanternEl.style.transform = `translate3d(${(smoothWallX * side).toFixed(1)}px, ${(smoothWallY * side).toFixed(1)}px, 0)`;
      } else {
        lanternEl.style.opacity = "0";
      }
    }
  }

  function draw(dt) {
    if (!width || !height || !ribbon) return;

    const orbitState = {
      stopCount: orbitStopCount,
      phase: orbitPhase,
      activeStop: activeOrbitStop,
      speed: orbitCometSpeed,
      paused: orbitPaused
    };

    // 1. Back sky canvas (rear orbital arc + interactive floating star dust)
    ctx.clearRect(0, 0, width, height);
    ctx.save();
    ctx.translate(width / 2 + dx * 9, center + dy * 7);
    if (galaxyOpacity > 0 || side > width * .63) ctx.globalAlpha = .78;
    ribbon.drawLayer(ctx, orbitTime, elapsed, false, orbitState);
    ctx.restore();

    const pPageX = pointerClientX;
    const pPageY = pointerClientY + scrollY;
    const dustDrag = Math.exp(-dt * 3.5);
    const springBack = Math.exp(-dt * 1.4);

    for (const dot of dust) {
      const baseX = dot.x + dx * dot.radius + 6 * sin(dot.phase + elapsed * .35);
      const baseY = (dot.y - elapsed * dot.speed % height + height) % height + dy * dot.radius;

      // Subtle fluid wake when cursor moves near ambient dust
      if (pointerClientX > -500 && dt > 0) {
        const ddx = (baseX + dot.ox) - pPageX;
        const ddy = (baseY + dot.oy) - pPageY;
        const distSq = ddx * ddx + ddy * ddy;
        if (distSq < 19600 && distSq > 4) {
          const dist = Math.sqrt(distSq);
          const force = (1 - dist / 140) * 18 * dt;
          dot.vx += (ddx / dist * force * 6 + pointerVelX * 0.015 * (1 - dist / 140));
          dot.vy += (ddy / dist * force * 6 + pointerVelY * 0.015 * (1 - dist / 140));
        }
      }
      dot.vx *= dustDrag;
      dot.vy *= dustDrag;
      dot.ox = (dot.ox + dot.vx * dt) * springBack;
      dot.oy = (dot.oy + dot.vy * dt) * springBack;

      const x = baseX + dot.ox;
      const y = baseY + dot.oy;
      const edge = Math.abs(x - width / 2) - side / 2;
      const fade = Math.min(1, Math.max(.08, (edge + 20) / 90));
      drawStar(ctx, dot.radius > 18 ? star : ember, x, y, dot.radius,
        fade * (.5 + .45 * sin(elapsed * dot.speed * .35 + dot.phase)));
    }
    ctx.globalAlpha = 1;

    // 2. Inner mist starlight & overlapping shockwave rings
    updateAndDrawInner(dt);

    // 3. Front canvas (3D front orbital wrap + reveal meteors + sparks + constellation tether)
    if (frontCtx) {
      frontCtx.clearRect(0, 0, width, height);
      frontCtx.save();
      frontCtx.translate(width / 2 + dx * 15, center + dy * 11);
      if (side > width * .63) frontCtx.globalAlpha = .72;
      ribbon.drawLayer(frontCtx, orbitTime, elapsed, true, orbitState);
      frontCtx.restore();

      // Smoothly update orbital-to-tile sightline & tile-to-preview tether
      const tEase = 1 - Math.exp(-dt * 16);
      const showOrbitLink = orbitLink.active && !orbitPaused;
      orbitLink.alpha += ((showOrbitLink ? 1 : 0) - orbitLink.alpha) * tEase;
      orbitLink.x2 += (orbitLink.tx2 - orbitLink.x2) * tEase;
      orbitLink.y2 += (orbitLink.ty2 - orbitLink.y2) * tEase;

      tether.alpha += ((tether.active ? 1 : 0) - tether.alpha) * tEase;
      tether.x1 += (tether.tx1 - tether.x1) * tEase;
      tether.y1 += (tether.ty1 - tether.y1) * tEase;
      tether.x2 += (tether.tx2 - tether.x2) * tEase;
      tether.y2 += (tether.ty2 - tether.y2) * tEase;

      drawOrbitLink(frontCtx);
      drawTether(frontCtx);
      updateAndDrawMeteors(frontCtx, dt);
      updateAndDrawSparks(frontCtx, dt);
    }

    // 4. Depth parallax on landscape, gilded frame, and cursor lantern
    applyDepthParallax(dt);
  }

  function animate(now) {
    const rawDt = Math.max(0, (now - lastTime) / 1000);
    const dt = Math.min(rawDt, .06);
    const orbitDt = Math.min(rawDt, .5);
    lastTime = now;
    elapsed += orbitDt;

    // Smoothly decelerate/accelerate the orbital loop on manual pause & resume
    const targetOrbitSpeed = orbitPaused ? 0 : 1;
    orbitSpeed += (targetOrbitSpeed - orbitSpeed) * (1 - Math.exp(-orbitDt * 14));
    if (orbitPaused && orbitSpeed < 0.002) orbitSpeed = 0;
    orbitTime += orbitDt * orbitSpeed;

    // Comet holds on the active waypoint while waiting for preview media to finish loading
    const targetCometSpeed = orbitPaused || orbitHolding ? 0 : 1;
    orbitCometSpeed += (targetCometSpeed - orbitCometSpeed) * (1 - Math.exp(-orbitDt * 14));
    if ((orbitPaused || orbitHolding) && orbitCometSpeed < 0.002) orbitCometSpeed = 0;

    if (orbitStopCount > 0 && !orbitPaused) {
      if (lastReportedStop < 0) {
        const firstStop = phaseToStopIndex(orbitPhase, orbitStopCount);
        activeOrbitStop = firstStop;
        lastReportedStop = firstStop;
        const pt = getOrbitPagePoint(firstStop / orbitStopCount);
        if (pt) {
          spawnSparks(pt.x, pt.y, 5, {
            speedMin: 12,
            speedMax: 48,
            cyanChance: 0.35,
            lifeMin: 0.3,
            lifeMax: 0.65,
            sizeMin: 3,
            sizeMax: 8
          });
        }
        orbitOnStop?.(firstStop, { phase: orbitPhase });
        if (orbitHolding) {
          orbitPhase = stopIndexToPhase(firstStop, orbitStopCount);
          orbitCometSpeed = 0;
        }
      } else if (!orbitHolding && orbitCometSpeed > 0.001) {
        const lapSeconds = orbitStopCount * orbitStepSeconds;
        orbitPhase = normalizePhase(orbitPhase + (orbitDt * orbitCometSpeed) / lapSeconds);
        const nextStop = phaseToStopIndex(orbitPhase, orbitStopCount);
        activeOrbitStop = nextStop;
        if (nextStop !== lastReportedStop) {
          lastReportedStop = nextStop;
          const pt = getOrbitPagePoint(nextStop / orbitStopCount);
          if (pt) {
            spawnSparks(pt.x, pt.y, 5, {
              speedMin: 12,
              speedMax: 48,
              cyanChance: 0.35,
              lifeMin: 0.3,
              lifeMax: 0.65,
              sizeMin: 3,
              sizeMax: 8
            });
          }
          orbitOnStop?.(nextStop, { phase: orbitPhase });
          if (orbitHolding) {
            // Anchor cleanly at the waypoint so the full dwell time starts after preview load completes
            orbitPhase = stopIndexToPhase(nextStop, orbitStopCount);
            orbitCometSpeed = 0;
          }
        }
      }
    }

    // Underdamped spring physics for parallax feels organic & tactile
    const stiffness = 26;
    const damping = 7.8;
    vx += ((targetX - dx) * stiffness - vx * damping) * dt;
    vy += ((targetY - dy) * stiffness - vy * damping) * dt;
    dx += vx * dt;
    dy += vy * dt;

    pointerVelX *= Math.exp(-dt * 10);
    pointerVelY *= Math.exp(-dt * 10);

    draw(dt);
    frameId = requestAnimationFrame(animate);
  }

  window.addEventListener("pointermove", event => {
    if (event.pointerType === "touch" || !width || !height) return;
    targetX = event.clientX / width * 2 - 1;
    targetY = event.clientY / height * 2 - 1;
    if (pointerPrevX > -500) {
      pointerVelX = Math.max(-900, Math.min(900, (event.clientX - pointerPrevX) * 28));
      pointerVelY = Math.max(-900, Math.min(900, (event.clientY - pointerPrevY) * 28));
    }
    pointerPrevX = pointerClientX = event.clientX;
    pointerPrevY = pointerClientY = event.clientY;

    const bounds = wall.getBoundingClientRect();
    wallLeft = bounds.left;
    wallTop = bounds.top;
    side = bounds.width;
    const inside = event.clientX >= bounds.left && event.clientX <= bounds.right &&
                   event.clientY >= bounds.top && event.clientY <= bounds.bottom;
    pointerInWall = inside;
    if (inside && side > 0) {
      wallLocalX = (event.clientX - bounds.left) / side;
      wallLocalY = (event.clientY - bounds.top) / side;
    }
  }, { passive: true });

  document.addEventListener("pointerleave", () => {
    targetX = targetY = 0;
    pointerInWall = false;
    pointerClientX = pointerPrevX = -999;
    pointerClientY = pointerPrevY = -999;
  });

  window.addEventListener("scroll", syncWallMetrics, { passive: true });

  const observer = new ResizeObserver(resize);
  observer.observe(canvas);
  observer.observe(wall);

  return {
    setRunning(nextRunning) {
      running = nextRunning;
      cancelAnimationFrame(frameId);
      if (running) {
        lastTime = performance.now();
        frameId = requestAnimationFrame(animate);
      }
    },
    setReducedMotion(isReduced) {
      reducedMotion = isReduced;
      if (isReduced) {
        if (frameEl) frameEl.style.transform = "";
        if (landscapeEl) landscapeEl.style.transform = "";
        if (lanternEl) lanternEl.style.opacity = "0";
      }
    },
    triggerWave(localX, localY, { strength = 0.85, maxScale = 0.52, cool = false } = {}) {
      if (!side) return;
      waves.push({
        x: localX * side,
        y: localY * side,
        minR: 6,
        maxR: side * maxScale,
        age: 0,
        duration: 0.92,
        strength,
        cool
      });
      if (waves.length > 14) waves.shift();
    },
    emitSparks(clientX, clientY, amount = 8, opts = {}) {
      if (!running || reducedMotion) return;
      spawnSparks(clientX, clientY + scrollY, amount, opts);
    },
    launchMeteor(targetClientX, targetClientY, delayMs = 0, onHit) {
      if (!running || reducedMotion || !width) {
        if (onHit) setTimeout(onHit, delayMs);
        return;
      }
      const tx = targetClientX;
      const ty = targetClientY + scrollY;
      // Pick an orbital launch point on the left/right wing so meteors arc gracefully into the frame
      const fromRight = tx >= width * 0.5;
      const sx = width * (fromRight ? 0.86 + Math.random() * 0.1 : 0.04 + Math.random() * 0.1);
      const sy = center + (Math.random() - 0.5) * side * 0.72;
      const cx = (sx + tx) * 0.5 + (fromRight ? 40 : -40);
      const cy = Math.min(sy, ty) - 65 - Math.random() * 75;
      meteors.push({
        sx, sy, cx, cy, tx, ty,
        age: 0,
        delay: delayMs,
        duration: 390,
        onHit
      });
    },
    clearMeteors() {
      meteors.length = 0;
    },
    setTether(fromClientX, fromClientY, toClientX, toClientY, snap = false) {
      const fx = fromClientX;
      const fy = fromClientY + scrollY;
      const tx = toClientX;
      const ty = toClientY + scrollY;
      tether.tx1 = fx;
      tether.ty1 = fy;
      tether.tx2 = tx;
      tether.ty2 = ty;
      if (snap || !tether.active) {
        tether.x1 = fx;
        tether.y1 = fy;
        tether.x2 = tx;
        tether.y2 = ty;
      }
      tether.active = true;
    },
    clearTether() {
      tether.active = false;
    },
    configureOrbit({
      count = 0,
      stepSeconds = 3.8,
      initialPhase = 0.19,
      paused = false,
      onStop = null
    } = {}) {
      orbitStopCount = Math.max(0, Math.floor(count));
      orbitStepSeconds = Math.max(0.5, stepSeconds);
      orbitPhase = normalizePhase(initialPhase);
      orbitPaused = Boolean(paused);
      orbitHolding = false;
      orbitSpeed = orbitPaused ? 0 : 1;
      orbitCometSpeed = orbitPaused ? 0 : 1;
      orbitOnStop = onStop;
      activeOrbitStop = orbitStopCount > 0 ? phaseToStopIndex(orbitPhase, orbitStopCount) : -1;
      lastReportedStop = -1;
    },
    setOrbitPaused(nextPaused) {
      orbitPaused = Boolean(nextPaused);
    },
    setOrbitHolding(nextHolding) {
      orbitHolding = Boolean(nextHolding);
    },
    setOrbitTarget(col, row, snap = false) {
      syncWallMetrics();
      if (!side) return;
      const cell = side / 10;
      const tx = wallPageLeft + (col + 0.5) * cell;
      const ty = wallPageTop + (row + 0.5) * cell;
      orbitLink.col = col;
      orbitLink.row = row;
      orbitLink.tx2 = tx;
      orbitLink.ty2 = ty;
      if (snap || !orbitLink.active) {
        orbitLink.x2 = tx;
        orbitLink.y2 = ty;
      }
      orbitLink.active = true;
    },
    clearOrbitTarget() {
      orbitLink.active = false;
    },
    getOrbitState() {
      return {
        phase: orbitPhase,
        index: activeOrbitStop,
        count: orbitStopCount,
        paused: orbitPaused,
        holding: orbitHolding,
        hasReported: lastReportedStop >= 0,
        remainingSeconds: remainingStopSeconds(orbitPhase, orbitStopCount, orbitStepSeconds)
      };
    }
  };
}
