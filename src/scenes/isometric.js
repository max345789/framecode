// ISO GRID — wave-animated isometric diamond tiles.
function render(ctx, w, h, t, env) {
  const u = Math.min(w, h) / 1080;
  ctx.fillStyle = '#111216';
  ctx.fillRect(0, 0, w, h);

  const cols = 9;
  const rows = 9;
  const tileW = 86 * u;
  const tileH = 44 * u;
  const originX = w / 2;
  const originY = h / 2 - (rows * tileH) / 2 + 40 * u;

  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const dx = c - (cols - 1) / 2;
      const dy = r - (rows - 1) / 2;
      const dist = Math.hypot(dx, dy);
      const wave = Math.sin(dist * 0.9 - env.progress * TAU * 2);
      const lift = wave * 28 * u;

      const cx = originX + (c - r) * (tileW * 0.54);
      const cy = originY + (c + r) * (tileH * 0.54) - lift;
      const highlight = clamp((wave + 1) / 2);

      // Diamond top face
      ctx.beginPath();
      ctx.moveTo(cx, cy - tileH / 2);
      ctx.lineTo(cx + tileW / 2, cy);
      ctx.lineTo(cx, cy + tileH / 2);
      ctx.lineTo(cx - tileW / 2, cy);
      ctx.closePath();

      const rCol = Math.round(lerp(30, 255, highlight * highlight));
      const gCol = Math.round(lerp(33, 103, highlight * highlight));
      const bCol = Math.round(lerp(42, 54, highlight * highlight));
      ctx.fillStyle = `rgb(${rCol}, ${gCol}, ${bCol})`;
      ctx.fill();

      ctx.strokeStyle = 'rgba(255, 255, 255, 0.12)';
      ctx.lineWidth = 1;
      ctx.stroke();
    }
  }

  grain(ctx, w, h, 0.05, 7);
}
