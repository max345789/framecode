import { BUNDLED_FONTS } from './registry';

let preloadPromise: Promise<void> | null = null;

/**
 * Explicitly preload all bundled scene font families so first frames and fast
 * video exports never fall back to system fonts while a face is lazy-loaded.
 */
export function ensureSceneFontsLoaded(): Promise<void> {
  if (typeof document === 'undefined') return Promise.resolve();
  const fonts = (document as Document & { fonts?: FontFaceSet }).fonts;
  if (!fonts) return Promise.resolve();
  if (preloadPromise) return preloadPromise;

  const loads: Promise<FontFace[]>[] = [];
  for (const spec of BUNDLED_FONTS) {
    for (const descriptor of spec.descriptors) {
      try {
        loads.push(fonts.load(descriptor));
      } catch {
        // Ignore invalid/unsupported font descriptors in non-standard environments.
      }
    }
  }

  preloadPromise = Promise.allSettled(loads)
    .then(() => fonts.ready)
    .then(() => undefined);

  return preloadPromise;
}
