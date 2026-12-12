import { randomStream } from "./random.js";

const TAU = Math.PI * 2;
const { sin, cos } = Math;
const steps = 960;

function surface(width, height, scale = 1) {
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(width * scale);
  canvas.height = Math.round(height * scale);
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

// Sample one tilted elliptical orbit. Each strand follows the local normal
// so the ribbon can twist and narrow without crossing through the portrait.
function orbit(rx, ry, tilt, spread) {
  const points = [];
  for (let n = 0; n < steps; n++) {
    const t = TAU * n / steps;
    const x = rx * sin(t);
    const y = -ry * cos(t) - tilt * sin(t);
    const dx = rx * cos(t);
    const dy = ry * sin(t) - tilt * cos(t);
    const width = spread * (.16 + .84 * sin(t * 3 + .45) ** 2) / Math.hypot(dx, dy);
    points.push({ x, y, nx: -dy * width, ny: dx * width });
  }
  return points;
}

function trace(ctx, points, start, length, offset = 0) {
  ctx.beginPath();
  for (let i = 0; i <= length; i++) {
    const { x, y, nx, ny } = points[(start + i) % steps];
    ctx.lineTo(x + nx * offset, y + ny * offset);
  }
  ctx.stroke();
}

function braid(points, rx, ry, tilt, spread, scale, random) {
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
  for (const [thickness, opacity] of [[2.4, .025], [1.1, .04], [.42, .05], [.16, .09]]) {
    ctx.lineWidth = Math.max(.5, spread * thickness);
    ctx.globalAlpha = opacity;
    trace(ctx, points, 0, steps);
  }
  for (let i = 0; i < 33; i++) {
    const offset = sin(i * 2.4) * random();
    ctx.lineWidth = i ? random() * .7 + .18 : 1.25;
    ctx.globalAlpha = i ? .055 + random() * .12 : .72;
    trace(ctx, points, 0, steps, offset);
  }
  // A halo of flecks gives the moving highlights a textured trail.
  for (let i = 0; i < rx * 15; i++) {
    const p = points[Math.floor(random() * steps)];
    const offset = (random() - .5) * (random() + .18) * 3.3;
    const x = p.x + p.nx * offset + (random() - .5) * spread * .36;
    const y = p.y + p.ny * offset + (random() - .5) * spread * .36;
    const size = random() ** 3 * 1.25 + .34;
    ctx.globalAlpha = random() * .8;
    ctx.fillStyle = y > ry * .76 ? "#aaf9ff" : "#ffcc83";
    ctx.fillRect(x, y, size, size);
  }
  return ctx.canvas;
}

function drawStar(ctx, sprite, x, y, size, alpha) {
  ctx.globalAlpha = alpha;
  ctx.drawImage(sprite, x - size / 2, y - size / 2, size, size);
}

function makeRibbon(rx, ry, tilt, spread, scale, random) {
  const points = orbit(rx, ry, tilt, spread);
  const image = braid(points, rx, ry, tilt, spread, scale, random);
  const w = image.width / scale;
  const h = image.height / scale;
  const motes = Array.from({ length: Math.round(rx * .65) }, () => ({
    phase: random(), speed: .015 + random() * .035, offset: (random() - .5) * 3.3,
    size: 3 + random() ** 2 * 13
  }));

  return (ctx, time) => {
    ctx.save();
    ctx.globalCompositeOperation = "lighter";
    ctx.drawImage(image, -w / 2, -h / 2, w, h);
    // Slowly twist the strands within the fixed envelope of the ribbon.
    ctx.lineWidth = .8;
    ctx.strokeStyle = "#ffe3a153";
    for (const offset of [-1, -.45, .8]) {
      trace(ctx, points, 0, steps, offset * sin(time * .58 + offset));
    }
    for (const mote of motes) {
      const step = (mote.phase + time * mote.speed) % 1 * steps;
      const index = Math.floor(step);
      const p = points[index];
      const q = points[(index + 1) % steps];
      const alpha = .45 + .45 * sin(6 * mote.phase + time * mote.speed * 84);
      const offset = mote.offset + .15 * cos(time + mote.phase * 9);
      const x = p.x + (q.x - p.x) * (step - index) + p.nx * offset;
      const y = p.y + (q.y - p.y) * (step - index) + p.ny * offset;
      drawStar(ctx, p.y > ry * .76 ? frost : ember, x, y, mote.size, alpha);
    }
    // Twin glints, half a lap apart, with tapered tails.
    for (const phase of [.19, .69]) {
      const head = ((phase + time / 15) % 1) * steps;
      const n = Math.floor(head);
      for (let i = 0; i < 12; i++) {
        ctx.lineWidth = 1.8 - i * .12;
        ctx.strokeStyle = "#ffdf91";
        ctx.globalAlpha = .95 * (1 - i / 12) ** 2;
        trace(ctx, points, n + steps - 6 * (i + 1), 6);
      }
      const a = points[n];
      const b = points[(n + 1) % steps];
      const x = a.x + (b.x - a.x) * (head - n);
      const y = a.y + (b.y - a.y) * (head - n);
      drawStar(ctx, ember, x, y, spread * 4, .82);
      drawStar(ctx, star, x, y, Math.min(49, spread * 1.85), 1);
    }
    ctx.restore();
  };
}

// Draw the spiral only at resize. The stars rotate at different speeds over
// this texture, so the galaxy keeps its depth without repainting every speck.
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
    return { r, angle: twist(r) + index % 3 * TAU / 3 + random() - .5,
      size: 3 + random() ** 4 * 16, speed: .04 + .085 * (1 - r) };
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

export function createSky(canvas, wall, count) {
  const ctx = canvas.getContext("2d");
  // Let the galaxy recede behind the first few products.
  const inner = count < 20 ? document.createElement("canvas") : null;
  if (inner) {
    inner.style.opacity = 1 - count / 20;
    document.querySelector(".mist").append(inner);
  }
  const innerCtx = inner?.getContext("2d");
  let width, height, center, side, ribbon, core, dust;
  let dx = 0, dy = 0, targetX = 0, targetY = 0;
  let frame, lastTime, elapsed = 0;

  function resize() {
    const random = randomStream(7829);
    const scale = Math.min(window.devicePixelRatio, 2, 2400 / innerWidth);
    width = canvas.clientWidth;
    height = canvas.clientHeight;
    canvas.width = Math.round(width * scale);
    canvas.height = Math.round(height * scale);
    ctx.scale(scale, scale);
    const bounds = wall.getBoundingClientRect();
    side = bounds.width;
    center = bounds.top + scrollY + side / 2;
    // Keep the orbit clear of the caption and controls on narrow screens.
    const narrow = side > width * .63;
    const rx = width * (narrow ? .56 : .45);
    const ry = narrow ? side / 2 + 15 : Math.min(height * .19, width * .145);
    ribbon = makeRibbon(rx, ry, ry * (narrow ? .1 : .42), Math.min(34, width * .022), scale, random);
    if (inner) {
      inner.width = inner.height = Math.round(side * scale);
      innerCtx.scale(scale, scale);
      innerCtx.translate(side / 2, side / 2);
      core = makeGalaxy(side, scale, random);
    }
    dust = Array.from({ length: Math.min(300, Math.floor(width * height / 4700)) }, () => ({
      x: random() * width, y: random() * height, speed: 1 + random() * 5,
      radius: random() ** 5 * 18 + 3, phase: random() * TAU
    }));
    draw();
  }

  function draw() {
    ctx.clearRect(0, 0, width, height);
    ctx.save();
    ctx.translate(width / 2 + dx * 9, center + dy * 7);
    if (inner || side > width * .63) ctx.globalAlpha = .74;
    ribbon(ctx, elapsed);
    ctx.restore();
    for (const dot of dust) {
      const x = dot.x + dx * dot.radius + 6 * sin(dot.phase + elapsed * .35);
      const y = (dot.y - elapsed * dot.speed % height + height) % height + dy * dot.radius;
      const edge = Math.abs(x - width / 2) - side / 2;
      const fade = Math.min(1, Math.max(.08, (edge + 20) / 90));
      drawStar(ctx, dot.radius > 18 ? star : ember, x, y, dot.radius,
        fade * (.5 + .45 * sin(elapsed * dot.speed * .35 + dot.phase)));
    }
    ctx.globalAlpha = 1;
    if (core) {
      innerCtx.clearRect(-side / 2, -side / 2, side, side);
      core(innerCtx, elapsed);
    }
  }

  function animate(now) {
    const dt = Math.max(0, Math.min((now - lastTime) / 1000, .08));
    lastTime = now;
    elapsed += dt;
    const ease = 1 - Math.exp(-dt * 3);
    dx += (targetX - dx) * ease;
    dy += (targetY - dy) * ease;
    if (ribbon) draw();
    frame = requestAnimationFrame(animate);
  }

  window.addEventListener("pointermove", event => {
    // A pointer event can arrive before the first ResizeObserver callback.
    if (event.pointerType === "touch" || !width || !height) return;
    targetX = event.clientX / width * 2 - 1;
    targetY = event.clientY / height * 2 - 1;
  }, { passive: true });
  document.addEventListener("pointerleave", () => { targetX = targetY = 0; });
  const observer = new ResizeObserver(resize);
  observer.observe(canvas);
  observer.observe(wall);
  return {
    setRunning(running) {
      cancelAnimationFrame(frame);
      if (running) {
        lastTime = performance.now();
        frame = requestAnimationFrame(animate);
      }
    }
  };
}
