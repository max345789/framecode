// BLOOM — a generative botanical poster that unfolds petal by petal.

function render(ctx, w, h, t, env) {
  const { outExpo, outBack, outCubic } = ease;
  const u = Math.min(w, h) / 1080;
  const isPortrait = env.aspect === '9:16';
  const isSquare = env.aspect === '1:1';
  const ink = '#2C1424';
  const flame = '#FF5B2C';
  const pad = w * (isPortrait ? 0.075 : 0.07);

  // ── Blush backdrop ──────────────────────────────────────────
  ctx.fillStyle = '#F6E7DC';
  ctx.fillRect(0, 0, w, h);
  const wash = ctx.createRadialGradient(w * 0.7, h * 0.42, 0, w * 0.62, h * 0.48, Math.max(w, h) * 0.8);
  wash.addColorStop(0, 'rgba(255, 205, 176, 0.85)');
  wash.addColorStop(0.45, 'rgba(250, 216, 205, 0.35)');
  wash.addColorStop(1, 'rgba(243, 223, 212, 0)');
  ctx.fillStyle = wash;
  ctx.fillRect(0, 0, w, h);

  // decorative hairline circle
  const ringP = outCubic(clamp((t - 0.1) / 1.4));
  ctx.save();
  ctx.strokeStyle = 'rgba(44, 20, 36, 0.10)';
  ctx.lineWidth = 1.2 * u;
  ctx.beginPath();
  ctx.arc(w * 0.5, h * 0.5, Math.min(w, h) * 0.46 * ringP, 0, TAU);
  ctx.stroke();
  ctx.restore();

  // ── Flower geometry ─────────────────────────────────────────
  let fx, fy, R;
  if (isPortrait) {
    fx = w * 0.5;
    fy = h * 0.36;
    R = Math.min(w * 0.42, h * 0.26);
  } else if (isSquare) {
    fx = w * 0.71;
    fy = h * 0.36;
    R = h * 0.34;
  } else {
    fx = w * 0.705;
    fy = h * 0.49;
    R = Math.min(w * 0.245, h * 0.445);
  }

  // soft shadow pool behind the bloom
  const shade = ctx.createRadialGradient(fx + 20 * u, fy + 28 * u, R * 0.2, fx + 20 * u, fy + 28 * u, R * 1.35);
  shade.addColorStop(0, 'rgba(122, 42, 82, 0.18)');
  shade.addColorStop(0.6, 'rgba(122, 42, 82, 0.06)');
  shade.addColorStop(1, 'rgba(122, 42, 82, 0)');
  ctx.fillStyle = shade;
  ctx.beginPath();
  ctx.arc(fx + 20 * u, fy + 28 * u, R * 1.35, 0, TAU);
  ctx.fill();

  // drifting pollen specks
  const pr = rng(88);
  for (let i = 0; i < 32; i++) {
    const bx = fx + (pr() - 0.5) * R * 3.1;
    const by = fy + (pr() - 0.5) * R * 2.5;
    const rad = (1.5 + pr() * 3.2) * u;
    const ph = pr() * TAU;
    const kind = pr();
    const alpha = 0.16 + 0.3 * (0.5 + 0.5 * Math.sin(t * 0.9 + ph));
    ctx.globalAlpha = alpha * clamp((t - 0.15) / 1);
    ctx.fillStyle = kind > 0.66 ? '#FF8A4C' : kind > 0.33 ? '#E0447A' : '#7A2E5E';
    ctx.beginPath();
    ctx.arc(bx + Math.sin(t * 0.5 + ph) * 18 * u, by + Math.cos(t * 0.42 + ph) * 20 * u, rad, 0, TAU);
    ctx.fill();
  }
  ctx.globalAlpha = 1;

  // ── Build the flower ────────────────────────────────────────
  const pop = outBack(clamp((t - 0.08) / 1.15), 1.35);
  const sway = Math.sin(t * 0.55) * 0.02;

  const petal = (angle, len, wid, color, growth, phase) => {
    if (growth <= 0.001) return;
    const L = len * growth * (1 + 0.025 * Math.sin(t * 1.3 + phase));
    const W = wid * (0.68 + 0.32 * clamp(growth));
    ctx.save();
    ctx.rotate(angle);
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.bezierCurveTo(W, -L * 0.16, W * 1.03, -L * 0.66, 0, -L);
    ctx.bezierCurveTo(-W * 1.03, -L * 0.66, -W, -L * 0.16, 0, 0);
    ctx.closePath();
    ctx.fillStyle = color;
    ctx.fill();

    const gloss = ctx.createLinearGradient(0, 0, 0, -L);
    gloss.addColorStop(0, 'rgba(70, 16, 46, 0.30)');
    gloss.addColorStop(0.32, 'rgba(70, 16, 46, 0.05)');
    gloss.addColorStop(0.72, 'rgba(255, 255, 255, 0.08)');
    gloss.addColorStop(1, 'rgba(255, 255, 255, 0.34)');
    ctx.fillStyle = gloss;
    ctx.fill();

    ctx.lineWidth = 1.2 * u;
    ctx.strokeStyle = 'rgba(255, 244, 234, 0.38)';
    ctx.stroke();

    ctx.beginPath();
    ctx.moveTo(0, -L * 0.1);
    ctx.lineTo(0, -L * 0.86);
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.22)';
    ctx.lineWidth = 1.4 * u;
    ctx.stroke();
    ctx.restore();
  };

  const outerColors = ['#FF6B4A', '#EF3F78', '#FF9B3D', '#C3346A', '#FF7C5A', '#E8503E', '#F26A8D', '#FF8A47'];
  const midColors = ['#FFC552', '#FF8B57', '#FFB07A', '#FF7890', '#FFD472', '#FF9D55'];
  const innerColors = ['#FFE8B4', '#FFC969', '#FFB27B', '#FFDEA0', '#FFD08A'];

  if (pop > 0.001) {
    ctx.save();
    ctx.translate(fx, fy);
    ctx.rotate(sway);
    ctx.scale(pop, pop);

    // outer ring — 16 broad petals
    for (let i = 0; i < 16; i++) {
      const angle = (i / 16) * TAU + 0.14 + t * 0.035 + Math.sin(t * 0.8 + i) * 0.018;
      const growth = outBack(clamp((t - 0.16 - i * 0.035) / 0.95), 1.05);
      petal(angle, R * (0.96 + 0.04 * Math.sin(i * 2.1)), R * 0.345, outerColors[i % outerColors.length], growth, i);
    }

    // middle ring — 12 petals rotating the other way
    for (let i = 0; i < 12; i++) {
      const angle = (i / 12) * TAU - 0.22 - t * 0.05 + Math.sin(t * 0.9 + i * 1.7) * 0.02;
      const growth = outBack(clamp((t - 0.42 - i * 0.04) / 0.85), 1.15);
      petal(angle, R * 0.68, R * 0.275, midColors[i % midColors.length], growth, i + 5);
    }

    // inner ring — 9 short petals
    for (let i = 0; i < 9; i++) {
      const angle = (i / 9) * TAU + 0.36 + t * 0.075;
      const growth = outBack(clamp((t - 0.68 - i * 0.05) / 0.75), 1.2);
      petal(angle, R * 0.42, R * 0.24, innerColors[i % innerColors.length], growth, i + 11);
    }

    // seed head
    const heartP = outBack(clamp((t - 0.82) / 0.7), 1.6);
    if (heartP > 0.001) {
      ctx.save();
      ctx.scale(heartP, heartP);
      const heart = ctx.createRadialGradient(-R * 0.03, -R * 0.04, 0, 0, 0, R * 0.16);
      heart.addColorStop(0, '#7A2A5A');
      heart.addColorStop(1, '#3C1534');
      ctx.fillStyle = heart;
      ctx.beginPath();
      ctx.arc(0, 0, R * 0.155, 0, TAU);
      ctx.fill();

      // stamens
      for (let i = 0; i < 18; i++) {
        const a = (i / 18) * TAU + t * 0.25;
        const rr = R * (0.085 + 0.045 * (i % 2));
        ctx.fillStyle = i % 2 === 0 ? '#FFD36B' : '#FF9E4F';
        ctx.beginPath();
        ctx.arc(Math.cos(a) * rr, Math.sin(a) * rr, 4.2 * u, 0, TAU);
        ctx.fill();
      }
      ctx.fillStyle = '#2A0F25';
      ctx.beginPath();
      ctx.arc(0, 0, R * 0.038, 0, TAU);
      ctx.fill();
      ctx.fillStyle = 'rgba(255,255,255,0.35)';
      ctx.beginPath();
      ctx.arc(-R * 0.03, -R * 0.045, R * 0.018, 0, TAU);
      ctx.fill();
      ctx.restore();
    }
    ctx.restore();
  }

  // ── Typography ──────────────────────────────────────────────
  const eyebrowP = smoothstep(0.2, 0.85, t);
  const y1P = outExpo(clamp((t - 0.35) / 1.0));
  const y2P = outExpo(clamp((t - 0.52) / 1.0));

  const T1 = isPortrait ? Math.min(w * 0.18, h * 0.105) : Math.min(w * 0.105, h * 0.15);
  const T2 = T1 * 1.12;
  let eyebrowY, base1, base2;
  if (isPortrait) {
    eyebrowY = h * 0.675;
    base1 = h * 0.77;
    base2 = h * 0.875;
  } else if (isSquare) {
    eyebrowY = h * 0.6;
    base1 = h * 0.725;
    base2 = h * 0.875;
  } else {
    eyebrowY = h * 0.455;
    base1 = h * 0.6;
    base2 = h * 0.775;
  }

  // eyebrow
  ctx.save();
  ctx.globalAlpha = eyebrowP;
  ctx.fillStyle = flame;
  ctx.beginPath();
  ctx.arc(pad + 6 * u, eyebrowY, 6 * u, 0, TAU);
  ctx.fill();
  ctx.font = `500 ${15 * u}px "JetBrains Mono Variable", monospace`;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = 'rgba(44, 20, 36, 0.72)';
  ctx.fillText('SEASON 03  —  NEW GROWTH', pad + 24 * u, eyebrowY);
  ctx.restore();

  // line 1 — "In full" in serif italic
  ctx.save();
  ctx.beginPath();
  ctx.rect(pad - 10 * u, base1 - T1 * 1.08, w, T1 * 1.34);
  ctx.clip();
  ctx.translate(0, (1 - y1P) * T1 * 1.25);
  ctx.font = `italic 400 ${T1}px "Instrument Serif", serif`;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'alphabetic';
  ctx.fillStyle = ink;
  ctx.fillText('In full', pad, base1);
  ctx.restore();

  // line 2 — "BLOOM" in heavy grotesk
  ctx.save();
  ctx.beginPath();
  ctx.rect(pad - 10 * u, base2 - T2 * 0.98, w, T2 * 1.22);
  ctx.clip();
  ctx.translate(0, (1 - y2P) * T2 * 1.25);
  ctx.font = `700 ${T2}px "Space Grotesk Variable", sans-serif`;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'alphabetic';
  ctx.fillStyle = ink;
  ctx.fillText('BLOOM', pad, base2);
  // accent period
  const bloomW = ctx.measureText('BLOOM').width;
  ctx.fillStyle = '#EF3F78';
  ctx.fillText('.', pad + bloomW, base2);
  ctx.restore();

  // footer meta
  const metaP = smoothstep(0.75, 1.45, t);
  const metaY = h - (isPortrait ? 70 : 52) * u;
  ctx.save();
  ctx.globalAlpha = metaP;
  ctx.strokeStyle = 'rgba(44, 20, 36, 0.18)';
  ctx.lineWidth = 1.2 * u;
  ctx.beginPath();
  ctx.moveTo(pad, metaY - 26 * u);
  ctx.lineTo(w - pad, metaY - 26 * u);
  ctx.stroke();
  ctx.font = `500 ${14 * u}px "JetBrains Mono Variable", monospace`;
  ctx.textBaseline = 'middle';
  ctx.fillStyle = 'rgba(44, 20, 36, 0.6)';
  ctx.textAlign = 'left';
  ctx.fillText('BOTANICAL SERIES / VOL. 03', pad, metaY);
  ctx.textAlign = 'right';
  ctx.fillText(`${env.fps} FPS  ·  ${w} × ${h}`, w - pad, metaY);
  ctx.restore();

  // ── Grain ───────────────────────────────────────────────────
  grain(ctx, w, h, 0.05, 37);
}
