// CODE TYPE-ON — crisp terminal window with staggered output.
function render(ctx, w, h, t, env) {
  const u = Math.min(w, h) / 1080;
  ctx.fillStyle = '#0B0C0F';
  ctx.fillRect(0, 0, w, h);

  const cardW = Math.min(w * 0.84, 1400 * u);
  const cardH = Math.min(h * 0.72, 740 * u);
  const x = (w - cardW) / 2;
  const y = (h - cardH) / 2;

  const enter = ease.outExpo(clamp(t / 0.8));
  ctx.save();
  ctx.translate(w / 2, h / 2);
  ctx.scale(lerp(0.95, 1, enter), lerp(0.95, 1, enter));
  ctx.translate(-w / 2, -h / 2);

  // Window body
  ctx.fillStyle = '#14161B';
  ctx.beginPath();
  ctx.roundRect(x, y, cardW, cardH, 20 * u);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.1)';
  ctx.lineWidth = 1.5;
  ctx.stroke();

  // Title bar
  ctx.fillStyle = '#1A1D24';
  ctx.beginPath();
  ctx.roundRect(x, y, cardW, 56 * u, [20 * u, 20 * u, 0, 0]);
  ctx.fill();

  const dots = ['#FF5F56', '#FFBD2E', '#27C93F'];
  for (let i = 0; i < 3; i++) {
    ctx.fillStyle = dots[i];
    ctx.beginPath();
    ctx.arc(x + (32 + i * 24) * u, y + 28 * u, 7 * u, 0, TAU);
    ctx.fill();
  }

  ctx.fillStyle = '#7E8694';
  ctx.font = `500 ${Math.round(17 * u)}px "JetBrains Mono Variable"`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('framecode — export', w / 2, y + 28 * u);

  // Lines
  const cmd = '$ npx framecode render scene.js --4k';
  const chars = Math.floor(ease.outQuad(clamp((t - 0.3) / 1.4)) * cmd.length);
  const padL = x + 44 * u;
  const lineH = 44 * u;
  let curY = y + 108 * u;

  ctx.textAlign = 'left';
  ctx.textBaseline = 'top';
  ctx.font = `500 ${Math.round(25 * u)}px "JetBrains Mono Variable"`;
  ctx.fillStyle = '#EAE5DC';
  ctx.fillText(cmd.slice(0, chars), padL, curY);

  // Blinking cursor
  if (Math.floor(t * 2.5) % 2 === 0 && t < 2.2) {
    const cw = ctx.measureText(cmd.slice(0, chars)).width;
    ctx.fillStyle = '#FF6736';
    ctx.fillRect(padL + cw + 4 * u, curY + 2 * u, 13 * u, 26 * u);
  }

  const logs = [
    { at: 1.9, color: '#7FD4FF', text: '▸ Compiling AST & preloading 4 font families…' },
    { at: 2.5, color: '#BFCBDB', text: '▸ Encoding 240 frames (3840×2160 @ 60fps)' },
    { at: 3.3, color: '#6EE7A8', text: '✓ Exported scene-3840x2160.mp4 (18.4 MB)' },
  ];

  for (let i = 0; i < logs.length; i++) {
    const log = logs[i];
    if (t >= log.at) {
      const alpha = clamp((t - log.at) / 0.25);
      ctx.globalAlpha = alpha;
      ctx.fillStyle = log.color;
      ctx.fillText(log.text, padL, curY + (i + 1.5) * lineH);
    }
  }
  ctx.globalAlpha = 1;
  ctx.restore();
}
