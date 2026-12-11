import React from 'react';
import { Award, Printer } from 'lucide-react';
import { getNavModules, isExtraEnabled } from '../domain/custom';
import { NAV_ICONS, navBadges } from './navIcons';

export default function Sidebar({ currentTab, setCurrentTab, currentRole, appState, onOpenReport, onOpenBadges }) {
  // Secciones según lo que configuró el profe (prendidas, nombre y orden).
  const items = getNavModules(appState.coach, currentRole, { assistant: appState.isAssistant });
  const badges = navBadges(appState, currentRole);
  const showReport = isExtraEnabled(appState.coach, 'report');
  const showBadges = isExtraEnabled(appState.coach, 'badges');

  return (
    <aside aria-label="Menú principal" className="w-full md:w-64 bg-obsidian-card/70 md:border-r border-slate-800/80 p-4 shrink-0 flex flex-col justify-between backdrop-blur-md">
      <nav className="flex md:flex-col gap-1.5 overflow-x-auto md:overflow-visible pb-2 md:pb-0" data-testid="sidebar-nav">
        {items.map(item => {
          const Icon = NAV_ICONS[item.icon] || NAV_ICONS.LayoutDashboard;
          const isActive = currentTab === item.id;
          const badge = badges[item.id];
          return (
            <button
              key={item.id}
              onClick={() => setCurrentTab(item.id)}
              aria-current={isActive ? 'page' : undefined}
              data-nav={item.id}
              className={`flex items-center justify-between w-full gap-1 px-3.5 py-2.5 min-h-[44px] rounded-2xl font-semibold text-xs md:text-sm whitespace-nowrap transition-all ${
                isActive
                  ? 'bg-volt text-ink font-black shadow-lg shadow-volt/20 scale-[1.02]'
                  : item.highlight
                  ? 'text-volt hover:bg-volt/10'
                  : 'text-slate-400 hover:text-white hover:bg-slate-800/50'
              }`}
            >
              <div className="flex items-center gap-3 min-w-0">
                <Icon aria-hidden="true" className={`w-4 h-4 md:w-5 md:h-5 shrink-0 ${isActive ? 'text-ink' : item.highlight ? 'text-volt' : 'text-slate-400'}`} />
                <span className="truncate">{item.label}</span>
              </div>
              {badge && (
                <span className={`shrink-0 ml-2 px-2 py-0.5 rounded-full text-[11px] font-mono font-bold ${
                  isActive ? 'bg-obsidian text-volt' : 'bg-rose-500/20 text-rose-400 border border-rose-500/30'
                }`}>
                  {badge}
                </span>
              )}
            </button>
          );
        })}
      </nav>

      {(showReport || showBadges) && (
        <div className="hidden md:flex flex-col gap-2 pt-4 border-t border-slate-800/80 mt-4">
          {showReport && (
            <button
              onClick={onOpenReport}
              className="flex items-center gap-2.5 px-3.5 py-2.5 rounded-2xl bg-obsidian-surface hover:bg-slate-800 text-slate-200 text-xs font-bold transition-all border border-slate-800 hover:border-slate-700"
            >
              <Printer className="w-4 h-4 text-volt" />
              <span>Informe PDF Mensual</span>
            </button>
          )}
          {showBadges && (
            <button
              onClick={onOpenBadges}
              className="flex items-center gap-2.5 px-3.5 py-2.5 rounded-2xl bg-cyber/10 hover:bg-cyber/20 text-cyber text-xs font-bold transition-all border border-cyber/25"
            >
              <Award className="w-4 h-4 text-cyber" />
              <span>Récords (PRs) & Medallas</span>
            </button>
          )}
        </div>
      )}
    </aside>
  );
}
