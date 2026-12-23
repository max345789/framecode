const REMIX_PALETTES = [
  { bgDark: '#0D1017', bgLight: '#F2EFE9', accent: '#3B82F6', secondary: '#93C5FD' },
  { bgDark: '#121014', bgLight: '#F5EFEF', accent: '#E11D48', secondary: '#FDA4AF' },
  { bgDark: '#0E1311', bgLight: '#EEF4F0', accent: '#10B981', secondary: '#6EE7B7' },
  { bgDark: '#14110D', bgLight: '#F6F2E9', accent: '#F59E0B', secondary: '#FDE68A' },
  { bgDark: '#101014', bgLight: '#F0F1F5', accent: '#6366F1', secondary: '#A5B4FC' },
  { bgDark: '#140F0D', bgLight: '#F4EDE8', accent: '#FF6736', secondary: '#FDBA74' },
];

function hexLuminance(hex: string): number {
  const clean = hex.replace('#', '');
  const full =
    clean.length === 3
      ? clean
          .split('')
          .map((c) => c + c)
          .join('')
      : clean;
  const r = parseInt(full.slice(0, 2), 16) / 255;
  const g = parseInt(full.slice(2, 4), 16) / 255;
  const b = parseInt(full.slice(4, 6), 16) / 255;
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

/**
 * Deterministically remix a scene's color palette and rng() seeds while
 * preserving dark/light luminance roles.
 */
export function remixSceneCode(code: string, step = 1): string {
  const palette = REMIX_PALETTES[Math.abs(step) % REMIX_PALETTES.length];
  let accentCount = 0;

  let next = code.replace(/#([0-9a-fA-F]{6}|[0-9a-fA-F]{3})\b/g, (match) => {
    const lum = hexLuminance(match);
    if (lum < 0.08) return palette.bgDark;
    if (lum > 0.85) return palette.bgLight;
    accentCount++;
    return accentCount % 2 === 1 ? palette.accent : palette.secondary;
  });

  next = next.replace(/\brng\(\s*(\d+)\s*\)/g, (_m, num) => {
    const n = Number.parseInt(num, 10);
    return `rng(${((n + 17) % 997) + 1})`;
  });

  return next;
}
