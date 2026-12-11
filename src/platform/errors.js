// Reporte automático de errores: si la app falla en el celular de alguien, queda registrado
// (en la nube: colección errorReports de Firebase; en la demo: en este navegador).
import { sendErrorReport } from '../services/firebase';

const MAX_PER_SESSION = 5;
const seen = new Set();
let sent = 0;
let context = () => ({});
let cloud = false;

const IGNORE = [/ResizeObserver loop/i, /Network ?Error|Failed to fetch|Load failed/i, /AbortError/i, /chrome-extension:/i];

export function setErrorContext(fn, isCloud) { context = fn; cloud = isCloud; }

export function reportError(error, extra = {}) {
  try {
    const message = String(error?.message || error || 'Error desconocido').slice(0, 1800);
    if (IGNORE.some(re => re.test(message))) return;
    const key = message.slice(0, 200);
    if (seen.has(key) || sent >= MAX_PER_SESSION) return;
    seen.add(key);
    sent += 1;
    const ctx = context() || {};
    const report = {
      message,
      stack: String(error?.stack || extra.componentStack || '').slice(0, 4000),
      url: String(window.location.pathname + window.location.search).slice(0, 300),
      userAgent: String(navigator.userAgent).slice(0, 300),
      appVersion: String(import.meta.env.VITE_APP_VERSION || ''),
      coachId: ctx.coachId || null,
      role: ctx.role || null
    };
    if (cloud) {
      sendErrorReport(report).catch(() => {});
    } else {
      const list = JSON.parse(localStorage.getItem('nexcoach_errors') || '[]');
      list.unshift({ ...report, createdAt: new Date().toISOString() });
      localStorage.setItem('nexcoach_errors', JSON.stringify(list.slice(0, 20)));
    }
  } catch { /* nunca romper la app por reportar */ }
}

export function installErrorReporting() {
  if (typeof window === 'undefined' || window.__nexcoachErrors) return;
  window.__nexcoachErrors = true;
  window.addEventListener('error', (e) => reportError(e.error || e.message));
  window.addEventListener('unhandledrejection', (e) => reportError(e.reason));
}
