// METRIC REVEAL — editorial KPI counter & animated trend line.
function render(ctx, w, h, t, env) {
  const u = Math.min(w, h) / 1080;
  ctx.fillStyle = '#F3EFE7';
  ctx.fillRect(0, 0, w, h);

  const enter = ease.outExpo(clamp(t / 1.4));
  const chartP = ease.inOutCubic(clamp((t - 0.35) / 2.2));
  const padX = w * 0.1;

  // Eyebrow
  ctx.fillStyle = '#FF6736';
  ctx.font = `600 ${Math.round(20 * u)}px "JetBrains Mono Variable"`;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'top';
  ctx.fillText('NET RETENTION · Q4', padX, h * 0.13);

  // Animated big figure
  const val = lerp(84.2, 128.4, ease.outCubic(clamp(t / 2.0)));
  ctx.fillStyle = '#161513';
  ctx.font = `600 ${Math.round(156 * u)}px "Space Grotesk Variable"`;
  ctx.fillText(`${val.toFixed(1)}%`, padX, h * 0.19 + (1 - enter) * 28 * u);

  ctx.fillStyle = '#6B655B';
  ctx.font = `400 ${Math.round(28 * u)}px "Inter Variable"`;
  ctx.fillText('+14.2 pts vs prior quarter', padX, h * 0.37);

  // Chart area
  const cx0 = padX;
  const cx1 = w - padX;
  const cy0 = h * 0.52;
  const cy1 = h * 0.84;

  // Horizontal grid lines
  ctx.strokeStyle = 'rgba(22, 21, 19, 0.08)';
  ctx.lineWidth = 1.5;
  for (let i = 0; i <= 3; i++) {
    const y = lerp(cy0, cy1, i / 3);
    ctx.beginPath();
    ctx.moveTo(cx0, y);
    ctx.lineTo(cx1, y);
    ctx.stroke();
  }

  const pts = [0.18, 0.24, 0.21, 0.38, 0.44, 0.53, 0.49, 0.68, 0.76, 0.92];
  const visibleCount = Math.max(2, Math.floor(chartP * (pts.length - 1)) + 1);

  ctx.save();
  ctx.beginPath();
  ctx.rect(cx0, cy0 - 20 * u, (cx1 - cx0) * chartP, cy1 - cy0 + 40 * u);
  ctx.clip();

  // Area fill
  const areaGrad = ctx.createLinearGradient(0, cy0, 0, cy1);
  areaGrad.addColorStop(0, 'rgba(255, 103, 54, 0.24)');
  areaGrad.addColorStop(1, 'rgba(255, 103, 54, 0)');
  ctx.beginPath();
  for (let i = 0; i < pts.length; i++) {
    const x = lerp(cx0, cx1, i / (pts.length - 1));
    const y = lerp(cy1, cy0, pts[i]);
    if (i === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  }
  ctx.lineTo(cx1, cy1);
  ctx.lineTo(cx0, cy1);
  ctx.closePath();
  ctx.fillStyle = areaGrad;
  ctx.fill();

  // Stroke line
  ctx.beginPath();
  for (let i = 0; i < pts.length; i++) {
    const x = lerp(cx0, cx1, i / (pts.length - 1));
    const y = lerp(cy1, cy0, pts[i]);
    if (i === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  }
  ctx.strokeStyle = '#FF6736';
  ctx.lineWidth = Math.max(3, 5 * u);
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';
  ctx.stroke();
  ctx.restore();

  // Live endpoint dot
  const tipX = lerp(cx0, cx1, chartP);
  const exactIdx = chartP * (pts.length - 1);
  const i0 = Math.min(pts.length - 1, Math.floor(exactIdx));
  const i1 = Math.min(pts.length - 1, i0 + 1);
  const tipVal = lerp(pts[i0], pts[i1], exactIdx - i0);
  const tipY = lerp(cy1, cy0, tipVal);

  if (visibleCount > 1) {
    ctx.fillStyle = '#FF6736';
    ctx.beginPath();
    ctx.arc(tipX, tipY, 8 * u, 0, TAU);
    ctx.fill();
    ctx.strokeStyle = '#F3EFE7';
    ctx.lineWidth = 3 * u;
    ctx.stroke();
  }

  grain(ctx, w, h, 0.035, 3);
}
