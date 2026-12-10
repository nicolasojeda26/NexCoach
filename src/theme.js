// Aplica la marca del profe y las preferencias del alumno a toda la app (variables CSS).
import { DEFAULT_BRANDING, FONT_SCALES } from './domain/custom.js';

export function hexToRgb(hex) {
  let h = String(hex || '').trim().replace('#', '');
  if (h.length === 3) h = h.split('').map(c => c + c).join('');
  if (!/^[0-9a-f]{6}$/i.test(h)) return null;
  return [0, 2, 4].map(i => parseInt(h.slice(i, i + 2), 16));
}

const mix = (rgb, target, t) => rgb.map((c, i) => Math.round(c + (target[i] - c) * t));
const chan = (rgb) => rgb.join(' ');

// Luminancia relativa (WCAG) para elegir texto oscuro o claro encima del color de marca.
export function luminance(rgb) {
  const [r, g, b] = rgb.map(v => {
    const c = v / 255;
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

export function inkFor(hex) {
  const rgb = hexToRgb(hex);
  if (!rgb) return '#04070e';
  return luminance(rgb) > 0.3 ? '#04070e' : '#ffffff';
}

export const RADIUS_SCALES = { rounded: 1, soft: 0.6, square: 0.25 };

// Calcula todas las variables a partir de la configuración.
export function themeVars({ primary, accent, fontSize = 'md', radius = 'rounded' } = {}) {
  const p = hexToRgb(primary) || hexToRgb(DEFAULT_BRANDING.primary);
  const a = hexToRgb(accent) || hexToRgb(DEFAULT_BRANDING.accent);
  const white = [255, 255, 255];
  const black = [0, 0, 0];
  return {
    '--c-brand': chan(p),
    '--c-brand-300': chan(mix(p, white, 0.4)),
    '--c-brand-400': chan(mix(p, white, 0.2)),
    '--c-brand-500': chan(mix(p, black, 0.16)),
    '--c-brand-600': chan(mix(p, black, 0.32)),
    '--c-accent': chan(a),
    '--c-accent-400': chan(mix(a, white, 0.2)),
    '--c-accent-500': chan(mix(a, black, 0.17)),
    '--c-ink': chan(hexToRgb(inkFor(primary)) || [4, 7, 14]),
    '--font-scale': String(FONT_SCALES.find(f => f.id === fontSize)?.scale || 1),
    '--radius-scale': String(RADIUS_SCALES[radius] ?? 1)
  };
}

export function applyTheme({ primary, accent, theme = 'dark', fontSize, radius, appName } = {}) {
  if (typeof document === 'undefined') return;
  const root = document.documentElement;
  const vars = themeVars({ primary, accent, fontSize, radius });
  Object.entries(vars).forEach(([k, v]) => root.style.setProperty(k, v));
  root.dataset.theme = theme === 'light' ? 'light' : 'dark';
  const bar = theme === 'light' ? '#f1f5f9' : '#04070e';
  document.querySelectorAll('meta[name="theme-color"]').forEach(m => m.setAttribute('content', bar));
  if (appName) document.title = appName;
  // El arranque de la próxima apertura usa los mismos colores (sin "parpadeo" verde).
  try {
    localStorage.setItem('nexcoach:theme', JSON.stringify({ primary, accent, theme, fontSize, radius, appName }));
  } catch { /* sin almacenamiento */ }
}

// Al iniciar, antes de cargar datos: aplica el último tema usado en este dispositivo.
export function applySavedTheme() {
  try {
    const saved = JSON.parse(localStorage.getItem('nexcoach:theme') || 'null');
    if (saved) applyTheme(saved);
  } catch { /* nada */ }
}
