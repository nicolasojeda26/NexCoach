import React, { useState } from 'react';
import LegalLinks from '../components/LegalLinks';
import { UserCircle2, Camera, KeyRound, Dumbbell, Video, Utensils, Ruler, MessageCircle, LogOut, SlidersHorizontal, ClipboardList } from 'lucide-react';
import { getStudentPrefs, FONT_SCALES, HOME_CARDS, getStudentFields } from '../domain/custom';
import Avatar from '../components/Avatar';
import { openExternal } from '../platform/native';

const input = 'w-full p-2.5 rounded-xl bg-slate-950 border border-slate-800 text-white text-sm focus:outline-none focus:border-emerald-500';

// Perfil del alumno: sus datos de contacto, su foto, su contraseña y todo lo que guardó.
export default function ProfileView({ appState, mode, user, onSaveProfile, uploadPhoto, onResetPassword, onSignOut, notify }) {
  const s = appState.activeStudent;
  const [form, setForm] = useState({
    phone: s?.phone || '', emergencyContact: s?.emergencyContact || '', personalNotes: s?.personalNotes || ''
  });
  const [photoPct, setPhotoPct] = useState(null);
  if (!s) return null;
  const prefs = getStudentPrefs(s);
  // Preferencias: se guardan al tocarlas (se aplican al instante en toda la app).
  const setPref = (patch) => onSaveProfile(s.id, { prefs: { ...prefs, ...patch } }, 'Preferencia guardada');
  const coachCards = Array.isArray(appState.coach?.homeCards) ? appState.coach.homeCards : HOME_CARDS.map(c => c.id);
  const myCards = Array.isArray(prefs.homeCards) ? prefs.homeCards : coachCards;
  const extraFields = getStudentFields(appState.coach).filter(f => f.showToStudent !== false);
  const showValue = (f, v) => {
    if (v === undefined || v === null || v === '') return '—';
    if (f.type === 'checkbox') return v ? 'Sí' : 'No';
    if (f.type === 'date') return String(v).split('-').reverse().join('/');
    return String(v);
  };
  const seg = (active) => `flex-1 py-2 rounded-xl text-xs font-bold border ${active ? 'bg-volt text-ink border-volt' : 'border-slate-700 text-slate-300'}`;
  const coach = appState.coach;
  const sc = appState.scoped;
  const habits = appState.habitsDoc;

  const save = (e) => {
    e.preventDefault();
    onSaveProfile(s.id, { phone: form.phone.trim(), emergencyContact: form.emergencyContact.trim(), personalNotes: form.personalNotes.trim() });
  };

  const onPhoto = async (e) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    try {
      setPhotoPct(0);
      const { url } = await uploadPhoto(file, setPhotoPct, s.id);
      await onSaveProfile(s.id, { avatar: url });
    } catch (err) { notify(err.message, 'error'); } finally { setPhotoPct(null); }
  };

  const stats = [
    { icon: Dumbbell, label: 'Sesiones registradas', value: sc.workoutLogs.length },
    { icon: Video, label: 'Videos de técnica', value: sc.techniqueSubmissions.length },
    { icon: Utensils, label: 'Fotos de comidas', value: (habits?.meals || []).length },
    { icon: Ruler, label: 'Controles de medidas', value: sc.anthropometry.length }
  ];

  return (
    <div className="space-y-6 animate-fadeIn pb-24 max-w-3xl">
      <h1 className="text-xl sm:text-2xl font-black text-white tracking-tight flex items-center gap-2">
        <UserCircle2 className="w-6 h-6 text-emerald-400" aria-hidden="true" />Mi perfil
      </h1>

      <section className="bg-slate-900/85 border border-slate-800 rounded-3xl p-5 space-y-4">
        <div className="flex items-center gap-4">
          <Avatar student={s} className="w-20 h-20 rounded-2xl" textClass="text-xl" />
          <div className="space-y-1.5 min-w-0">
            <strong className="text-lg text-white block truncate">{s.name}</strong>
            <span className="text-xs text-slate-400 block truncate">{user?.email || s.accountEmail || s.email || 'Modo demo'}</span>
            <label className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold text-slate-200 border border-slate-700 hover:border-emerald-500/50 cursor-pointer">
              <Camera className="w-3.5 h-3.5" aria-hidden="true" />{photoPct !== null ? `Subiendo ${photoPct}%` : 'Cambiar foto'}
              <input type="file" accept="image/*" className="sr-only" onChange={onPhoto} />
            </label>
          </div>
        </div>

        <form onSubmit={save} className="grid sm:grid-cols-2 gap-3">
          <label className="text-xs text-slate-300 font-semibold">WhatsApp
            <input className={`${input} mt-1`} inputMode="tel" value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} />
          </label>
          <label className="text-xs text-slate-300 font-semibold">Contacto de emergencia
            <input className={`${input} mt-1`} placeholder="Nombre y teléfono" value={form.emergencyContact} onChange={(e) => setForm({ ...form, emergencyContact: e.target.value })} />
          </label>
          <label className="sm:col-span-2 text-xs text-slate-300 font-semibold">Mis notas (lesiones, objetivos, lo que quieras que sepa el profe)
            <textarea rows={3} className={`${input} mt-1`} value={form.personalNotes} onChange={(e) => setForm({ ...form, personalNotes: e.target.value })} />
          </label>
          <div className="sm:col-span-2 flex flex-wrap gap-2">
            <button type="submit" className="btn-volt px-4 py-2 rounded-xl text-xs font-black">Guardar mis datos</button>
            {mode === 'cloud' && (
              <button type="button" onClick={onResetPassword} className="flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-bold text-slate-200 border border-slate-700">
                <KeyRound className="w-3.5 h-3.5" aria-hidden="true" />Cambiar contraseña
              </button>
            )}
            {onSignOut && (
              <button type="button" onClick={onSignOut} className="flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-bold text-rose-300 border border-rose-500/30">
                <LogOut className="w-3.5 h-3.5" aria-hidden="true" />Cerrar sesión
              </button>
            )}
          </div>
        </form>
      </section>

      {extraFields.length > 0 && (
        <section className="bg-slate-900/85 border border-slate-800 rounded-3xl p-5 space-y-3" data-testid="profile-extra-fields">
          <h2 className="text-sm font-black text-white flex items-center gap-2"><ClipboardList className="w-4 h-4 text-volt" aria-hidden="true" />Mi ficha</h2>
          <dl className="grid sm:grid-cols-2 gap-2">
            {extraFields.map(f => (
              <div key={f.key} className="p-3 rounded-2xl bg-slate-950 border border-slate-800">
                <dt className="text-[10px] text-slate-400 uppercase tracking-wider font-bold">{f.label}</dt>
                <dd className="text-sm text-white font-semibold mt-0.5">{showValue(f, s.custom?.[f.key])}</dd>
              </div>
            ))}
          </dl>
          <p className="text-[11px] text-slate-500">Estos datos los carga tu profe. Si algo está mal, avisale.</p>
        </section>
      )}

      <section className="bg-slate-900/85 border border-slate-800 rounded-3xl p-5 space-y-4" data-testid="student-prefs">
        <h2 className="text-sm font-black text-white flex items-center gap-2"><SlidersHorizontal className="w-4 h-4 text-volt" aria-hidden="true" />Cómo querés ver la app</h2>
        <div className="grid sm:grid-cols-3 gap-4 text-xs text-slate-300 font-semibold">
          <div>
            <span className="block mb-1.5">Tema</span>
            <div className="flex gap-1.5" role="radiogroup" aria-label="Tema">
              {[['coach', 'Del profe'], ['dark', 'Oscuro'], ['light', 'Claro']].map(([id, label]) => (
                <button key={id} type="button" role="radio" aria-checked={prefs.theme === id} onClick={() => setPref({ theme: id })} className={seg(prefs.theme === id)}>{label}</button>
              ))}
            </div>
          </div>
          <div>
            <span className="block mb-1.5">Tamaño de letra</span>
            <div className="flex gap-1.5" role="radiogroup" aria-label="Tamaño de letra">
              {FONT_SCALES.map(f => (
                <button key={f.id} type="button" role="radio" aria-checked={prefs.fontSize === f.id} aria-label={f.label} title={f.label}
                  onClick={() => setPref({ fontSize: f.id })} className={seg(prefs.fontSize === f.id)} style={{ fontSize: `${f.scale * 0.75}rem` }}>A</button>
              ))}
            </div>
          </div>
          <div>
            <span className="block mb-1.5">Unidad de peso</span>
            <div className="flex gap-1.5" role="radiogroup" aria-label="Unidad de peso">
              {[['kg', 'Kilos (kg)'], ['lb', 'Libras (lb)']].map(([id, label]) => (
                <button key={id} type="button" role="radio" aria-checked={prefs.units === id} onClick={() => setPref({ units: id })} className={seg(prefs.units === id)}>{label}</button>
              ))}
            </div>
          </div>
        </div>
        <div>
          <span className="block mb-1.5 text-xs text-slate-300 font-semibold">Qué ver en mi inicio</span>
          <div className="grid sm:grid-cols-2 gap-1.5">
            {HOME_CARDS.filter(c => coachCards.includes(c.id)).map(c => (
              <label key={c.id} className="flex items-center gap-2 p-2 rounded-xl border border-slate-800 text-xs text-slate-200">
                <input type="checkbox" className="w-4 h-4 accent-emerald-500" checked={myCards.includes(c.id)}
                  onChange={(e) => setPref({ homeCards: e.target.checked ? [...myCards, c.id] : myCards.filter(x => x !== c.id) })} />
                {c.label}
              </label>
            ))}
          </div>
        </div>
      </section>

      <section className="bg-slate-900/85 border border-slate-800 rounded-3xl p-5 space-y-3">
        <h2 className="text-sm font-black text-white">Todo lo que guardaste</h2>
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
          {stats.map(st => (
            <div key={st.label} className="p-3 rounded-2xl bg-slate-950 border border-slate-800 text-center">
              <st.icon className="w-4 h-4 text-emerald-400 mx-auto" aria-hidden="true" />
              <strong className="block text-xl text-white font-black mt-1">{st.value}</strong>
              <span className="text-[10px] text-slate-400">{st.label}</span>
            </div>
          ))}
        </div>
        <p className="text-[11px] text-slate-500">{mode === 'cloud'
          ? 'Tus datos quedan guardados en tu cuenta: los ves desde cualquier celular o computadora con tu email y contraseña.'
          : 'En la demo los datos quedan guardados solo en este dispositivo.'}</p>
      </section>

      {coach.name && (
        <section className="bg-slate-900/85 border border-slate-800 rounded-3xl p-5 flex items-center gap-4">
          <Avatar student={{ name: coach.name, avatar: coach.photoUrl }} className="w-14 h-14 rounded-2xl" />
          <div className="min-w-0 flex-1">
            <strong className="text-sm text-white block">Tu profe: {coach.name}</strong>
            <span className="text-[11px] text-slate-400 block">{coach.role}</span>
            {coach.bio && <p className="text-xs text-slate-300 mt-1">{coach.bio}</p>}
          </div>
          {coach.phone && (
            <button onClick={() => openExternal(`https://wa.me/${coach.phone.replace(/[^0-9]/g, '')}`)} aria-label="Escribirle al profe por WhatsApp"
              className="p-2.5 rounded-xl bg-emerald-500/15 text-emerald-300 border border-emerald-500/30"><MessageCircle className="w-4 h-4" /></button>
          )}
        </section>
      )}
      <LegalLinks className="pt-2" />
    </div>
  );
}
