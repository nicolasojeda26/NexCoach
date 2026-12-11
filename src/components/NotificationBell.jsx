import React, { useEffect, useRef, useState } from 'react';
import { Bell, BellRing, CheckCheck, X, Loader2 } from 'lucide-react';
import { pushSupport, pushPermission } from '../platform/push';

const ago = (iso) => {
  const t = Date.parse(iso || '');
  if (!t) return '';
  const min = Math.round((Date.now() - t) / 60000);
  if (min < 1) return 'recién';
  if (min < 60) return `hace ${min} min`;
  const h = Math.round(min / 60);
  if (h < 24) return `hace ${h} h`;
  const d = Math.round(h / 24);
  return d === 1 ? 'ayer' : `hace ${d} días`;
};

// Campanita con los avisos de la app (y el botón para activar las notificaciones push).
export default function NotificationBell({ items = [], onOpenItem, onMarkAllRead, onEnablePush, pushEnabled }) {
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const ref = useRef(null);
  const unread = items.filter(n => !n.read).length;
  const support = pushSupport();

  useEffect(() => {
    if (!open) return undefined;
    const close = (e) => { if (ref.current && !ref.current.contains(e.target)) setOpen(false); };
    const esc = (e) => { if (e.key === 'Escape') setOpen(false); };
    document.addEventListener('pointerdown', close);
    document.addEventListener('keydown', esc);
    return () => { document.removeEventListener('pointerdown', close); document.removeEventListener('keydown', esc); };
  }, [open]);

  const enable = async () => { setBusy(true); try { await onEnablePush(); } finally { setBusy(false); } };

  return (
    <div className="relative" ref={ref}>
      <button onClick={() => setOpen(o => !o)} aria-expanded={open} aria-label={`Avisos${unread ? `: ${unread} sin leer` : ''}`} data-testid="bell"
        className="relative p-2 rounded-xl text-slate-300 hover:text-white hover:bg-dark-900 border border-slate-800 transition-colors">
        {unread ? <BellRing className="w-4 h-4 text-volt" aria-hidden="true" /> : <Bell className="w-4 h-4" aria-hidden="true" />}
        {unread > 0 && <span className="absolute -top-1.5 -right-1.5 min-w-[1.1rem] h-[1.1rem] px-1 rounded-full bg-rose-500 text-white text-[10px] font-black flex items-center justify-center">{unread > 9 ? '9+' : unread}</span>}
      </button>
      {open && (
        <div className="absolute right-0 mt-2 w-[min(92vw,22rem)] rounded-2xl bg-slate-900 border border-slate-700 shadow-2xl z-50 overflow-hidden" role="dialog" aria-label="Avisos">
          <div className="flex items-center justify-between px-4 py-3 border-b border-slate-800">
            <strong className="text-sm text-white">Avisos</strong>
            <div className="flex items-center gap-1">
              {unread > 0 && (
                <button onClick={onMarkAllRead} className="flex items-center gap-1 px-2 py-1 rounded-lg text-[11px] font-bold text-slate-300 hover:text-white hover:bg-slate-800">
                  <CheckCheck className="w-3.5 h-3.5" aria-hidden="true" />Marcar leídos
                </button>
              )}
              <button onClick={() => setOpen(false)} aria-label="Cerrar avisos" className="p-1 rounded-lg text-slate-400 hover:text-white"><X className="w-4 h-4" /></button>
            </div>
          </div>
          <ul className="max-h-[60vh] overflow-y-auto divide-y divide-slate-800">
            {!items.length && <li className="px-4 py-6 text-center text-xs text-slate-500">No tenés avisos.</li>}
            {items.map(n => (
              <li key={n.id}>
                <button onClick={() => { setOpen(false); onOpenItem(n); }} data-notification={n.kind || ''}
                  className={`w-full text-left px-4 py-3 hover:bg-slate-800/60 flex gap-2.5 ${n.read ? '' : 'bg-volt/5'}`}>
                  <span className={`mt-1.5 w-2 h-2 rounded-full shrink-0 ${n.read ? 'bg-transparent' : 'bg-volt'}`} aria-hidden="true" />
                  <span className="min-w-0">
                    <strong className="block text-xs text-white">{n.title}</strong>
                    {n.body && <span className="block text-[11px] text-slate-400 mt-0.5">{n.body}</span>}
                    {n.createdAt && !n.hideTime && <span className="block text-[10px] text-slate-500 mt-1">{ago(n.createdAt)}</span>}
                  </span>
                </button>
              </li>
            ))}
          </ul>
          <div className="px-4 py-3 border-t border-slate-800 text-[11px]">
            {pushEnabled || pushPermission() === 'granted' ? (
              <span className="text-emerald-400 font-semibold">✓ Notificaciones activadas en este dispositivo</span>
            ) : support.ok ? (
              <button onClick={enable} disabled={busy} className="w-full flex items-center justify-center gap-1.5 py-2 rounded-xl btn-volt font-black">
                {busy ? <Loader2 className="w-3.5 h-3.5 animate-spin" aria-hidden="true" /> : <BellRing className="w-3.5 h-3.5" aria-hidden="true" />}
                Activar notificaciones en este dispositivo
              </button>
            ) : (
              <span className="text-slate-500">{support.reason}</span>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
