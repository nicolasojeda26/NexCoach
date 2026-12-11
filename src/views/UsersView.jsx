import React, { useState } from 'react';
import { Users, ShieldCheck, UserCheck, Lock, Unlock, Send, Search, MailCheck, UserX, Info, UserPlus, Dumbbell, Copy } from 'lucide-react';
import Avatar from '../components/Avatar';
import { computeAccess, ACCESS_LABELS } from '../domain/access';
import { todayISO, formatDate } from '../utils/helpers';
import { openExternal } from '../platform/native';

const ROLE_INFO = [
  { icon: ShieldCheck, title: 'Profe (administrador)', items: ['Alumnos, planes, rutinas y plantillas', 'Cobros, Mercado Pago y bloqueos', 'Videoteca, correcciones y reportes'] },
  { icon: Dumbbell, title: 'Ayudante (otro entrenador)', items: ['Alumnos, rutinas, seguimiento y clases', 'Mensajes y correcciones de video', 'No ve cuotas, caja ni configuración'] },
  { icon: UserCheck, title: 'Alumno', items: ['Su rutina, entrenar y registrar cargas', 'Sus hábitos, fotos, videos y perfil', 'Su cuota: pagar y avisar el pago'] }
];

export default function UsersView({ appState, mode, onUpdateStudent, createInvite, onOpenStudent, notify, createStaffInvite, onUpdateStaff }) {
  const [staffName, setStaffName] = useState('');
  const [staffCode, setStaffCode] = useState(null);
  const staff = appState.staff || [];
  const [search, setSearch] = useState('');
  const [busyId, setBusyId] = useState(null);
  const today = todayISO();
  const isCloud = mode === 'cloud';

  const rows = appState.students
    .filter(s => s.name.toLowerCase().includes(search.toLowerCase()) || (s.accountEmail || s.email || '').toLowerCase().includes(search.toLowerCase()))
    .map(s => ({ s, access: computeAccess(s, appState.payments, appState.coach, today) }));
  const blockedCount = rows.filter(r => r.access.blocked).length;
  const linkedCount = appState.students.filter(s => s.linkedUid).length;

  const setOverride = (s, value) => onUpdateStudent({ ...s, accessOverride: value || null });
  const toggleAccount = (s) => {
    const disable = !s.accountDisabled;
    if (disable && !window.confirm(`¿Desactivar la cuenta de ${s.name}? No va a poder entrar a la app hasta que la reactives. Sus datos se conservan.`)) return;
    onUpdateStudent({ ...s, accountDisabled: disable });
  };

  const invite = async (s) => {
    setBusyId(s.id);
    try {
      const code = s.inviteCode || await createInvite(s);
      const link = `${window.location.origin}/?invite=${code}`;
      const msg = encodeURIComponent(`Hola ${s.name}! 👋 Te invito a la app de entrenamiento.\n\nEntrá a ${link} y creá tu cuenta con este código: *${code}*\n\nAhí vas a ver tu rutina, tu cuota y tu progreso. 💪`);
      openExternal(`https://wa.me/${(s.phone || '').replace(/[^0-9]/g, '')}?text=${msg}`);
    } catch (err) {
      notify(err.message, 'error');
    } finally { setBusyId(null); }
  };

  return (
    <div className="space-y-6 animate-fadeIn pb-24">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
        <div>
          <h1 className="text-xl sm:text-2xl font-black text-white tracking-tight flex items-center gap-2">
            <Users className="w-6 h-6 text-emerald-400" aria-hidden="true" />Usuarios y accesos
          </h1>
          <p className="text-xs text-slate-400 mt-1">
            {appState.students.length} alumnos • {linkedCount} con cuenta • {blockedCount} bloqueados
          </p>
        </div>
        <label className="relative sm:w-72">
          <span className="sr-only">Buscar alumno</span>
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" aria-hidden="true" />
          <input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Buscar por nombre o email"
            className="w-full pl-9 pr-3 py-2.5 rounded-xl bg-slate-900 border border-slate-800 text-white text-xs focus:outline-none focus:border-emerald-500" />
        </label>
      </div>

      {/* Roles */}
      <div className="grid sm:grid-cols-3 gap-3">
        {ROLE_INFO.map(r => (
          <div key={r.title} className="p-4 rounded-2xl bg-slate-900/80 border border-slate-800">
            <strong className="text-sm text-white flex items-center gap-2"><r.icon className="w-4 h-4 text-emerald-400" aria-hidden="true" />{r.title}</strong>
            <ul className="mt-2 space-y-1 text-[11px] text-slate-400 list-disc pl-5">
              {r.items.map(i => <li key={i}>{i}</li>)}
            </ul>
          </div>
        ))}
      </div>
      {/* Ayudantes */}
      <section className="p-4 rounded-2xl bg-slate-900/80 border border-slate-800 space-y-3" data-testid="staff">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <strong className="text-sm text-white flex items-center gap-2"><Dumbbell className="w-4 h-4 text-emerald-400" aria-hidden="true" />Ayudantes ({staff.filter(x => x.active !== false && !x.pending).length})</strong>
          <form className="flex gap-2" onSubmit={async (e) => {
            e.preventDefault();
            if (!staffName.trim()) return;
            try {
              const code = await createStaffInvite(staffName.trim());
              setStaffCode({ code, name: staffName.trim() });
              setStaffName('');
            } catch (err) { notify(err.message, 'error'); }
          }}>
            <input value={staffName} onChange={(e) => setStaffName(e.target.value)} placeholder="Nombre del ayudante" aria-label="Nombre del ayudante"
              className="px-3 py-2 rounded-xl bg-slate-950 border border-slate-800 text-white text-xs focus:outline-none focus:border-emerald-500" />
            <button type="submit" className="flex items-center gap-1 px-3 py-2 rounded-xl bg-emerald-500 text-night text-xs font-black"><UserPlus className="w-3.5 h-3.5" aria-hidden="true" />Invitar ayudante</button>
          </form>
        </div>
        {staffCode && (
          <div className="p-3 rounded-xl bg-emerald-500/10 border border-emerald-500/30 text-xs text-emerald-100 space-y-2" role="status">
            <p>Código para <strong>{staffCode.name}</strong>: <span className="font-mono font-black tracking-widest text-white" data-testid="staff-code">{staffCode.code}</span>. Tiene que crear su cuenta como "Ayudante" con este código.</p>
            <div className="flex gap-2">
              <button onClick={() => openExternal(`https://wa.me/?text=${encodeURIComponent(`Hola ${staffCode.name}! Te sumo como ayudante en la app. Entrá a ${window.location.origin}/?staff=${staffCode.code} y creá tu cuenta con el código *${staffCode.code}*.`)}`)}
                className="flex items-center gap-1 px-3 py-1.5 rounded-lg bg-emerald-500 text-night font-black"><Send className="w-3.5 h-3.5" aria-hidden="true" />Mandar por WhatsApp</button>
              <button onClick={async () => { try { await navigator.clipboard.writeText(staffCode.code); notify('Código copiado'); } catch { /* nada */ } }}
                className="flex items-center gap-1 px-3 py-1.5 rounded-lg border border-emerald-500/40 font-bold"><Copy className="w-3.5 h-3.5" aria-hidden="true" />Copiar</button>
            </div>
          </div>
        )}
        {staff.length > 0 ? (
          <ul className="divide-y divide-slate-800">
            {staff.map(m => (
              <li key={m.id} className="py-2 flex flex-wrap items-center justify-between gap-2 text-xs">
                <span>
                  <strong className="text-white">{m.name || m.email}</strong>
                  <span className="block text-[11px] text-slate-400">{m.pending ? `Invitación enviada · código ${m.inviteCode}` : `${m.email || ''}${m.active === false ? ' · desactivado' : ' · activo'}`}</span>
                </span>
                {!m.pending && (
                  <button onClick={() => onUpdateStaff({ ...m, active: m.active === false })}
                    className={`px-3 py-1.5 rounded-lg border font-bold ${m.active === false ? 'border-emerald-500/40 text-emerald-300' : 'border-rose-500/40 text-rose-300'}`}>
                    {m.active === false ? 'Reactivar' : 'Desactivar'}
                  </button>
                )}
              </li>
            ))}
          </ul>
        ) : <p className="text-[11px] text-slate-500">Si trabajás con otro entrenador, invitalo: va a poder ver y armar rutinas de tus alumnos, sin acceso a la plata.</p>}
      </section>

      {!isCloud && (
        <p className="flex items-start gap-2 text-[11px] text-slate-400 p-3 rounded-2xl border border-dashed border-slate-700">
          <Info className="w-4 h-4 shrink-0 text-slate-500" aria-hidden="true" />
          En la demo no hay cuentas reales: con la app en la nube cada alumno crea su usuario con el código que le mandás por WhatsApp y entra con su email y contraseña.
        </p>
      )}

      <div className="space-y-2">
        {rows.length === 0 && <p className="text-xs text-slate-400 p-4 text-center border border-dashed border-slate-800 rounded-2xl">No hay alumnos que coincidan.</p>}
        {rows.map(({ s, access }) => {
          const account = s.linkedUid
            ? { label: s.accountDisabled ? 'Cuenta desactivada' : 'Cuenta activa', detail: s.accountEmail, cls: s.accountDisabled ? 'text-rose-300' : 'text-emerald-300', icon: s.accountDisabled ? UserX : MailCheck }
            : s.inviteCode
              ? { label: 'Invitación enviada', detail: `Código ${s.inviteCode}`, cls: 'text-amber-300', icon: Send }
              : { label: 'Sin cuenta', detail: isCloud ? 'Todavía no lo invitaste' : 'Demo', cls: 'text-slate-400', icon: UserX };
          const AccIcon = account.icon;
          const override = s.accessOverride || '';
          return (
            <div key={s.id} className={`p-3.5 rounded-2xl bg-slate-900/85 border ${access.blocked ? 'border-rose-500/40' : 'border-slate-800'} grid grid-cols-1 lg:grid-cols-12 gap-3 items-center ${s.status === 'inactive' ? 'opacity-60' : ''}`}>
              <button type="button" onClick={() => onOpenStudent(s.id)} className="lg:col-span-3 flex items-center gap-3 text-left min-w-0">
                <Avatar student={s} className="w-10 h-10 rounded-xl" />
                <span className="min-w-0">
                  <strong className="text-sm text-white block truncate">{s.name}</strong>
                  <span className="text-[11px] text-slate-400 block truncate">{appState.plans.find(p => p.id === s.planId)?.name || 'Sin plan'}</span>
                </span>
              </button>

              <div className="lg:col-span-3 text-xs">
                <span className={`flex items-center gap-1.5 font-bold ${account.cls}`}><AccIcon className="w-3.5 h-3.5" aria-hidden="true" />{account.label}</span>
                {account.detail && <span className="block text-[11px] text-slate-500 truncate">{account.detail}</span>}
              </div>

              <div className="lg:col-span-3 text-xs">
                <span className={`flex items-center gap-1.5 font-bold ${access.blocked ? 'text-rose-300' : 'text-emerald-300'}`}>
                  {access.blocked ? <Lock className="w-3.5 h-3.5" aria-hidden="true" /> : <Unlock className="w-3.5 h-3.5" aria-hidden="true" />}
                  {ACCESS_LABELS[access.reason]}
                </span>
                {access.reason === 'unpaid' && access.payment && (
                  <span className="block text-[11px] text-slate-500">Debe {access.payment.monthPeriod} • venció el {formatDate(access.payment.dueDate)}</span>
                )}
                {access.reason === 'ok' && access.payment && access.daysOverdue >= 0 && (
                  <span className="block text-[11px] text-amber-400">Se bloquea el {formatDate(access.blockOn)} si no paga</span>
                )}
              </div>

              <div className="lg:col-span-3 flex flex-wrap items-center gap-2 lg:justify-end">
                <label className="sr-only" htmlFor={`acc-${s.id}`}>Acceso de {s.name}</label>
                <select id={`acc-${s.id}`} value={override} onChange={(e) => setOverride(s, e.target.value)}
                  className="px-2.5 py-2 rounded-xl bg-slate-950 border border-slate-700 text-white text-[11px] font-bold focus:outline-none focus:border-emerald-500">
                  <option value="">Acceso automático</option>
                  <option value="allow">Habilitar siempre</option>
                  <option value="block">Bloquear</option>
                </select>
                {s.linkedUid ? (
                  <button onClick={() => toggleAccount(s)} className={`px-2.5 py-2 rounded-xl text-[11px] font-bold border ${s.accountDisabled ? 'text-emerald-300 border-emerald-500/30' : 'text-rose-300 border-rose-500/30'}`}>
                    {s.accountDisabled ? 'Reactivar cuenta' : 'Desactivar cuenta'}
                  </button>
                ) : (
                  <button onClick={() => invite(s)} disabled={!isCloud || busyId === s.id}
                    title={!isCloud ? 'Disponible con la app en la nube' : undefined}
                    className="flex items-center gap-1 px-2.5 py-2 rounded-xl text-[11px] font-bold text-emerald-300 border border-emerald-500/30 disabled:opacity-40">
                    <Send className="w-3 h-3" aria-hidden="true" />{s.inviteCode ? 'Reenviar' : 'Invitar'}
                  </button>
                )}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
