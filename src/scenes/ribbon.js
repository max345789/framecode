// SILK RIBBON — flowing multi-strand parametric waves.
function render(ctx, w, h, t, env) {
  const u = Math.min(w, h) / 1080;
  ctx.fillStyle = '#0D0E13';
  ctx.fillRect(0, 0, w, h);

  const strands = 18;
  const steps = 90;
  const phase = env.progress * TAU;

  for (let s = 0; s < strands; s++) {
    const k = s / (strands - 1);
    ctx.beginPath();
    for (let i = 0; i <= steps; i++) {
      const p = i / steps;
      const x = lerp(-w * 0.05, w * 1.05, p);
      const waveA = Math.sin(p * 4.2 + phase + k * 1.8) * (130 * u);
      const waveB = Math.cos(p * 2.4 - phase + k * 0.9) * (75 * u);
      const y = h * 0.5 + waveA + waveB + (k - 0.5) * 140 * u;
      if (i === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }

    const accent = Math.pow(Math.sin(k * Math.PI), 2);
    ctx.strokeStyle = s % 4 === 0
      ? `rgba(255, 103, 54, ${lerp(0.25, 0.85, accent)})`
      : `rgba(234, 229, 220, ${lerp(0.08, 0.36, accent)})`;
    ctx.lineWidth = lerp(1.2, 3.2, accent) * u;
    ctx.stroke();
  }

  grain(ctx, w, h, 0.045, 11);
}
