import React, { useMemo, useRef, useState } from 'react';
import {
  Video,
  Play,
  Search,
  Lightbulb,
  Plus,
  Edit2,
  Upload,
  Link2,
  X,
  Loader2,
  Trash2
} from 'lucide-react';
import { getYouTubeId, todayISO } from '../utils/helpers';
import { videoThumbnail } from '../utils/media';
import { newId } from '../domain/model';
import { useEscape } from '../hooks/useEscape';

const input = 'w-full p-2.5 rounded-xl bg-slate-950 border border-slate-800 text-white text-sm focus:outline-none focus:border-emerald-500';
const FALLBACK = 'https://images.unsplash.com/photo-1534438327276-14e5300c3a48?w=500&auto=format&fit=crop&q=80';

export const videoThumb = (v) => v.thumbUrl || (v.youtubeId ? `https://i.ytimg.com/vi/${v.youtubeId}/hqdefault.jpg` : null);

// Formulario para agregar / editar un video (link de YouTube o archivo propio).
function VideoForm({ initial, categories, mode, uploadVideo, onSave, onDelete, onClose, notify }) {
  const isEdit = Boolean(initial?.id);
  const [form, setForm] = useState({
    name: initial?.name || '', category: initial?.category || categories[0] || '', newCategory: '',
    cue: initial?.cue || '', url: initial?.source === 'upload' ? '' : (initial?.url || '')
  });
  const [source, setSource] = useState(initial?.source === 'upload' ? 'upload' : 'link');
  const [file, setFile] = useState(null);
  const [pct, setPct] = useState(null);
  const [error, setError] = useState(null);
  const fileRef = useRef(null);
  useEscape(pct === null, onClose);

  const submit = async (e) => {
    e.preventDefault();
    setError(null);
    const category = (form.category === '__new' ? form.newCategory : form.category).trim();
    if (!form.name.trim()) { setError('Poné el nombre del ejercicio.'); return; }
    if (!category) { setError('Elegí o escribí una categoría.'); return; }
    let video = {
      ...(initial || {}),
      id: initial?.id || newId('vid'),
      name: form.name.trim(),
      category,
      cue: form.cue.trim(),
      updatedAt: todayISO(),
      createdAt: initial?.createdAt || todayISO()
    };
    if (source === 'link') {
      const url = form.url.trim();
      if (!/^https?:\/\//i.test(url)) { setError('Pegá un link válido (YouTube, Drive, Vimeo…).'); return; }
      video = { ...video, source: getYouTubeId(url) ? 'youtube' : 'link', url, youtubeId: getYouTubeId(url), fileUrl: null, storagePath: null, thumbUrl: initial?.source === 'upload' ? null : (initial?.thumbUrl || null), thumbPath: null };
    } else if (file) {
      try {
        setPct(0);
        const thumb = await videoThumbnail(file);
        const up = await uploadVideo(file, setPct);
        const th = thumb ? await uploadVideo(thumb.file).catch(() => null) : null;
        video = { ...video, source: 'upload', url: up.url, fileUrl: up.url, storagePath: up.path, youtubeId: null, thumbUrl: th?.url || null, thumbPath: th?.path || null, durationSec: thumb?.duration ? Math.round(thumb.duration) : null };
      } catch (err) {
        setPct(null);
        setError(err.message);
        return;
      }
    } else if (!initial?.fileUrl) {
      setError('Elegí el video a subir.');
      return;
    }
    const ok = await onSave(video);
    setPct(null);
    if (ok !== false) onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-start sm:items-center justify-center p-3 bg-black/80 backdrop-blur-sm overflow-y-auto" role="dialog" aria-modal="true" aria-label={isEdit ? 'Editar video' : 'Agregar video'}>
      <form onSubmit={submit} className="bg-slate-900 border border-slate-700 w-full max-w-lg rounded-2xl p-5 shadow-2xl space-y-4 my-auto">
        <div className="flex items-center justify-between pb-3 border-b border-slate-800">
          <h3 className="text-base font-black text-white">{isEdit ? 'Editar video' : 'Agregar video a la videoteca'}</h3>
          <button type="button" onClick={onClose} disabled={pct !== null} aria-label="Cerrar" className="p-1.5 rounded-lg text-slate-400 hover:text-white"><X className="w-4 h-4" /></button>
        </div>

        <div className="grid grid-cols-2 gap-2 p-1 rounded-2xl bg-slate-950 border border-slate-800" role="tablist" aria-label="Origen del video">
          {[['link', 'Link (YouTube…)', Link2], ['upload', 'Subir archivo', Upload]].map(([id, lbl, Icon]) => (
            <button key={id} type="button" role="tab" aria-selected={source === id} onClick={() => setSource(id)}
              className={`flex items-center justify-center gap-1.5 py-2 rounded-xl text-xs font-black ${source === id ? 'bg-emerald-500 text-night' : 'text-slate-400'}`}>
              <Icon className="w-3.5 h-3.5" aria-hidden="true" />{lbl}
            </button>
          ))}
        </div>

        {source === 'link' ? (
          <label className="block text-xs text-slate-300 font-semibold">Link del video
            <input className={`${input} mt-1`} type="url" placeholder="https://www.youtube.com/shorts/..." value={form.url} onChange={(e) => setForm({ ...form, url: e.target.value })} />
          </label>
        ) : (
          <div className="space-y-2">
            {mode !== 'cloud' ? (
              <p className="text-xs text-amber-300 p-3 rounded-xl bg-amber-500/10 border border-amber-500/30">
                En la demo los videos se agregan por link. Con la app en la nube los subís directo desde el celular o la compu (hasta 300 MB).
              </p>
            ) : (
              <>
                <input ref={fileRef} type="file" accept="video/*" className="sr-only" onChange={(e) => setFile(e.target.files?.[0] || null)} />
                <button type="button" onClick={() => fileRef.current?.click()} className="w-full py-6 rounded-2xl border-2 border-dashed border-slate-700 hover:border-emerald-500/60 text-xs text-slate-300 flex flex-col items-center gap-1">
                  <Upload className="w-5 h-5 text-emerald-400" aria-hidden="true" />
                  {file ? <strong className="text-white">{file.name} ({(file.size / 1024 / 1024).toFixed(1)} MB)</strong>
                    : initial?.fileUrl ? 'Elegí otro archivo para reemplazar el video actual' : 'Elegí un video de la galería o grabá uno'}
                </button>
              </>
            )}
          </div>
        )}

        <label className="block text-xs text-slate-300 font-semibold">Ejercicio
          <input className={`${input} mt-1`} value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} placeholder="Ej: Sentadilla búlgara" required />
        </label>
        <div className="grid grid-cols-2 gap-3">
          <label className="block text-xs text-slate-300 font-semibold">Categoría
            <select className={`${input} mt-1`} value={form.category} onChange={(e) => setForm({ ...form, category: e.target.value })}>
              {categories.map(c => <option key={c} value={c}>{c}</option>)}
              <option value="__new">+ Nueva categoría…</option>
            </select>
          </label>
          {form.category === '__new' && (
            <label className="block text-xs text-slate-300 font-semibold">Nombre de la categoría
              <input className={`${input} mt-1`} value={form.newCategory} onChange={(e) => setForm({ ...form, newCategory: e.target.value })} autoFocus />
            </label>
          )}
        </div>
        <label className="block text-xs text-slate-300 font-semibold">Clave técnica (la ve el alumno)
          <textarea rows={2} className={`${input} mt-1`} value={form.cue} onChange={(e) => setForm({ ...form, cue: e.target.value })} placeholder="Ej: rodilla alineada con la punta del pie" />
        </label>

        {pct !== null && (
          <div className="space-y-1" role="status">
            <div className="h-2 rounded-full bg-slate-800 overflow-hidden"><div className="h-full bg-emerald-400 transition-all" style={{ width: `${pct}%` }} /></div>
            <span className="text-[11px] text-slate-400">Subiendo video… {pct}% (no cierres la app)</span>
          </div>
        )}
        {error && <p role="alert" className="text-xs text-rose-400 font-semibold">{error}</p>}

        <div className="flex items-center justify-between gap-2 pt-2 border-t border-slate-800">
          {isEdit ? (
            <button type="button" disabled={pct !== null} onClick={async () => { if (window.confirm(`¿Eliminar "${initial.name}" de la videoteca?`)) { const ok = await onDelete(initial); if (ok !== false) onClose(); } }}
              className="flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-bold text-rose-400 hover:bg-rose-500/10">
              <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />Eliminar
            </button>
          ) : <span />}
          <div className="flex gap-2">
            <button type="button" disabled={pct !== null} onClick={onClose} className="px-4 py-2 rounded-xl bg-slate-800 text-slate-300 text-xs font-semibold">Cancelar</button>
            <button type="submit" disabled={pct !== null || (source === 'upload' && mode !== 'cloud')} className="btn-volt px-5 py-2 rounded-xl text-xs font-black flex items-center gap-1.5 disabled:opacity-50">
              {pct !== null && <Loader2 className="w-3.5 h-3.5 animate-spin" aria-hidden="true" />}Guardar
            </button>
          </div>
        </div>
      </form>
    </div>
  );
}

export default function VideoLibraryView({ appState, setSelectedVideo, currentRole, mode, onSaveVideo, onDeleteVideo, uploadVideo, notify }) {
  const [activeCategory, setActiveCategory] = useState('all');
  const [searchTerm, setSearchTerm] = useState('');
  const [editing, setEditing] = useState(null); // null | {} | video
  const isCoach = currentRole === 'coach';
  const videos = appState.videoLibrary || [];

  // Las categorías salen de los propios videos (se crean al cargar uno nuevo).
  const categories = useMemo(() => [...new Set(videos.map(v => v.category).filter(Boolean))].sort((a, b) => a.localeCompare(b, 'es')), [videos]);
  const usedIn = useMemo(() => {
    const m = {};
    (appState.mesocycles || []).forEach(meso => meso.days?.forEach(d => d.blocks?.forEach(b => b.exercises?.forEach(e => {
      if (e.videoId) m[e.videoId] = (m[e.videoId] || 0) + 1;
    }))));
    return m;
  }, [appState.mesocycles]);

  const term = searchTerm.toLowerCase();
  const filteredVideos = videos
    .filter(v => activeCategory === 'all' || v.category === activeCategory)
    .filter(v => v.name.toLowerCase().includes(term) || (v.cue || '').toLowerCase().includes(term))
    .sort((a, b) => (b.createdAt || '').localeCompare(a.createdAt || ''));
  const ownCount = videos.filter(v => v.source === 'upload').length;

  return (
    <div className="space-y-6 animate-fadeIn pb-24">
      <div className="relative rounded-3xl overflow-hidden p-6 md:p-8 border border-volt/20 bg-gradient-to-br from-obsidian-card via-obsidian to-obsidian-surface shadow-2xl">
        <div className="absolute top-0 right-0 w-80 h-80 bg-volt/10 rounded-full blur-3xl pointer-events-none" />
        <div className="relative z-10 flex flex-col md:flex-row md:items-center justify-between gap-6">
          <div className="space-y-2">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-volt/10 border border-volt/30 text-volt text-xs font-mono font-bold">
              <Video className="w-3.5 h-3.5" aria-hidden="true" />
              <span>VIDEOTECA{appState.coach.name ? ` • ${appState.coach.name.toUpperCase()}` : ''}</span>
            </div>
            <h1 className="text-2xl md:text-3xl font-black text-white tracking-tight">Técnica & Ejecución en Video</h1>
            <p className="text-xs md:text-sm text-slate-400 max-w-xl">
              {isCoach
                ? 'Subí tus propios videos o agregá links de YouTube. Después los asignás a cada ejercicio desde el editor de rutinas.'
                : 'Los videos de tu profe para hacer cada ejercicio con buena técnica.'}
            </p>
          </div>
          <div className="flex items-center gap-3">
            <div className="p-3.5 rounded-2xl bg-obsidian-surface border border-slate-800 text-center font-mono">
              <span className="text-[10px] text-slate-400 block">VIDEOS</span>
              <span className="text-xl font-black text-volt">{videos.length}</span>
            </div>
            <div className="p-3.5 rounded-2xl bg-obsidian-surface border border-slate-800 text-center font-mono">
              <span className="text-[10px] text-slate-400 block">PROPIOS</span>
              <span className="text-xl font-black text-white">{ownCount}</span>
            </div>
            {isCoach && (
              <button onClick={() => setEditing({})} className="btn-volt flex items-center gap-1.5 px-4 py-3 rounded-2xl text-xs font-black">
                <Plus className="w-4 h-4" aria-hidden="true" />Agregar video
              </button>
            )}
          </div>
        </div>
      </div>

      <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
        <div className="flex items-center gap-1.5 overflow-x-auto pb-1 md:pb-0 max-w-full no-scrollbar">
          {['all', ...categories].map(c => (
            <button key={c} onClick={() => setActiveCategory(c)} aria-pressed={activeCategory === c}
              className={`px-3 py-1.5 rounded-xl text-xs font-bold whitespace-nowrap transition-all ${activeCategory === c ? 'bg-volt text-ink font-black' : 'bg-obsidian-card text-slate-400 hover:text-white border border-slate-800'}`}>
              {c === 'all' ? 'Todos' : c}
            </button>
          ))}
        </div>
        <label className="relative w-full md:w-72 shrink-0">
          <span className="sr-only">Buscar video</span>
          <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" aria-hidden="true" />
          <input type="text" placeholder="Buscar por ejercicio o clave técnica…" value={searchTerm} onChange={(e) => setSearchTerm(e.target.value)}
            className="w-full pl-10 pr-4 py-2 rounded-xl bg-obsidian-surface border border-slate-800 text-xs text-white placeholder-slate-500 focus:outline-none focus:border-volt" />
        </label>
      </div>

      {filteredVideos.length === 0 && (
        <p className="text-sm text-slate-400 p-8 text-center border border-dashed border-slate-800 rounded-3xl">
          {videos.length ? 'Ningún video coincide con la búsqueda.' : isCoach ? 'Todavía no hay videos. Agregá el primero.' : 'Tu profe todavía no cargó videos.'}
        </p>
      )}

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
        {filteredVideos.map(video => {
          const thumb = videoThumb(video);
          return (
            <div key={video.id} className="bg-obsidian-card/90 border border-slate-800/80 rounded-3xl overflow-hidden flex flex-col hover:border-volt/50 transition-all group shadow-xl">
              <button type="button" onClick={() => setSelectedVideo(video)} aria-label={`Ver video: ${video.name}`} className="theme-dark relative aspect-video bg-black overflow-hidden">
                {thumb ? (
                  <img src={thumb} alt="" loading="lazy" className="w-full h-full object-cover opacity-80 group-hover:opacity-100 transition-opacity"
                    onError={(e) => { e.currentTarget.src = FALLBACK; }} />
                ) : video.fileUrl ? (
                  <video src={`${video.fileUrl}#t=0.5`} preload="metadata" muted playsInline className="w-full h-full object-cover opacity-80" />
                ) : (
                  <img src={FALLBACK} alt="" loading="lazy" className="w-full h-full object-cover opacity-60" />
                )}
                <span className="absolute inset-0 flex items-center justify-center">
                  <span className="w-12 h-12 rounded-2xl bg-volt text-ink flex items-center justify-center shadow-lg"><Play className="w-5 h-5 fill-ink ml-0.5" aria-hidden="true" /></span>
                </span>
                <span className="absolute bottom-2.5 left-2.5 px-2.5 py-0.5 rounded-lg bg-obsidian/90 text-[10px] text-volt font-mono font-bold border border-volt/20">{video.category}</span>
                {video.source === 'upload' && <span className="absolute top-2.5 right-2.5 px-2 py-0.5 rounded-lg bg-emerald-500 text-night text-[10px] font-black">PROPIO</span>}
              </button>
              <div className="p-4 flex-1 flex flex-col justify-between gap-3">
                <div>
                  <h3 className="text-sm font-bold text-white leading-snug">{video.name}</h3>
                  {video.cue && (
                    <div className="p-2.5 mt-2 rounded-xl bg-obsidian-surface border border-slate-800/80 flex items-start gap-2 text-[11px] text-slate-300 leading-relaxed">
                      <Lightbulb className="w-3.5 h-3.5 text-amber-400 shrink-0 mt-0.5" aria-hidden="true" /><span>{video.cue}</span>
                    </div>
                  )}
                </div>
                <div className="pt-2 border-t border-slate-800/80 flex items-center justify-between text-xs">
                  <button onClick={() => setSelectedVideo(video)} className="text-volt font-bold flex items-center gap-1.5 font-mono">VER VIDEO <Play className="w-3 h-3 fill-volt" aria-hidden="true" /></button>
                  {isCoach && (
                    <span className="flex items-center gap-2">
                      {usedIn[video.id] ? <span className="text-[10px] text-slate-500">en {usedIn[video.id]} ejercicios</span> : null}
                      <button onClick={() => setEditing(video)} aria-label={`Editar ${video.name}`} className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800"><Edit2 className="w-3.5 h-3.5" /></button>
                    </span>
                  )}
                </div>
              </div>
            </div>
          );
        })}
      </div>

      {editing && (
        <VideoForm
          initial={editing.id ? editing : null}
          categories={categories.length ? categories : ['Tren Inferior', 'Tren Superior', 'Core', 'Movilidad']}
          mode={mode}
          uploadVideo={uploadVideo}
          onSave={onSaveVideo}
          onDelete={(v) => {
            if (usedIn[v.id] && !window.confirm(`Este video está asignado a ${usedIn[v.id]} ejercicios de rutinas. Si lo borrás, esos ejercicios quedan sin video. ¿Seguir?`)) return false;
            return onDeleteVideo(v);
          }}
          onClose={() => setEditing(null)}
          notify={notify}
        />
      )}
    </div>
  );
}
