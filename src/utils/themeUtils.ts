export type ThemeMode = 'light' | 'dark';

export const THEME_STORAGE_KEY = 'nyayadesk_theme_mode';

export function readInitialThemeMode(): ThemeMode {
  if (typeof window === 'undefined') return 'light';
  try {
    const saved = window.localStorage.getItem(THEME_STORAGE_KEY);
    if (saved === 'dark' || saved === 'light') {
      return saved;
    }
  } catch {
    // Ignore storage read errors
  }
  return 'light';
}

export function persistAndApplyThemeMode(mode: ThemeMode): void {
  if (typeof document !== 'undefined') {
    const root = document.documentElement;
    if (mode === 'dark') {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
  }
  try {
    window.localStorage.setItem(THEME_STORAGE_KEY, mode);
  } catch {
    // Ignore storage write errors
  }
}

interface Rgb {
  r: number;
  g: number;
  b: number;
}

function parseHex(hex: string): Rgb {
  const clean = hex.replace('#', '').trim();
  if (!/^[0-9A-Fa-f]{6}$/.test(clean)) {
    return { r: 139, g: 30, b: 36 };
  }
  return {
    r: parseInt(clean.slice(0, 2), 16),
    g: parseInt(clean.slice(2, 4), 16),
    b: parseInt(clean.slice(4, 6), 16),
  };
}

function toHex({ r, g, b }: Rgb): string {
  const clamp = (n: number) => Math.max(0, Math.min(255, Math.round(n)));
  return `#${[clamp(r), clamp(g), clamp(b)]
    .map((v) => v.toString(16).padStart(2, '0'))
    .join('')}`;
}

function mixRgb(a: Rgb, b: Rgb, weightB: number): Rgb {
  return {
    r: a.r + (b.r - a.r) * weightB,
    g: a.g + (b.g - a.g) * weightB,
    b: a.b + (b.b - a.b) * weightB,
  };
}

function relativeLuminance({ r, g, b }: Rgb): number {
  const channel = (c: number) => {
    const s = c / 255;
    return s <= 0.03928 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4);
  };
  return 0.2126 * channel(r) + 0.7152 * channel(g) + 0.0722 * channel(b);
}

export interface AdaptiveBrandTokens {
  primaryFill: string;
  onPrimary: string;
  accentText: string;
  secondaryAccentText: string;
  primaryTint: string;
  secondaryTint: string;
}

/**
 * Ensures white-label brand primary & secondary colors preserve crisp WCAG AA contrast
 * on both warm ivory Light Mode surfaces and deep slate Dark Mode surfaces.
 */
export function computeAdaptiveBrandTokens(
  primaryHex: string,
  secondaryHex: string,
  themeMode: ThemeMode
): AdaptiveBrandTokens {
  const pRgb = parseHex(primaryHex);
  const sRgb = parseHex(secondaryHex);
  const white: Rgb = { r: 255, g: 255, b: 255 };
  const darkInk: Rgb = { r: 28, g: 25, b: 23 };

  if (themeMode === 'dark') {
    const pLum = relativeLuminance(pRgb);
    const fillRgb = pLum < 0.05 ? mixRgb(pRgb, white, 0.22) : pRgb;
    const fillHex = toHex(fillRgb);
    const onPrimary = relativeLuminance(fillRgb) > 0.45 ? '#111827' : '#FFFFFF';

    let accentRgb = pRgb;
    let step = 0.42;
    while (relativeLuminance(accentRgb) < 0.34 && step <= 0.85) {
      accentRgb = mixRgb(pRgb, white, step);
      step += 0.08;
    }

    let secRgb = sRgb;
    let sStep = 0.38;
    while (relativeLuminance(secRgb) < 0.36 && sStep <= 0.85) {
      secRgb = mixRgb(sRgb, white, sStep);
      sStep += 0.08;
    }

    return {
      primaryFill: fillHex,
      onPrimary,
      accentText: toHex(accentRgb),
      secondaryAccentText: toHex(secRgb),
      primaryTint: `rgba(${Math.round(accentRgb.r)}, ${Math.round(accentRgb.g)}, ${Math.round(accentRgb.b)}, 0.18)`,
      secondaryTint: `rgba(${Math.round(secRgb.r)}, ${Math.round(secRgb.g)}, ${Math.round(secRgb.b)}, 0.16)`,
    };
  }

  // Light Mode
  const pLum = relativeLuminance(pRgb);
  const accentRgb = pLum > 0.38 ? mixRgb(pRgb, darkInk, 0.35) : pRgb;
  const sLum = relativeLuminance(sRgb);
  const secRgb = sLum > 0.42 ? mixRgb(sRgb, darkInk, 0.32) : sRgb;
  const onPrimary = pLum > 0.45 ? '#1C1917' : '#FFFFFF';

  return {
    primaryFill: toHex(pRgb),
    onPrimary,
    accentText: toHex(accentRgb),
    secondaryAccentText: toHex(secRgb),
    primaryTint: `rgba(${pRgb.r}, ${pRgb.g}, ${pRgb.b}, 0.09)`,
    secondaryTint: `rgba(${sRgb.r}, ${sRgb.g}, ${sRgb.b}, 0.11)`,
  };
}
