import React, { useState } from 'react';
import { X } from 'lucide-react';
import { useEscape } from '../hooks/useEscape';

const DOCS = {
  privacidad: { title: 'Política de privacidad', src: './privacidad.html' },
  terminos: { title: 'Términos y condiciones', src: './terminos.html' }
};

// Muestra la política de privacidad y los términos dentro de la app (funciona igual en el APK).
export function LegalModal({ doc, onClose }) {
  useEscape(Boolean(doc), onClose);
  if (!doc) return null;
  const d = DOCS[doc];
  return (
    <div className="fixed inset-0 z-[70] flex items-center justify-center p-2 sm:p-4 bg-black/80" role="dialog" aria-modal="true" aria-label={d.title}>
      <div className="bg-slate-900 border border-slate-700 w-full max-w-2xl h-[90vh] rounded-2xl overflow-hidden flex flex-col">
        <div className="flex items-center justify-between px-4 py-3 border-b border-slate-800">
          <h2 className="text-sm font-black text-white">{d.title}</h2>
          <button onClick={onClose} aria-label="Cerrar" className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800"><X className="w-4 h-4" /></button>
        </div>
        <iframe src={d.src} title={d.title} className="flex-1 w-full bg-white" />
      </div>
    </div>
  );
}

export default function LegalLinks({ className = '' }) {
  const [doc, setDoc] = useState(null);
  return (
    <>
      <p className={`text-center text-[11px] text-slate-500 ${className}`}>
        <button type="button" onClick={() => setDoc('privacidad')} className="underline hover:text-slate-300">Privacidad</button>
        {' · '}
        <button type="button" onClick={() => setDoc('terminos')} className="underline hover:text-slate-300">Términos</button>
      </p>
      <LegalModal doc={doc} onClose={() => setDoc(null)} />
    </>
  );
}
