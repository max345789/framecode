// ORBITAL — a slow celestial loop built from gradients, ellipses and particles.

function render(ctx, w, h, t, env) {
  const { outExpo, outBack, outCubic } = ease;
  const u = Math.min(w, h) / 1080;
  const isPortrait = env.aspect === '9:16';
  const cream = '#F2F4FF';
  const warm = '#FFB45C';
  const coral = '#FF5D3A';
  const blue = '#8FA8FF';
  const pad = w * 0.055;

  // ── Deep space backdrop ─────────────────────────────────────
  const bg = ctx.createRadialGradient(w * 0.5, h * 0.54, 0, w * 0.5, h * 0.54, Math.max(w, h) * 0.78);
  bg.addColorStop(0, '#131D44');
  bg.addColorStop(0.38, '#090E24');
  bg.addColorStop(1, '#03040B');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, w, h);

  // ── Twinkling star field ────────────────────────────────────
  const rand = rng(27);
  const fade = outCubic(clamp(t / 1.2));
  for (let i = 0; i < 170; i++) {
    const sx = rand() * w;
    const sy = rand() * h;
    const r = (0.5 + rand() * 1.7) * u;
    const phase = rand() * TAU;
    const speed = 0.5 + rand() * 1.9;
    const base = 0.18 + rand() * 0.5;
    const twinkle = 0.5 + 0.5 * Math.sin(t * speed + phase);
    ctx.globalAlpha = fade * base * (0.35 + 0.65 * twinkle);
    ctx.fillStyle = i % 11 === 0 ? '#FFD9A8' : i % 7 === 0 ? '#A9BEFF' : '#E6EDFF';
    ctx.beginPath();
    ctx.arc(sx, sy, r, 0, TAU);
    ctx.fill();
  }
  ctx.globalAlpha = 1;

  // ── Shooting star (twice per loop) ──────────────────────────
  const cycle = (t + 0.7) % 4;
  if (cycle < 0.85) {
    const p = outCubic(cycle / 0.85);
    const x = lerp(w * 0.88, w * 0.56, p);
    const y = lerp(h * 0.08, h * 0.27, p);
    const tr = 130 * u;
    const trail = ctx.createLinearGradient(x, y, x + tr * 0.6, y - tr * 0.42);
    trail.addColorStop(0, `rgba(255,255,255,${0.85 * Math.sin((cycle / 0.85) * Math.PI)})`);
    trail.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.strokeStyle = trail;
    ctx.lineWidth = 2.2 * u;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x + tr * 0.6, y - tr * 0.42);
    ctx.stroke();
  }

  // ── Title ───────────────────────────────────────────────────
  const titleSize = Math.min(w * 0.14, h * 0.16);
  const titleY = isPortrait ? h * 0.155 : h * 0.15;
  ctx.font = `600 ${titleSize}px "Space Grotesk Variable", sans-serif`;
  ctx.textBaseline = 'middle';
  ctx.textAlign = 'left';
  const word = 'ORBITAL';
  const track = titleSize * 0.16;
  let wordWidth = -track;
  for (const ch of word) wordWidth += ctx.measureText(ch).width + track;
  let x = w / 2 - wordWidth / 2;
  for (let i = 0; i < word.length; i++) {
    const p = outExpo(clamp((t - 0.12 - i * 0.045) / 0.9));
    ctx.globalAlpha = p;
    ctx.fillStyle = i === 3 ? warm : cream;
    const cw = ctx.measureText(word[i]).width;
    ctx.fillText(word[i], x, titleY + (1 - p) * 48 * u);
    x += cw + track;
  }
  ctx.globalAlpha = 1;

  const subP = smoothstep(0.55, 1.25, t);
  ctx.globalAlpha = subP;
  ctx.textAlign = 'center';
  ctx.font = `500 ${15 * u}px "JetBrains Mono Variable", monospace`;
  ctx.fillStyle = 'rgba(160, 176, 230, 0.78)';
  if ('letterSpacing' in ctx) ctx.letterSpacing = `${5 * u}px`;
  ctx.fillText('A STUDY IN CELESTIAL MOTION', w / 2, titleY + titleSize * 0.86);
  if ('letterSpacing' in ctx) ctx.letterSpacing = '0px';
  ctx.globalAlpha = 1;

  // ── Ring geometry ───────────────────────────────────────────
  const radius = Math.max(0, (isPortrait ? w * 0.225 : Math.min(w * 0.185, h * 0.195)) * outBack(clamp((t - 0.2) / 1.15), 1.1));
  const cx = w * 0.5;
  const cy = isPortrait ? h * 0.5 : h * 0.57;
  const tilt = -0.32 + Math.sin(t * 0.35) * 0.045;

  // atmospheric glow
  if (radius > 1) {
    const glow = ctx.createRadialGradient(cx, cy, radius * 0.6, cx, cy, radius * 3.6);
    glow.addColorStop(0, 'rgba(255, 112, 64, 0.20)');
    glow.addColorStop(0.35, 'rgba(92, 112, 255, 0.16)');
    glow.addColorStop(1, 'rgba(20, 30, 80, 0)');
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(cx, cy, radius * 3.6, 0, TAU);
    ctx.fill();
  }

  const rings = [
    { f: 1.42, w: 3.4, color: 'rgba(255, 180, 92, 0.92)' },
    { f: 1.62, w: 1.4, color: 'rgba(255, 214, 162, 0.55)' },
    { f: 1.84, w: 2.4, color: 'rgba(255, 104, 66, 0.72)' },
    { f: 2.06, w: 1.2, color: 'rgba(150, 172, 255, 0.55)' },
    { f: 2.26, w: 1.8, color: 'rgba(190, 206, 255, 0.28)' },
  ];

  const ringPoint = (factor, angle) => {
    const rx = radius * factor;
    const ry = rx * 0.29;
    const ex = Math.cos(angle) * rx;
    const ey = Math.sin(angle) * ry;
    return {
      x: cx + ex * Math.cos(tilt) - ey * Math.sin(tilt),
      y: cy + ex * Math.sin(tilt) + ey * Math.cos(tilt),
    };
  };

  const drawRingArc = (ring, start, end) => {
    if (radius < 1) return;
    const rx = radius * ring.f;
    ctx.save();
    ctx.strokeStyle = ring.color;
    ctx.lineWidth = ring.w * u;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.ellipse(cx, cy, rx, rx * 0.29, tilt, start, end);
    ctx.stroke();
    ctx.restore();
  };

  // ring particles, split into back / front halves
  const prand = rng(99);
  const particles = [];
  for (let i = 0; i < 34; i++) {
    const factor = 1.38 + prand() * 0.96;
    const phase = prand() * TAU;
    const speed = (0.16 + prand() * 0.42) * (prand() > 0.22 ? 1 : -1);
    const size = (1.6 + prand() * 2.5) * u;
    const tone = prand();
    particles.push({ factor, angle: (phase + t * speed) % TAU, size, tone });
  }
  const drawParticles = (front) => {
    if (radius < 1) return;
    for (const p of particles) {
      const isFront = Math.sin(p.angle) > 0;
      if (isFront !== front) continue;
      const pos = ringPoint(p.factor, p.angle);
      ctx.fillStyle = p.tone > 0.72 ? warm : p.tone > 0.4 ? '#FFE3BE' : blue;
      ctx.globalAlpha = front ? 0.95 : 0.65;
      ctx.beginPath();
      ctx.arc(pos.x, pos.y, p.size, 0, TAU);
      ctx.fill();
      ctx.globalAlpha = front ? 0.16 : 0.09;
      ctx.beginPath();
      ctx.arc(pos.x, pos.y, p.size * 3.2, 0, TAU);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
  };

  // ── Back half of the rings ──────────────────────────────────
  for (const ring of rings) drawRingArc(ring, Math.PI, TAU);
  drawParticles(false);

  // ── Planet ──────────────────────────────────────────────────
  if (radius > 1) {
    ctx.save();
    ctx.beginPath();
    ctx.arc(cx, cy, radius, 0, TAU);
    ctx.clip();

    const body = ctx.createRadialGradient(cx - radius * 0.4, cy - radius * 0.46, radius * 0.06, cx, cy, radius * 1.12);
    body.addColorStop(0, '#FFE7B4');
    body.addColorStop(0.2, '#FFB25F');
    body.addColorStop(0.44, '#FF5F3B');
    body.addColorStop(0.68, '#A1366F');
    body.addColorStop(0.88, '#2E2259');
    body.addColorStop(1, '#0B0D26');
    ctx.fillStyle = body;
    ctx.fillRect(cx - radius, cy - radius, radius * 2, radius * 2);

    // soft cloud bands that drift across the sphere
    ctx.globalAlpha = 0.13;
    ctx.fillStyle = '#FFE9C4';
    for (let i = 0; i < 4; i++) {
      const by = cy + Math.sin(t * 0.35 + i * 1.3) * radius * 0.04 + (i - 1.5) * radius * 0.22;
      ctx.beginPath();
      ctx.ellipse(cx, by, radius * 1.35, radius * 0.055, -0.18, 0, TAU);
      ctx.fill();
    }

    // cool rim light from the lower right
    ctx.globalAlpha = 1;
    const rim = ctx.createRadialGradient(cx - radius * 0.32, cy - radius * 0.36, radius * 0.55, cx, cy, radius * 1.03);
    rim.addColorStop(0, 'rgba(120, 150, 255, 0)');
    rim.addColorStop(0.72, 'rgba(120, 150, 255, 0.02)');
    rim.addColorStop(1, 'rgba(140, 170, 255, 0.62)');
    ctx.fillStyle = rim;
    ctx.fillRect(cx - radius, cy - radius, radius * 2, radius * 2);

    // specular gleam
    const gleam = ctx.createRadialGradient(cx - radius * 0.44, cy - radius * 0.5, 0, cx - radius * 0.44, cy - radius * 0.5, radius * 0.42);
    gleam.addColorStop(0, 'rgba(255, 250, 235, 0.55)');
    gleam.addColorStop(1, 'rgba(255, 250, 235, 0)');
    ctx.fillStyle = gleam;
    ctx.fillRect(cx - radius, cy - radius, radius * 2, radius * 2);
    ctx.restore();

    // crisp rim highlight
    ctx.save();
    ctx.strokeStyle = 'rgba(186, 206, 255, 0.45)';
    ctx.lineWidth = 1.5 * u;
    ctx.beginPath();
    ctx.arc(cx, cy, radius - 0.75 * u, 0.12, 1.45);
    ctx.stroke();
    ctx.restore();
  }

  // ── Front half of the rings ─────────────────────────────────
  for (const ring of rings) drawRingArc(ring, 0, Math.PI);
  drawParticles(true);

  // two shepherd moons riding the outer rings
  if (radius > 1) {
    const moonA = ringPoint(2.26, t * 0.55 + 0.4);
    ctx.fillStyle = '#DCE6FF';
    ctx.beginPath();
    ctx.arc(moonA.x, moonA.y, 7.5 * u, 0, TAU);
    ctx.fill();
    ctx.fillStyle = 'rgba(220,230,255,0.18)';
    ctx.beginPath();
    ctx.arc(moonA.x, moonA.y, 22 * u, 0, TAU);
    ctx.fill();

    const moonB = ringPoint(1.42, -t * 0.8 + 2.2);
    ctx.fillStyle = warm;
    ctx.beginPath();
    ctx.arc(moonB.x, moonB.y, 5.5 * u, 0, TAU);
    ctx.fill();
  }

  // ── HUD footer ──────────────────────────────────────────────
  const hudY = h - 58 * u;
  const hudP = smoothstep(0.8, 1.6, t);
  ctx.globalAlpha = hudP;
  ctx.font = `500 ${15 * u}px "JetBrains Mono Variable", monospace`;
  ctx.textBaseline = 'middle';
  ctx.textAlign = 'left';
  const blink = 0.55 + 0.45 * Math.sin(t * 3.2);
  ctx.fillStyle = `rgba(134, 239, 172, ${0.45 + 0.55 * blink})`;
  ctx.beginPath();
  ctx.arc(pad + 5 * u, hudY, 5 * u, 0, TAU);
  ctx.fill();
  ctx.fillStyle = 'rgba(218, 228, 255, 0.72)';
  ctx.fillText('ORBIT STABLE', pad + 22 * u, hudY);
  ctx.textAlign = 'right';
  ctx.fillStyle = 'rgba(160, 176, 230, 0.72)';
  ctx.fillText(`T+ ${t.toFixed(2).padStart(5, '0')} SEC`, w - pad, hudY);
  ctx.globalAlpha = 1;

  // ── Vignette + grain ────────────────────────────────────────
  const vignette = ctx.createRadialGradient(w / 2, h / 2, Math.min(w, h) * 0.32, w / 2, h / 2, Math.max(w, h) * 0.72);
  vignette.addColorStop(0, 'rgba(0, 0, 0, 0)');
  vignette.addColorStop(1, 'rgba(0, 0, 6, 0.55)');
  ctx.fillStyle = vignette;
  ctx.fillRect(0, 0, w, h);

  grain(ctx, w, h, 0.05, 23);
}
