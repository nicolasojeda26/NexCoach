import React from 'react';
import { useEscape } from '../hooks/useEscape';
import { X, ExternalLink, Play, Lightbulb } from 'lucide-react';

export default function VideoModal({ video, onClose }) {
  useEscape(Boolean(video), onClose);

  if (!video) return null;


  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm animate-fadeIn" onClick={onClose} role="dialog" aria-modal="true" aria-label={video.name}>
      <div className="bg-slate-900 border border-slate-700 w-full max-w-lg rounded-2xl overflow-hidden shadow-2xl flex flex-col max-h-[90vh]" onClick={(e) => e.stopPropagation()}>
        {/* Header */}
        <div className="flex items-center justify-between p-4 border-b border-slate-800 bg-slate-900/90">
          <div className="flex items-center gap-2">
            <span className="p-1.5 rounded-lg bg-emerald-500/10 text-emerald-400">
              <Play className="w-4 h-4 fill-emerald-400" />
            </span>
            <div>
              <h3 className="text-base font-bold text-white leading-tight">{video.name}</h3>
              <span className="text-xs text-emerald-400 font-medium">{video.category}</span>
            </div>
          </div>
          <button
            onClick={onClose}
            aria-label="Cerrar video"
            className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Reproductor: video propio, YouTube o link externo */}
        <div className="relative aspect-[9/16] max-h-[60vh] w-full bg-black flex items-center justify-center overflow-hidden">
          {video.fileUrl ? (
            <video src={video.fileUrl} poster={video.thumbUrl || undefined} controls autoPlay playsInline className="w-full h-full object-contain" />
          ) : video.youtubeId ? (
            <iframe
              src={`https://www.youtube.com/embed/${video.youtubeId}?autoplay=1&playsinline=1&rel=0`}
              title={video.name}
              className="w-full h-full border-0"
              allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
              allowFullScreen
            />
          ) : (
            <a href={video.url} target="_blank" rel="noopener noreferrer" className="flex flex-col items-center gap-2 text-emerald-400 font-bold text-sm p-6 text-center">
              <Play className="w-10 h-10 fill-emerald-400" aria-hidden="true" />Abrir el video
            </a>
          )}
        </div>

        {/* Footer with Cue */}
        <div className="p-4 bg-slate-950/80 border-t border-slate-800 space-y-2">
          {video.cue && (
            <div className="flex items-start gap-2.5 p-3 rounded-xl bg-slate-900 border border-slate-800 text-xs text-slate-300">
              <Lightbulb className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
              <div>
                <span className="font-semibold text-amber-300">Clave técnica: </span>
                {video.cue}
              </div>
            </div>
          )}

          <div className="flex items-center justify-between pt-1 text-xs">
            {video.youtubeId ? (
              <a
                href={video.url}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 text-slate-400 hover:text-emerald-400 transition-colors"
              >
                <span>Abrir en YouTube</span>
                <ExternalLink className="w-3.5 h-3.5" aria-hidden="true" />
              </a>
            ) : <span />}
            <button
              onClick={onClose}
              className="px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 font-medium transition-colors"
            >
              Cerrar video
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
