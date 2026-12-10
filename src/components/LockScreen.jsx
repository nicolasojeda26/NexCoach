import React from 'react';
import { Lock, CreditCard, MessageCircle } from 'lucide-react';
import { formatDate } from '../utils/helpers';
import { openExternal } from '../platform/native';

// Lo que ve el alumno bloqueado en cualquier pantalla que no sea "Mi cuota" o "Mi perfil".
export default function LockScreen({ access, coach, onGoToPayments }) {
  const p = access.payment;
  const title = access.reason === 'unpaid'
    ? 'Tu acceso está pausado por una cuota pendiente'
    : access.reason === 'disabled' ? 'Tu cuenta está desactivada' : 'Tu acceso está pausado';
  const text = access.reason === 'unpaid'
    ? `La cuota de ${p?.monthPeriod || 'tu plan'} venció el ${formatDate(p?.dueDate)}. Apenas la pagues se vuelve a habilitar todo: rutina, entrenamiento, videos y hábitos.`
    : 'Tu profe pausó el acceso a la app. Escribile para resolverlo.';

  return (
    <div className="max-w-lg mx-auto mt-6 sm:mt-12 p-6 sm:p-8 rounded-3xl bg-slate-900/90 border border-rose-500/30 text-center space-y-4 animate-fadeIn" role="alert">
      <div className="w-14 h-14 mx-auto rounded-2xl bg-rose-500/15 border border-rose-500/30 flex items-center justify-center">
        <Lock className="w-7 h-7 text-rose-300" aria-hidden="true" />
      </div>
      <h1 className="text-lg sm:text-xl font-black text-white">{title}</h1>
      <p className="text-sm text-slate-300">{text}</p>
      {p && access.reason === 'unpaid' && (
        <div className="text-3xl font-black text-white font-mono">${Number(p.amount || 0).toLocaleString('es-AR')}</div>
      )}
      <div className="flex flex-col sm:flex-row gap-2 justify-center pt-2">
        {access.reason === 'unpaid' && (
          <button onClick={onGoToPayments} className="btn-volt flex items-center justify-center gap-2 px-5 py-3 rounded-2xl text-sm font-black">
            <CreditCard className="w-4 h-4" aria-hidden="true" />Pagar mi cuota
          </button>
        )}
        {coach?.phone && (
          <button onClick={() => openExternal(`https://wa.me/${coach.phone.replace(/[^0-9]/g, '')}?text=${encodeURIComponent('Hola profe! Tengo el acceso a la app pausado, ¿me ayudás?')}`)}
            className="flex items-center justify-center gap-2 px-5 py-3 rounded-2xl text-sm font-bold text-slate-200 border border-slate-700">
            <MessageCircle className="w-4 h-4" aria-hidden="true" />Escribirle al profe
          </button>
        )}
      </div>
    </div>
  );
}
