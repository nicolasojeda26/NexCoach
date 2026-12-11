import React, { useMemo, useState } from 'react';
import LegalLinks from '../components/LegalLinks';
import { Settings, UserCircle2, Landmark, Lock, Zap, Layers, Plus, Edit2, CheckCircle2, Camera, Loader2, Unlink } from 'lucide-react';
import EditRecordModal from '../components/EditRecordModal';
import Avatar from '../components/Avatar';
import { computeAccess } from '../domain/access';
import { newId } from '../domain/model';
import { todayISO, formatDate } from '../utils/helpers';
import { openExternal, isNative } from '../platform/native';

const card = 'bg-slate-900/85 border border-slate-800 rounded-3xl p-5 space-y-4 shadow-xl';
const input = 'w-full p-2.5 rounded-xl bg-slate-950 border border-slate-800 text-white text-sm focus:outline-none focus:border-emerald-500';
const label = 'block text-xs text-slate-300 font-semibold';

function Section({ icon: Icon, title, children, action }) {
  return (
    <section className={card}>
      <div className="flex items-center justify-between gap-3 border-b border-slate-800 pb-3">
        <h2 className="text-sm font-black text-white flex items-center gap-2">
          <Icon className="w-4 h-4 text-emerald-400" aria-hidden="true" />{title}
        </h2>
        {action}
      </div>
      {children}
    </section>
  );
}

export default function SettingsView({ appState, mode, onUpdateCoach, onSavePlan, onDeletePlan, connectMercadoPago, disconnectMercadoPago, uploadPhoto, notify }) {
  const coach = appState.coach;
  const [profile, setProfile] = useState({ name: coach.name || '', role: coach.role || '', phone: coach.phone || '', email: coach.email || '', bio: coach.bio || '' });
  const [billing, setBilling] = useState({
    alias: coach.alias || '', cbu: coach.cbu || '', bank: coach.bank || '',
    billingDay: coach.billingDay || 10, mpCheckoutLink: coach.mpCheckoutLink || ''
  });
  const [blockUnpaid, setBlockUnpaid] = useState(coach.blockUnpaid !== false);
  const [graceDays, setGraceDays] = useState(Number.isFinite(Number(coach.graceDays)) ? coach.graceDays : 5);
  const [planEdit, setPlanEdit] = useState(null); // null | {} (nuevo) | plan
  const [mpBusy, setMpBusy] = useState(false);
  const [photoPct, setPhotoPct] = useState(null);

  const studentsByPlan = useMemo(() => {
    const m = {};
    appState.students.filter(s => s.status !== 'inactive').forEach(s => { m[s.planId] = (m[s.planId] || 0) + 1; });
    return m;
  }, [appState.students]);

  // Vista previa: cuántos alumnos quedarían bloqueados con esta configuración.
  const preview = useMemo(() => {
    const c = { ...coach, blockUnpaid, graceDays: Number(graceDays) };
    return appState.students.filter(s => s.status !== 'inactive')
      .filter(s => computeAccess(s, appState.payments, c, todayISO()).reason === 'unpaid');
  }, [appState.students, appState.payments, coach, blockUnpaid, graceDays]);

  const saveProfile = (e) => { e.preventDefault(); onUpdateCoach({ ...profile, name: profile.name.trim() }, 'Perfil guardado'); };
  const saveBilling = (e) => {
    e.preventDefault();
    onUpdateCoach({
      alias: billing.alias.trim().toUpperCase(),
      cbu: billing.cbu.replace(/\s/g, ''),
      bank: billing.bank.trim(),
      billingDay: Math.min(28, Math.max(1, Number(billing.billingDay) || 10)),
      mpCheckoutLink: billing.mpCheckoutLink.trim()
    }, 'Datos de cobro guardados');
  };
  const saveBlocking = (e) => {
    e.preventDefault();
    onUpdateCoach({ blockUnpaid, graceDays: Math.min(60, Math.max(0, Number(graceDays) || 0)) }, 'Bloqueo automático guardado');
  };

  const onPhoto = async (e) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    try {
      setPhotoPct(0);
      const { url } = await uploadPhoto(file, setPhotoPct);
      await onUpdateCoach({ photoUrl: url }, 'Foto actualizada');
    } catch (err) { notify(err.message, 'error'); } finally { setPhotoPct(null); }
  };

  const connect = async () => {
    if (mode !== 'cloud') {
      // Demo: simula la vinculación para mostrar cómo queda.
      await onUpdateCoach({ mpEnabled: true, mpConnected: { nickname: 'Cuenta de prueba', email: null, connectedAt: new Date().toISOString(), demo: true } }, 'Mercado Pago conectado (simulado en la demo)');
      return;
    }
    setMpBusy(true);
    try {
      const url = await connectMercadoPago();
      if (isNative()) openExternal(url); else window.location.assign(url);
    } catch (err) {
      notify(err.message || 'No se pudo iniciar la conexión con Mercado Pago.', 'error');
    } finally { setMpBusy(false); }
  };
  const disconnect = async () => {
    if (!window.confirm('¿Desconectar Mercado Pago? Los alumnos ya no van a poder pagar con Mercado Pago hasta que lo vuelvas a conectar.')) return;
    setMpBusy(true);
    try { await disconnectMercadoPago(); notify('Mercado Pago desconectado'); }
    catch (err) { notify(err.message, 'error'); }
    finally { setMpBusy(false); }
  };

  const mp = coach.mpConnected;
  const plans = appState.plans || [];

  return (
    <div className="space-y-6 animate-fadeIn pb-24">
      <div>
        <h1 className="text-xl sm:text-2xl font-black text-white tracking-tight flex items-center gap-2">
          <Settings className="w-6 h-6 text-emerald-400" aria-hidden="true" />Configuración
        </h1>
        <p className="text-xs text-slate-400 mt-1">Tus datos, cómo cobrás, cuándo se bloquea a quien no paga, Mercado Pago y tus planes.</p>
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-2 gap-6">
        {/* Mercado Pago */}
        <Section icon={Zap} title="Mercado Pago">
          {coach.mpEnabled && mp ? (
            <div className="space-y-3">
              <div className="flex items-start gap-3 p-3 rounded-2xl bg-sky-500/10 border border-sky-500/30">
                <CheckCircle2 className="w-5 h-5 text-sky-400 shrink-0" aria-hidden="true" />
                <div className="text-xs text-slate-200">
                  <strong className="block text-white text-sm">Conectado{mp.nickname ? ` como ${mp.nickname}` : ''}</strong>
                  {mp.email && <span className="block text-slate-400">{mp.email}</span>}
                  <span className="block text-slate-400">Desde el {formatDate((mp.connectedAt || '').slice(0, 10))}{mp.demo ? ' • simulado en la demo' : ''}</span>
                  {mp.liveMode === false && <span className="block text-amber-300 mt-1">Cuenta de prueba (sandbox): los pagos no son reales.</span>}
                </div>
              </div>
              <p className="text-xs text-slate-400">
                Cada cuota tiene su botón <strong className="text-slate-200">"Pagar con Mercado Pago"</strong>. El dinero entra a tu cuenta y la cuota se marca pagada sola
                (y el alumno se desbloquea) apenas se acredita.
              </p>
              <button onClick={disconnect} disabled={mpBusy} className="flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-bold text-rose-300 border border-rose-500/30 hover:bg-rose-500/10 disabled:opacity-50">
                <Unlink className="w-3.5 h-3.5" aria-hidden="true" />Desconectar
              </button>
            </div>
          ) : (
            <div className="space-y-3">
              <p className="text-xs text-slate-400">
                Conectá tu cuenta para que los alumnos paguen la cuota con tarjeta, dinero en cuenta o QR. Te lleva a Mercado Pago para autorizar NexCoach:
                no guardamos tu contraseña.
              </p>
              <button onClick={connect} disabled={mpBusy}
                className="w-full sm:w-auto flex items-center justify-center gap-2 px-5 py-3 rounded-2xl bg-sky-500 hover:bg-sky-400 text-night font-black text-sm disabled:opacity-60">
                {mpBusy ? <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" /> : <Zap className="w-4 h-4 fill-night" aria-hidden="true" />}
                Conectar Mercado Pago
              </button>
              {mode !== 'cloud' && <p className="text-[11px] text-slate-500">En la demo la conexión es simulada. Con la app en la nube abre la autorización real de Mercado Pago.</p>}
            </div>
          )}
        </Section>

        {/* Bloqueo */}
        <Section icon={Lock} title="Bloqueo por cuota impaga">
          <form onSubmit={saveBlocking} className="space-y-3">
            <label className="flex items-start gap-2 text-xs text-slate-200">
              <input type="checkbox" checked={blockUnpaid} onChange={(e) => setBlockUnpaid(e.target.checked)} className="mt-0.5 w-4 h-4 accent-emerald-500" />
              <span><strong>Bloquear automáticamente a quien no paga.</strong>
                <span className="block text-slate-400">El alumno bloqueado solo ve "Mi cuota" para pagar. Se desbloquea solo cuando la cuota queda paga.</span></span>
            </label>
            <label className={label}>Días de gracia después del vencimiento
              <input type="number" min="0" max="60" disabled={!blockUnpaid} value={graceDays} onChange={(e) => setGraceDays(e.target.value)} className={`${input} mt-1 font-mono w-32 disabled:opacity-50`} />
            </label>
            <div className={`p-3 rounded-2xl text-xs border ${preview.length ? 'bg-amber-500/10 border-amber-500/30 text-amber-200' : 'bg-emerald-500/10 border-emerald-500/30 text-emerald-200'}`}>
              {preview.length
                ? <>Con esta configuración hoy quedan bloqueados <strong>{preview.length}</strong>: {preview.map(s => s.name).join(', ')}.</>
                : 'Con esta configuración hoy no queda nadie bloqueado.'}
              <span className="block text-[11px] text-slate-400 mt-1">Podés habilitar o bloquear a alguien a mano desde "Usuarios y accesos".</span>
            </div>
            <button type="submit" className="btn-volt px-4 py-2 rounded-xl text-xs font-black">Guardar bloqueo</button>
          </form>
        </Section>

        {/* Perfil */}
        <Section icon={UserCircle2} title="Mi perfil">
          <form onSubmit={saveProfile} className="space-y-3">
            <div className="flex items-center gap-3">
              <Avatar student={{ name: profile.name || 'Profe', avatar: coach.photoUrl }} className="w-16 h-16 rounded-2xl" textClass="text-lg" />
              <label className="flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-bold text-slate-200 border border-slate-700 hover:border-emerald-500/50 cursor-pointer">
                <Camera className="w-3.5 h-3.5" aria-hidden="true" />{photoPct !== null ? `Subiendo ${photoPct}%` : 'Cambiar foto'}
                <input type="file" accept="image/*" className="sr-only" onChange={onPhoto} />
              </label>
            </div>
            <div className="grid sm:grid-cols-2 gap-3">
              <label className={label}>Nombre y apellido<input className={`${input} mt-1`} value={profile.name} onChange={(e) => setProfile({ ...profile, name: e.target.value })} required /></label>
              <label className={label}>Título<input className={`${input} mt-1`} value={profile.role} onChange={(e) => setProfile({ ...profile, role: e.target.value })} /></label>
              <label className={label}>WhatsApp<input className={`${input} mt-1`} inputMode="tel" value={profile.phone} onChange={(e) => setProfile({ ...profile, phone: e.target.value })} /></label>
              <label className={label}>Email de contacto<input type="email" className={`${input} mt-1`} value={profile.email} onChange={(e) => setProfile({ ...profile, email: e.target.value })} /></label>
              <label className={`${label} sm:col-span-2`}>Presentación (la ven tus alumnos)<textarea rows={2} className={`${input} mt-1`} value={profile.bio} onChange={(e) => setProfile({ ...profile, bio: e.target.value })} /></label>
            </div>
            <button type="submit" className="btn-volt px-4 py-2 rounded-xl text-xs font-black">Guardar perfil</button>
          </form>
        </Section>

        {/* Cobros */}
        <Section icon={Landmark} title="Cobro por transferencia y vencimientos">
          <form onSubmit={saveBilling} className="space-y-3">
            <div className="grid sm:grid-cols-2 gap-3">
              <label className={label}>Alias<input className={`${input} mt-1 font-mono uppercase`} value={billing.alias} onChange={(e) => setBilling({ ...billing, alias: e.target.value })} /></label>
              <label className={label}>Banco / billetera<input className={`${input} mt-1`} value={billing.bank} onChange={(e) => setBilling({ ...billing, bank: e.target.value })} /></label>
              <label className={`${label} sm:col-span-2`}>CBU / CVU (22 dígitos)
                <input className={`${input} mt-1 font-mono`} inputMode="numeric" pattern="\s*(\d\s*){22}" title="El CBU/CVU tiene 22 dígitos"
                  value={billing.cbu} onChange={(e) => setBilling({ ...billing, cbu: e.target.value })} />
              </label>
              <label className={label}>Día de vencimiento de la cuota
                <input type="number" min="1" max="28" className={`${input} mt-1 font-mono`} value={billing.billingDay} onChange={(e) => setBilling({ ...billing, billingDay: e.target.value })} />
              </label>
              <label className={label}>Link de pago fijo (opcional)
                <input type="url" placeholder="https://mpago.la/..." className={`${input} mt-1`} value={billing.mpCheckoutLink} onChange={(e) => setBilling({ ...billing, mpCheckoutLink: e.target.value })} />
              </label>
            </div>
            <button type="submit" className="btn-volt px-4 py-2 rounded-xl text-xs font-black">Guardar datos de cobro</button>
          </form>
        </Section>
      </div>

      {/* Planes */}
      <Section icon={Layers} title="Planes" action={
        <button onClick={() => setPlanEdit({})} className="flex items-center gap-1.5 px-3 py-2 rounded-xl btn-volt text-xs font-black">
          <Plus className="w-3.5 h-3.5" aria-hidden="true" />Nuevo plan
        </button>
      }>
        {plans.length === 0 && <p className="text-xs text-slate-400">Todavía no hay planes. Creá el primero para poder asignarlo a tus alumnos.</p>}
        <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-3">
          {plans.map(pl => (
            <div key={pl.id} className={`p-4 rounded-2xl bg-slate-950 border ${pl.active === false ? 'border-slate-800 opacity-60' : 'border-slate-800'} space-y-2`}>
              <div className="flex items-start justify-between gap-2">
                <div>
                  <strong className="text-sm text-white block">{pl.name}</strong>
                  <span className="text-[11px] text-slate-400">{pl.sessionsPerWeek || 3} días/semana • {pl.billingFrequency || 'Mensual'}{pl.active === false ? ' • archivado' : ''}</span>
                </div>
                <button onClick={() => setPlanEdit(pl)} aria-label={`Editar plan ${pl.name}`} className="p-2 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800"><Edit2 className="w-3.5 h-3.5" /></button>
              </div>
              <div className="text-xl font-black text-emerald-400 font-mono">${Number(pl.price || 0).toLocaleString('es-AR')}</div>
              {pl.description && <p className="text-[11px] text-slate-400 leading-snug">{pl.description}</p>}
              <span className="text-[10px] text-slate-500">{studentsByPlan[pl.id] || 0} alumnos activos</span>
            </div>
          ))}
        </div>
      </Section>

      {planEdit && (
        <EditRecordModal
          title={planEdit.id ? `Editar plan: ${planEdit.name}` : 'Nuevo plan'}
          initial={{ sessionsPerWeek: 3, billingFrequency: 'Mensual', active: true, updatePending: true, ...planEdit }}
          fields={[
            { key: 'name', label: 'Nombre', required: true, full: true },
            { key: 'price', label: 'Precio por período ($)', type: 'number', min: 0, step: 1, required: true },
            { key: 'sessionsPerWeek', label: 'Días por semana', type: 'number', min: 1, max: 7, step: 1, required: true },
            { key: 'billingFrequency', label: 'Frecuencia de cobro', type: 'select', options: ['Mensual', 'Quincenal', 'Trimestral', 'Por clase'].map(v => ({ value: v, label: v })) },
            { key: 'description', label: 'Descripción', type: 'textarea' },
            { key: 'active', label: 'Plan activo', type: 'checkbox', help: 'Los planes archivados no se ofrecen a alumnos nuevos.' },
            ...(planEdit.id ? [{ key: 'updatePending', label: 'Actualizar el monto de las cuotas pendientes de este plan', type: 'checkbox', help: 'Las cuotas ya pagadas no cambian.' }] : [])
          ]}
          onSave={(v) => {
            const { updatePending, ...plan } = v;
            return onSavePlan({ ...planEdit, ...plan, id: planEdit.id || newId('plan') }, { updatePending: Boolean(planEdit.id && updatePending) });
          }}
          onDelete={planEdit.id ? () => {
            if (studentsByPlan[planEdit.id]) {
              notify(`No se puede eliminar: ${studentsByPlan[planEdit.id]} alumnos tienen este plan. Archivalo o cambiales el plan primero.`, 'error');
              return false;
            }
            return onDeletePlan(planEdit.id);
          } : null}
          deleteConfirm={`¿Eliminar el plan "${planEdit.name}"?`}
          onClose={() => setPlanEdit(null)}
        />
      )}
      <LegalLinks className="pt-2" />
    </div>
  );
}
