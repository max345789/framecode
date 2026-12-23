// KINETIC TYPE — a typographic motion study.
// Edit anything, then press Ctrl/⌘ + Enter to run. Open "API" for helpers.

function render(ctx, w, h, t, env) {
  const { outExpo, outCubic, inOutCubic } = ease;
  const u = Math.min(w, h) / 1080;
  const S = Math.min(w * 0.195, h * 0.31);       // display type size
  const padX = w * 0.07;
  const paper = '#F2EDE2';
  const ink = '#161513';
  const flame = '#FF5B2C';
  const cobalt = '#2440FF';

  // ── Backdrop ────────────────────────────────────────────────
  ctx.fillStyle = paper;
  ctx.fillRect(0, 0, w, h);

  // faint column rules
  ctx.strokeStyle = 'rgba(22, 21, 19, 0.08)';
  ctx.lineWidth = 1;
  for (let i = 1; i < 4; i++) {
    ctx.beginPath();
    ctx.moveTo((w / 4) * i, 0);
    ctx.lineTo((w / 4) * i, h);
    ctx.stroke();
  }

  // warm vignette
  const vignette = ctx.createRadialGradient(w * 0.5, h * 0.5, h * 0.25, w * 0.5, h * 0.5, Math.max(w, h) * 0.78);
  vignette.addColorStop(0, 'rgba(255, 220, 180, 0)');
  vignette.addColorStop(1, 'rgba(120, 80, 40, 0.12)');
  ctx.fillStyle = vignette;
  ctx.fillRect(0, 0, w, h);

  // ── Header ──────────────────────────────────────────────────
  const topY = h * 0.072;
  const headP = outCubic(clamp(t / 0.7));
  ctx.globalAlpha = headP;
  ctx.font = `500 ${16 * u}px "JetBrains Mono Variable", monospace`;
  ctx.textBaseline = 'middle';
  ctx.textAlign = 'left';
  ctx.fillStyle = flame;
  ctx.beginPath();
  ctx.arc(padX + 6 * u, topY, 6 * u, 0, TAU);
  ctx.fill();
  ctx.fillStyle = ink;
  ctx.fillText('FRAMECODE / MOTION STUDY 001', padX + 24 * u, topY);
  ctx.textAlign = 'right';
  ctx.fillStyle = 'rgba(22, 21, 19, 0.58)';
  ctx.fillText(`${w} × ${h}  ·  ${env.fps} FPS`, w - padX, topY);

  // animated hairline
  const lineP = outExpo(clamp((t - 0.05) / 0.95));
  ctx.strokeStyle = 'rgba(22, 21, 19, 0.22)';
  ctx.lineWidth = Math.max(1, 1.5 * u);
  ctx.beginPath();
  ctx.moveTo(padX, topY + 30 * u);
  ctx.lineTo(padX + (w - padX * 2) * lineP, topY + 30 * u);
  ctx.stroke();
  ctx.globalAlpha = 1;

  // ── Orbit ring + satellite ──────────────────────────────────
  const enter = outExpo(clamp((t - 0.12) / 1.05));
  const isPortrait = env.aspect === '9:16';
  const R = (isPortrait ? w * 0.31 : Math.min(w, h) * 0.235) * outExpo(clamp((t - 0.2) / 1.15));
  const cx = lerp(w + S * 1.2, isPortrait ? w * 0.64 : w * 0.73, enter);
  const cy = (isPortrait ? h * 0.43 : h * 0.48) + Math.sin(t * 1.2) * 9 * u;
  const orbitR = R * 1.4;

  ctx.save();
  ctx.strokeStyle = 'rgba(22, 21, 19, 0.28)';
  ctx.lineWidth = 1.5 * u;
  ctx.setLineDash([2 * u, 9 * u]);
  ctx.lineDashOffset = -t * 26 * u;
  ctx.beginPath();
  ctx.arc(cx, cy, orbitR, 0, TAU);
  ctx.stroke();
  ctx.restore();

  // ── Flame disc ──────────────────────────────────────────────
  if (R > 0.5) {
    const pulse = 1 + Math.sin(t * 2.4) * 0.012;
    ctx.save();
    ctx.translate(cx, cy);
    ctx.scale(pulse, pulse);

    // soft shadow under the disc
    ctx.save();
    ctx.globalAlpha = 0.12;
    ctx.fillStyle = '#3b1a08';
    ctx.beginPath();
    ctx.ellipse(18 * u, 26 * u, R, R, 0, 0, TAU);
    ctx.fill();
    ctx.restore();

    // main circle
    const grad = ctx.createLinearGradient(-R, -R, R, R);
    grad.addColorStop(0, '#FF7A3D');
    grad.addColorStop(1, '#FF4B1F');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(0, 0, R, 0, TAU);
    ctx.fill();

    // rotating sparkle cut-out
    const sparkP = outCubic(clamp((t - 0.62) / 0.75));
    if (sparkP > 0) {
      const outer = R * 0.48 * sparkP * (1 + Math.sin(t * 3.1) * 0.035);
      const inner = outer * 0.24;
      const rot = t * 0.45 - 0.2;
      ctx.fillStyle = paper;
      ctx.beginPath();
      for (let i = 0; i < 8; i++) {
        const a = rot + (i * Math.PI) / 4;
        const r = i % 2 === 0 ? outer : inner;
        const px = Math.cos(a) * r;
        const py = Math.sin(a) * r;
        if (i === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.closePath();
      ctx.fill();

      // inner ink dot
      ctx.fillStyle = ink;
      ctx.beginPath();
      ctx.arc(0, 0, R * 0.075, 0, TAU);
      ctx.fill();
    }
    ctx.restore();

    // cobalt satellite on the orbit
    const satA = t * 0.9 - 0.9;
    const sx = cx + Math.cos(satA) * orbitR;
    const sy = cy + Math.sin(satA) * orbitR;
    ctx.fillStyle = cobalt;
    ctx.beginPath();
    ctx.arc(sx, sy, 20 * u, 0, TAU);
    ctx.fill();
    ctx.fillStyle = paper;
    ctx.beginPath();
    ctx.arc(sx - 5 * u, sy - 5 * u, 5 * u, 0, TAU);
    ctx.fill();
  }

  // ── Headline ────────────────────────────────────────────────
  ctx.save();
  ctx.font = `700 ${S}px "Space Grotesk Variable", sans-serif`;
  ctx.textBaseline = 'alphabetic';
  ctx.textAlign = 'left';

  const lineH = S * 0.8;
  const blockH = lineH * 2 + S * 0.76;
  const top = (isPortrait ? h * 0.53 : h * 0.52) - blockH / 2;
  const baselines = [top + S * 0.76, top + S * 0.76 + lineH, top + S * 0.76 + lineH * 2];
  const words = ['MAKE', 'IT', 'MOVE'];

  words.forEach((word, i) => {
    const p = outExpo(clamp((t - 0.18 - i * 0.17) / 0.95));
    const y = baselines[i];
    ctx.save();
    // per-line reveal mask
    ctx.beginPath();
    ctx.rect(padX - 12 * u, y - S * 0.9, w, S * 1.06);
    ctx.clip();
    ctx.translate(0, (1 - p) * S * 1.25);

    if (i === 1) {
      // outlined word + flame dot
      ctx.strokeStyle = ink;
      ctx.lineWidth = Math.max(2, S * 0.02);
      ctx.lineJoin = 'round';
      ctx.strokeText(word, padX, y);
      const ww = ctx.measureText(word).width;
      ctx.fillStyle = flame;
      ctx.beginPath();
      ctx.arc(padX + ww + S * 0.18, y - S * 0.09, S * 0.075, 0, TAU);
      ctx.fill();
    } else {
      ctx.fillStyle = ink;
      ctx.fillText(word, padX, y);
      if (i === 2) {
        const ww = ctx.measureText(word).width;
        ctx.fillStyle = flame;
        ctx.fillText('.', padX + ww, y);
      }
    }
    ctx.restore();
  });
  ctx.restore();

  // ── Scrolling ticker ────────────────────────────────────────
  const barH = 74 * u;
  const barP = outExpo(clamp((t - 0.05) / 0.8));
  const barY = h - barH * barP;
  ctx.save();
  ctx.beginPath();
  ctx.rect(0, barY, w, barH * barP + 1);
  ctx.clip();
  ctx.fillStyle = ink;
  ctx.fillRect(0, barY, w, barH);

  ctx.font = `600 ${21 * u}px "JetBrains Mono Variable", monospace`;
  ctx.textBaseline = 'middle';
  ctx.textAlign = 'left';
  const ticker = 'CODE  →  FRAME  →  MOTION  →  EXPORT  →  ';
  const tickerW = ctx.measureText(ticker).width;
  const offset = (t * 95 * u) % tickerW;
  ctx.fillStyle = paper;
  for (let x = -offset; x < w; x += tickerW) {
    ctx.fillText(ticker, x, barY + barH / 2 + 1);
  }
  ctx.restore();

  // ── Film grain ──────────────────────────────────────────────
  grain(ctx, w, h, 0.055, 11);
}
