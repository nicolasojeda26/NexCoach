import React from 'react';
import { reportError } from '../platform/errors';

// Si una pantalla falla, se muestra un aviso con "Reintentar" en vez de dejar la app en blanco.
export default class ErrorBoundary extends React.Component {
  constructor(props) {
    super(props);
    this.state = { error: null };
  }

  static getDerivedStateFromError(error) {
    return { error };
  }

  componentDidCatch(error, info) {
    reportError(error, { componentStack: info?.componentStack });
  }

  componentDidUpdate(prev) {
    // Al cambiar de pantalla se intenta de nuevo.
    if (this.state.error && prev.resetKey !== this.props.resetKey) this.setState({ error: null });
  }

  render() {
    if (!this.state.error) return this.props.children;
    return (
      <div role="alert" className="max-w-md mx-auto my-10 p-6 rounded-3xl bg-slate-900 border border-rose-500/30 text-center space-y-3">
        <h2 className="text-lg font-black text-white">Algo salió mal en esta pantalla</h2>
        <p className="text-xs text-slate-400">Ya nos llegó el aviso del error. Tus datos están a salvo.</p>
        <div className="flex justify-center gap-2">
          <button onClick={() => this.setState({ error: null })} className="btn-volt px-4 py-2 rounded-xl text-xs font-black">Reintentar</button>
          <button onClick={() => window.location.reload()} className="px-4 py-2 rounded-xl border border-slate-700 text-xs font-bold text-slate-200">Recargar la app</button>
        </div>
      </div>
    );
  }
}
