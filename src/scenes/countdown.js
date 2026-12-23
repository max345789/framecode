// FILM LEADER — tactile 3-2-1 cinema countdown with sweeping radar arc.
function render(ctx, w, h, t, env) {
  const u = Math.min(w, h) / 1080;
  ctx.fillStyle = '#181816';
  ctx.fillRect(0, 0, w, h);

  const cx = w / 2;
  const cy = h / 2;
  const radius = Math.min(w, h) * 0.31;
  const secProgress = t % 1;
  const count = Math.max(1, Math.ceil(env.duration - t));

  // Crosshairs
  ctx.strokeStyle = 'rgba(234, 229, 220, 0.12)';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(cx, 0);
  ctx.lineTo(cx, h);
  ctx.moveTo(0, cy);
  ctx.lineTo(w, cy);
  ctx.stroke();

  // Outer ring
  ctx.strokeStyle = 'rgba(234, 229, 220, 0.35)';
  ctx.lineWidth = 3 * u;
  ctx.beginPath();
  ctx.arc(cx, cy, radius, 0, TAU);
  ctx.stroke();

  // Inner ring
  ctx.strokeStyle = 'rgba(234, 229, 220, 0.18)';
  ctx.lineWidth = 1.5 * u;
  ctx.beginPath();
  ctx.arc(cx, cy, radius * 0.82, 0, TAU);
  ctx.stroke();

  // Sweeping wedge
  const angle = -Math.PI / 2 + secProgress * TAU;
  ctx.fillStyle = 'rgba(255, 103, 54, 0.18)';
  ctx.beginPath();
  ctx.moveTo(cx, cy);
  ctx.arc(cx, cy, radius, -Math.PI / 2, angle);
  ctx.closePath();
  ctx.fill();

  // Sweep arm
  ctx.strokeStyle = '#FF6736';
  ctx.lineWidth = 3 * u;
  ctx.beginPath();
  ctx.moveTo(cx, cy);
  ctx.lineTo(cx + Math.cos(angle) * radius, cy + Math.sin(angle) * radius);
  ctx.stroke();

  // Big numeral
  ctx.fillStyle = '#EAE5DC';
  ctx.font = `600 ${Math.round(240 * u)}px "Space Grotesk Variable"`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(String(count), cx, cy + 10 * u);

  grain(ctx, w, h, 0.08, Math.floor(t * 24));
}
