import React, { useEffect, useMemo, useRef, useState } from 'react';
import { MessageCircle, Send, ImagePlus, Loader2, Search } from 'lucide-react';
import Avatar from '../components/Avatar';
import { newId } from '../domain/model';
import { formatDate, todayISO } from '../utils/helpers';

const timeOf = (iso) => { try { return new Date(iso).toLocaleTimeString('es-AR', { hour: '2-digit', minute: '2-digit' }); } catch { return ''; } };
const dayOf = (iso) => String(iso || '').slice(0, 10);

// Conversación profe ↔ alumno dentro de la app (una por alumno).
export default function MessagesView({ appState, currentRole, onSend, onMarkRead, onSelectStudent, uploadFile, notify, authorName }) {
  const isCoach = currentRole === 'coach';
  const student = appState.activeStudent;
  const all = appState.messages || [];
  const [text, setText] = useState('');
  const [busy, setBusy] = useState(false);
  const [q, setQ] = useState('');
  const threadRef = useRef(null);
  const fileRef = useRef(null);

  const thread = useMemo(() => all.filter(m => m.studentId === student?.id)
    .sort((a, b) => (a.createdAt || '').localeCompare(b.createdAt || '')), [all, student?.id]);

  // Al abrir la conversación se marcan como leídos los mensajes del otro lado.
  useEffect(() => {
    const unread = thread.filter(m => (isCoach ? m.from === 'student' && !m.readByCoach : m.from === 'coach' && !m.readByStudent));
    if (unread.length) onMarkRead(unread.map(m => (isCoach ? { ...m, readByCoach: true } : { ...m, readByStudent: true })));
  }, [thread.length, student?.id]); // eslint-disable-line react-hooks/exhaustive-deps
  // Baja al último mensaje solo dentro de la conversación (sin mover la página).
  useEffect(() => { const el = threadRef.current; if (el) el.scrollTop = el.scrollHeight; }, [thread.length, student?.id]);

  const send = async (extra = {}) => {
    const body = text.trim();
    if (!body && !extra.imageUrl) return;
    setBusy(true);
    const ok = await onSend({
      id: newId('msg'), studentId: student.id, from: isCoach ? 'coach' : 'student', authorName: authorName || '',
      text: body.slice(0, 2000), createdAt: new Date().toISOString(),
      readByCoach: isCoach, readByStudent: !isCoach, ...extra
    });
    setBusy(false);
    if (ok !== false) setText('');
  };

  const onImage = async (e) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    try {
      setBusy(true);
      if (!file.type.startsWith('image/')) throw new Error('Por ahora se pueden mandar fotos.');
      const up = await uploadFile('chat', student.id, file);
      setBusy(false);
      await send({ imageUrl: up.url, imagePath: up.path || null });
    } catch (err) { notify(err.message, 'error'); setBusy(false); }
  };

  // Lista de conversaciones del profe
  const convos = useMemo(() => {
    if (!isCoach) return [];
    return appState.students.filter(s => s.status !== 'inactive').map(s => {
      const msgs = all.filter(m => m.studentId === s.id);
      const last = msgs.sort((a, b) => (b.createdAt || '').localeCompare(a.createdAt || ''))[0];
      return { s, last, unread: msgs.filter(m => m.from === 'student' && !m.readByCoach).length };
    }).filter(c => !q.trim() || c.s.name.toLowerCase().includes(q.trim().toLowerCase()))
      .sort((a, b) => (b.unread - a.unread) || (b.last?.createdAt || '').localeCompare(a.last?.createdAt || ''));
  }, [isCoach, appState.students, all, q]);

  if (!student) return <p className="text-sm text-slate-400">No hay alumnos cargados.</p>;
  const coachName = appState.coach?.name || 'Tu profe';

  return (
    <div className="space-y-4 animate-fadeIn pb-12">
      <h1 className="text-xl sm:text-2xl font-black text-white tracking-tight flex items-center gap-2">
        <MessageCircle className="w-6 h-6 text-volt" aria-hidden="true" />Mensajes
      </h1>
      <div className={`grid gap-4 min-w-0 ${isCoach ? 'md:grid-cols-[16rem_minmax(0,1fr)]' : ''}`}>
        {isCoach && (
          <aside className="min-w-0 rounded-3xl bg-obsidian-card/90 border border-slate-800 p-3 space-y-2 md:max-h-[70vh] md:overflow-y-auto" aria-label="Conversaciones">
            <label className="relative block">
              <Search className="w-3.5 h-3.5 text-slate-500 absolute left-3 top-1/2 -translate-y-1/2" aria-hidden="true" />
              <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Buscar alumno" aria-label="Buscar alumno"
                className="w-full pl-8 pr-3 py-2 rounded-xl bg-slate-950 border border-slate-800 text-white text-xs focus:outline-none focus:border-volt" />
            </label>
            <div className="flex md:flex-col gap-1.5 overflow-x-auto md:overflow-visible no-scrollbar">
              {convos.map(({ s, last, unread }) => (
                <button key={s.id} onClick={() => onSelectStudent(s.id)} aria-current={s.id === student.id ? 'true' : undefined} data-convo={s.id}
                  className={`flex items-center gap-2.5 p-2 rounded-2xl text-left min-w-[12rem] md:min-w-0 border ${s.id === student.id ? 'bg-volt/10 border-volt/40' : 'border-transparent hover:bg-slate-900'}`}>
                  <Avatar student={s} className="w-9 h-9 rounded-xl" />
                  <span className="min-w-0 flex-1">
                    <strong className="block text-xs text-white truncate">{s.name}</strong>
                    <span className="block text-[11px] text-slate-400 truncate">{last ? `${last.from === 'coach' ? 'Vos: ' : ''}${last.text || '📷 Foto'}` : 'Sin mensajes'}</span>
                  </span>
                  {unread > 0 && <span className="px-1.5 py-0.5 rounded-full bg-rose-500 text-white text-[10px] font-black">{unread}</span>}
                </button>
              ))}
            </div>
          </aside>
        )}

        <section className="min-w-0 rounded-3xl bg-obsidian-card/90 border border-slate-800 flex flex-col h-[65vh] min-h-[24rem]" aria-label={`Conversación con ${isCoach ? student.name : coachName}`}>
          <header className="flex items-center gap-3 p-3 border-b border-slate-800">
            <Avatar student={isCoach ? student : { name: coachName, avatar: appState.coach?.photoUrl }} className="w-9 h-9 rounded-xl" />
            <div>
              <strong className="block text-sm text-white">{isCoach ? student.name : coachName}</strong>
              <span className="text-[11px] text-slate-400">{isCoach ? 'Alumno' : 'Tu profe'}</span>
            </div>
          </header>
          <div ref={threadRef} className="flex-1 overflow-y-auto p-3 space-y-2" data-testid="chat-thread">
            {!thread.length && <p className="text-xs text-slate-500 text-center mt-8">Todavía no hay mensajes. ¡Escribí el primero!</p>}
            {thread.map((m, i) => {
              const mine = (m.from === 'coach') === isCoach;
              const newDay = i === 0 || dayOf(thread[i - 1].createdAt) !== dayOf(m.createdAt);
              return (
                <React.Fragment key={m.id}>
                  {newDay && <p className="text-center text-[10px] text-slate-500 font-bold py-1">{dayOf(m.createdAt) === todayISO() ? 'Hoy' : formatDate(dayOf(m.createdAt))}</p>}
                  <div className={`flex ${mine ? 'justify-end' : 'justify-start'}`}>
                    <div className={`max-w-[80%] px-3 py-2 rounded-2xl text-sm ${mine ? 'bg-volt text-ink rounded-br-md' : 'bg-slate-800 text-slate-100 rounded-bl-md'}`} data-msg-from={m.from}>
                      {m.imageUrl && <img src={m.imageUrl} alt="Foto enviada" className="rounded-xl mb-1 max-h-60 object-cover" loading="lazy" />}
                      {m.text && <p className="whitespace-pre-wrap break-words">{m.text}</p>}
                      <span className={`block text-[10px] mt-0.5 text-right ${mine ? 'text-ink/70' : 'text-slate-400'}`}>
                        {timeOf(m.createdAt)}{mine && ((isCoach ? m.readByStudent : m.readByCoach) ? ' · Leído' : '')}
                      </span>
                    </div>
                  </div>
                </React.Fragment>
              );
            })}
          </div>
          <form onSubmit={(e) => { e.preventDefault(); send(); }} className="flex items-end gap-2 p-3 border-t border-slate-800">
            <button type="button" onClick={() => fileRef.current?.click()} disabled={busy} aria-label="Mandar una foto"
              className="p-2.5 rounded-xl border border-slate-700 text-slate-300 hover:text-white"><ImagePlus className="w-4 h-4" /></button>
            <input ref={fileRef} type="file" accept="image/*" className="hidden" onChange={onImage} />
            <textarea rows={1} value={text} onChange={(e) => setText(e.target.value)} maxLength={2000} placeholder="Escribí un mensaje…" aria-label="Mensaje"
              onKeyDown={(e) => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); send(); } }}
              className="flex-1 resize-none px-3 py-2.5 rounded-xl bg-slate-950 border border-slate-800 text-white text-sm focus:outline-none focus:border-volt max-h-32" />
            <button type="submit" disabled={busy || !text.trim()} aria-label="Enviar"
              className="btn-volt p-2.5 rounded-xl disabled:opacity-40">{busy ? <Loader2 className="w-4 h-4 animate-spin" /> : <Send className="w-4 h-4" />}</button>
          </form>
        </section>
      </div>
    </div>
  );
}
