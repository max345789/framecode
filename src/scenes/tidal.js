// TIDAL — layered swells, a warm sun and a slow coastal rhythm.

function render(ctx, w, h, t, env) {
  const { outExpo, outBack, outCubic } = ease;
  const u = Math.min(w, h) / 1080;
  const isPortrait = env.aspect === '9:16';
  const isSquare = env.aspect === '1:1';
  const pad = w * (isPortrait ? 0.075 : 0.07);
  const cream = '#F4ECD8';
  const coral = '#FF6B4A';
  const aqua = '#8AE6D4';

  // ── Night-to-dusk backdrop ──────────────────────────────────
  const sky = ctx.createLinearGradient(0, 0, 0, h);
  sky.addColorStop(0, '#05141F');
  sky.addColorStop(0.38, '#0B2D3D');
  sky.addColorStop(0.62, '#12475A');
  sky.addColorStop(1, '#051622');
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, w, h);

  // ── Stars ───────────────────────────────────────────────────
  const sr = rng(17);
  for (let i = 0; i < 90; i++) {
    const sx = sr() * w;
    const sy = sr() * h * 0.54;
    const r = (0.5 + sr() * 1.4) * u;
    const ph = sr() * TAU;
    const sp = 0.5 + sr() * 1.6;
    ctx.globalAlpha = (0.2 + 0.5 * (0.5 + 0.5 * Math.sin(t * sp + ph))) * outCubic(clamp(t / 1.0));
    ctx.fillStyle = i % 8 === 0 ? '#FFE2B8' : '#DCEEF4';
    ctx.beginPath();
    ctx.arc(sx, sy, r, 0, TAU);
    ctx.fill();
  }
  ctx.globalAlpha = 1;

  // ── Sun ─────────────────────────────────────────────────────
  const sunX = isPortrait ? w * 0.64 : isSquare ? w * 0.73 : w * 0.745;
  const sunY = (isPortrait ? h * 0.405 : isSquare ? h * 0.345 : h * 0.43) + Math.sin(t * 0.7) * 7 * u;
  const sunR = Math.max(0, (isPortrait ? w * 0.2 : Math.min(w, h) * 0.145) * outBack(clamp((t - 0.15) / 1.2), 1.05));

  // halo
  const halo = ctx.createRadialGradient(sunX, sunY, sunR * 0.3, sunX, sunY, sunR * 3.6 + 1);
  halo.addColorStop(0, 'rgba(255, 150, 96, 0.42)');
  halo.addColorStop(0.42, 'rgba(255, 107, 74, 0.16)');
  halo.addColorStop(1, 'rgba(255, 107, 74, 0)');
  ctx.fillStyle = halo;
  ctx.beginPath();
  ctx.arc(sunX, sunY, sunR * 3.6, 0, TAU);
  ctx.fill();

  if (sunR > 0.5) {
    const orb = ctx.createRadialGradient(sunX - sunR * 0.3, sunY - sunR * 0.35, sunR * 0.1, sunX, sunY, sunR);
    orb.addColorStop(0, '#FFE3A6');
    orb.addColorStop(0.45, '#FFB05C');
    orb.addColorStop(1, '#FF5D40');
    ctx.fillStyle = orb;
    ctx.beginPath();
    ctx.arc(sunX, sunY, sunR, 0, TAU);
    ctx.fill();

    // thin orbit rings
    ctx.save();
    ctx.strokeStyle = 'rgba(244, 236, 216, 0.22)';
    ctx.lineWidth = 1.4 * u;
    ctx.setLineDash([3 * u, 10 * u]);
    ctx.lineDashOffset = t * 14 * u;
    ctx.beginPath();
    ctx.arc(sunX, sunY, sunR * 1.38, 0, TAU);
    ctx.stroke();
    ctx.restore();

    // glint
    ctx.fillStyle = 'rgba(255, 248, 228, 0.5)';
    ctx.beginPath();
    ctx.ellipse(sunX - sunR * 0.38, sunY - sunR * 0.42, sunR * 0.16, sunR * 0.09, -0.6, 0, TAU);
    ctx.fill();
  }

  // ── Typography ──────────────────────────────────────────────
  const eyebrowY = isPortrait ? h * 0.085 : h * 0.095;
  const eyebrowP = smoothstep(0.1, 0.8, t);
  ctx.save();
  ctx.globalAlpha = eyebrowP;
  ctx.fillStyle = coral;
  ctx.beginPath();
  ctx.arc(pad + 6 * u, eyebrowY, 6 * u, 0, TAU);
  ctx.fill();
  ctx.font = `500 ${15 * u}px "JetBrains Mono Variable", monospace`;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = 'rgba(244, 236, 216, 0.8)';
  ctx.fillText('MOTION STUDY 04 — OPEN WATER', pad + 24 * u, eyebrowY);
  ctx.textAlign = 'right';
  ctx.fillStyle = 'rgba(244, 236, 216, 0.45)';
  ctx.fillText(`${w} × ${h}`, w - pad, eyebrowY);
  ctx.restore();

  const titleSize = isPortrait ? Math.min(w * 0.38, h * 0.3) : Math.min(w * 0.26, h * 0.38);
  const baseY = isPortrait ? h * 0.235 : isSquare ? h * 0.42 : h * 0.44;
  const t1 = outExpo(clamp((t - 0.25) / 1.1));
  ctx.save();
  ctx.beginPath();
  ctx.rect(pad - 20 * u, baseY - titleSize * 1.05, w, titleSize * 1.35);
  ctx.clip();
  ctx.translate(0, (1 - t1) * titleSize * 1.15);
  ctx.font = `italic 400 ${titleSize}px "Instrument Serif", serif`;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'alphabetic';
  ctx.fillStyle = cream;
  ctx.fillText('Tidal', pad - 4 * u, baseY);
  // trailing coral dot inside the title lockup
  const titleW = ctx.measureText('Tidal').width;
  ctx.fillStyle = coral;
  ctx.beginPath();
  ctx.arc(pad + titleW + titleSize * 0.06, baseY - titleSize * 0.05, titleSize * 0.055, 0, TAU);
  ctx.fill();
  ctx.restore();

  const subP = smoothstep(0.65, 1.35, t);
  const subY = baseY + (isPortrait ? 62 : 56) * u;
  ctx.save();
  ctx.globalAlpha = subP;
  ctx.fillStyle = coral;
  ctx.fillRect(pad, subY - 1.5 * u, 42 * u, 3 * u);
  ctx.font = `500 ${15 * u}px "JetBrains Mono Variable", monospace`;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = 'rgba(244, 236, 216, 0.72)';
  ctx.fillText('A MEDITATION ON FLOW', pad + 58 * u, subY);
  ctx.restore();

  // ── Layered swells ──────────────────────────────────────────
  const layers = [
    { base: 0.6, amp: 0.022, freq: 1.05, speed: 0.62, phase: 0.4, top: '#55B8ADD9', bottom: '#1D7285', alpha: 0.92 },
    { base: 0.67, amp: 0.028, freq: 1.35, speed: -0.78, phase: 1.8, top: '#2F98A2', bottom: '#135A70', alpha: 0.96 },
    { base: 0.745, amp: 0.034, freq: 1.7, speed: 0.9, phase: 3.1, top: '#1F7E96', bottom: '#0C405B', alpha: 1 },
    { base: 0.82, amp: 0.04, freq: 2.1, speed: -1.02, phase: 4.6, top: '#175F82', bottom: '#082F4C', alpha: 1 },
    { base: 0.895, amp: 0.046, freq: 2.55, speed: 1.12, phase: 0.9, top: '#10486C', bottom: '#051F38', alpha: 1 },
    { base: 0.965, amp: 0.05, freq: 3.05, speed: -1.25, phase: 2.6, top: '#0A3656', bottom: '#03101F', alpha: 1 },
  ];

  const waveY = (layer, xn, tt) => {
    const l = layer;
    return (
      l.base * h -
      l.amp * h * (Math.sin(xn * l.freq * TAU + tt * l.speed + l.phase) + 0.42 * Math.sin(xn * l.freq * 2.3 * TAU - tt * l.speed * 0.6 + l.phase * 1.9))
    );
  };

  layers.forEach((layer, li) => {
    const rise = outCubic(clamp((t - 0.12 - li * 0.075) / 1.15));
    if (rise <= 0.001) return;
    const shiftY = (1 - rise) * h * 0.55;
    const tt = t + li * 3.7;

    ctx.save();
    ctx.globalAlpha = layer.alpha * rise;
    const grad = ctx.createLinearGradient(0, layer.base * h - layer.amp * h * 2, 0, h);
    grad.addColorStop(0, layer.top);
    grad.addColorStop(1, layer.bottom);

    ctx.beginPath();
    ctx.moveTo(0, h + 2);
    const steps = 96;
    ctx.lineTo(0, waveY(layer, 0, tt) + shiftY);
    for (let i = 1; i <= steps; i++) {
      const xn = i / steps;
      ctx.lineTo(xn * w, waveY(layer, xn, tt) + shiftY);
    }
    ctx.lineTo(w, h + 2);
    ctx.closePath();
    ctx.fillStyle = grad;
    ctx.fill();

    // crest highlight
    ctx.strokeStyle = li < 2 ? 'rgba(196, 246, 235, 0.5)' : 'rgba(160, 228, 224, 0.22)';
    ctx.lineWidth = (li < 2 ? 2.2 : 1.6) * u;
    ctx.lineJoin = 'round';
    ctx.beginPath();
    for (let i = 0; i <= steps; i++) {
      const xn = i / steps;
      const y = waveY(layer, xn, tt) + shiftY;
      if (i === 0) ctx.moveTo(0, y);
      else ctx.lineTo(xn * w, y);
    }
    ctx.stroke();
    ctx.restore();
  });

  // ── Soft glints riding the foreground water ─────────────────
  const gr = rng(53);
  ctx.save();
  for (let i = 0; i < 22; i++) {
    const gx = gr() * w;
    const gy = h * (0.76 + gr() * 0.2);
    const gw = (8 + gr() * 28) * u;
    const ph = gr() * TAU;
    const gl = 0.5 + 0.5 * Math.sin(t * 1.4 + ph);
    ctx.globalAlpha = 0.12 + 0.24 * gl * outCubic(clamp((t - 0.9) / 1.2));
    ctx.strokeStyle = '#CFF5ED';
    ctx.lineWidth = 1.6 * u;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(gx, gy);
    ctx.lineTo(gx + gw * (0.6 + 0.4 * gl), gy + Math.sin(ph) * 2 * u);
    ctx.stroke();
  }
  ctx.restore();

  // ── Footer HUD ──────────────────────────────────────────────
  const hudP = smoothstep(0.9, 1.6, t);
  const hudY = h - 48 * u;
  ctx.save();
  ctx.globalAlpha = hudP;
  ctx.font = `500 ${14 * u}px "JetBrains Mono Variable", monospace`;
  ctx.textBaseline = 'middle';
  ctx.textAlign = 'left';
  ctx.fillStyle = 'rgba(244, 236, 216, 0.78)';
  ctx.fillText(`T+ ${t.toFixed(2).padStart(5, '0')} SEC`, pad, hudY);
  ctx.textAlign = 'right';
  ctx.fillStyle = 'rgba(244, 236, 216, 0.55)';
  ctx.fillText('FRAMECODE / TIDAL', w - pad, hudY);

  // progress line
  const lineY = hudY + 22 * u;
  ctx.strokeStyle = 'rgba(244, 236, 216, 0.2)';
  ctx.lineWidth = 2 * u;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(pad, lineY);
  ctx.lineTo(w - pad, lineY);
  ctx.stroke();
  const p = outCubic(clamp(t / env.duration));
  ctx.strokeStyle = aqua;
  ctx.beginPath();
  ctx.moveTo(pad, lineY);
  ctx.lineTo(pad + (w - pad * 2) * p, lineY);
  ctx.stroke();
  ctx.fillStyle = cream;
  ctx.beginPath();
  ctx.arc(pad + (w - pad * 2) * p, lineY, 4.5 * u, 0, TAU);
  ctx.fill();
  ctx.restore();

  // ── Grain ───────────────────────────────────────────────────
  grain(ctx, w, h, 0.055, 41);
}
