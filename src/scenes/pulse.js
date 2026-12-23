// PULSE SPECTRUM — deterministic frequency bars & peak markers.
function render(ctx, w, h, t, env) {
  const u = Math.min(w, h) / 1080;
  ctx.fillStyle = '#0D0E12';
  ctx.fillRect(0, 0, w, h);

  // Subtle horizontal baseline grid
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.05)';
  ctx.lineWidth = 1;
  for (let i = 1; i < 6; i++) {
    const y = (h / 6) * i;
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(w, y);
    ctx.stroke();
  }

  const count = Math.max(24, Math.floor(w / (36 * u)));
  const span = w * 0.78;
  const startX = (w - span) / 2;
  const step = span / count;
  const barW = Math.max(4, step * 0.56);
  const baseY = h * 0.66;
  const maxH = h * 0.42;

  for (let i = 0; i < count; i++) {
    const norm = i / (count - 1);
    const wave1 = Math.sin(norm * 6.5 - t * 3.4);
    const wave2 = Math.cos(norm * 13 + t * 2.1);
    const envBell = Math.sin(norm * Math.PI);
    const level = clamp((0.28 + 0.38 * wave1 + 0.22 * wave2) * (0.45 + 0.55 * envBell), 0.06, 1);
    const barH = level * maxH;
    const x = startX + i * step + (step - barW) / 2;

    const isPeak = level > 0.72;
    ctx.fillStyle = isPeak ? '#FF6736' : 'rgba(234, 229, 220, 0.85)';
    ctx.beginPath();
    ctx.roundRect(x, baseY - barH, barW, barH, barW / 2);
    ctx.fill();

    // Reflection bar
    ctx.fillStyle = isPeak ? 'rgba(255, 103, 54, 0.22)' : 'rgba(234, 229, 220, 0.12)';
    ctx.beginPath();
    ctx.roundRect(x, baseY + 10 * u, barW, barH * 0.28, barW / 2);
    ctx.fill();
  }

  // Header label
  ctx.fillStyle = '#EAE5DC';
  ctx.font = `600 ${Math.round(32 * u)}px "Space Grotesk Variable"`;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'top';
  ctx.fillText('PULSE 01', w * 0.11, h * 0.12);

  ctx.fillStyle = '#8B95A2';
  ctx.font = `500 ${Math.round(18 * u)}px "JetBrains Mono Variable"`;
  ctx.textAlign = 'right';
  ctx.fillText(`${env.fps} FPS · ${t.toFixed(2)}s`, w * 0.89, h * 0.13);

  grain(ctx, w, h, 0.045, Math.floor(t * 24));
}
