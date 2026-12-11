import React, { useState } from 'react';
import { useEscape } from '../hooks/useEscape';
import { MoreHorizontal, X, Printer, Award } from 'lucide-react';
import { getNavModules, isExtraEnabled } from '../domain/custom';
import { NAV_ICONS, navBadges } from './navIcons';

export default function BottomNav({ currentTab, setCurrentTab, currentRole, appState, onOpenReport, onOpenBadges }) {
  const [showMoreMenu, setShowMoreMenu] = useState(false);
  useEscape(showMoreMenu, () => setShowMoreMenu(false));
  // Barra inferior: las secciones "fijadas" por el profe (hasta 4); el resto va a "Más".
  const all = getNavModules(appState.coach, currentRole, { assistant: appState.isAssistant }).map(m => ({ ...m, Icon: NAV_ICONS[m.icon] || NAV_ICONS.LayoutDashboard }));
  const badges = navBadges(appState, currentRole);
  const pinned = (all.filter(m => m.pinned).length ? all.filter(m => m.pinned) : all).slice(0, 4);
  const pinnedIds = new Set(pinned.map(m => m.id));
  const items = [
    ...pinned.map(m => ({ id: m.id, label: m.short, icon: m.Icon, highlight: m.highlight && currentRole === 'student', badge: badges[m.id] })),
    { id: 'more', label: 'Más', icon: MoreHorizontal, isMore: true,
      badge: all.filter(m => !pinnedIds.has(m.id)).reduce((acc, m) => acc + (badges[m.id] || 0), 0) || null }
  ];
  const showReport = isExtraEnabled(appState.coach, 'report');
  const showBadges = isExtraEnabled(appState.coach, 'badges');

  const handleItemClick = (item) => {
    if (item.isMore) {
      setShowMoreMenu(prev => !prev);
    } else {
      setShowMoreMenu(false);
      setCurrentTab(item.id);
    }
  };

  const moreSubItems = all.filter(m => !pinnedIds.has(m.id)).map(m => ({ id: m.id, label: m.label, icon: m.Icon }));

  return (
    <>
      {/* Mobile "Más" Bottom Sheet Modal */}
      {showMoreMenu && (
        <div className="md:hidden fixed inset-0 z-50 bg-black/75 backdrop-blur-sm animate-fadeIn flex flex-col justify-end">
          <div className="bg-slate-900 border-t border-slate-800 rounded-t-3xl p-5 pb-10 space-y-4 shadow-2xl max-h-[80vh] overflow-y-auto">
            <div className="flex items-center justify-between pb-2 border-b border-slate-800">
              <span className="text-sm font-black text-white">Menú</span>
              <button
                onClick={() => setShowMoreMenu(false)}
                className="p-1 rounded-full bg-slate-800 text-slate-400 hover:text-white"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Quick Special Modals */}
            {(showReport || showBadges) && <div className="grid grid-cols-2 gap-2 pb-2">
              {showReport && <button
                onClick={() => {
                  setShowMoreMenu(false);
                  onOpenReport();
                }}
                className="flex items-center gap-2 p-3 rounded-2xl bg-volt/15 border border-volt/30 text-volt font-bold text-xs"
              >
                <Printer className="w-4 h-4 shrink-0" />
                <span>Informe PDF</span>
              </button>}

              {showBadges && <button
                onClick={() => {
                  setShowMoreMenu(false);
                  onOpenBadges();
                }}
                className="flex items-center gap-2 p-3 rounded-2xl bg-cyber/15 border border-cyber/30 text-cyber font-bold text-xs"
              >
                <Award className="w-4 h-4 shrink-0" />
                <span>Récords & PRs</span>
              </button>}
            </div>}

            {/* Secondary navigation items */}
            <div className="grid grid-cols-2 gap-2">
              {moreSubItems.map(sub => {
                const Icon = sub.icon;
                const isActive = currentTab === sub.id;
                return (
                  <button
                    key={sub.id}
                    aria-current={isActive ? 'page' : undefined}
                    onClick={() => {
                      setCurrentTab(sub.id);
                      setShowMoreMenu(false);
                    }}
                    className={`flex items-center gap-2.5 p-3 rounded-2xl border text-left transition-all ${
                      isActive
                        ? 'bg-volt text-ink font-black border-volt shadow-lg shadow-volt/20'
                        : 'bg-obsidian-surface border-slate-800 text-slate-300 hover:border-slate-700'
                    }`}
                  >
                    <Icon className={`w-4 h-4 shrink-0 ${isActive ? 'text-ink' : 'text-volt'}`} />
                    <span className="text-xs font-semibold leading-tight">{sub.label}</span>
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* Fixed Bottom Navigation Bar for Mobile */}
      <nav aria-label="Navegación principal" className="md:hidden fixed bottom-0 left-0 right-0 z-40 bg-slate-950/92 backdrop-blur-xl border-t border-slate-800/80 bottom-nav-safe">
        <div className="flex items-center justify-around px-2 py-1.5">
          {items.map(item => {
            const Icon = item.icon;
            const isActive = !item.isMore && currentTab === item.id;
            const isMoreActive = item.isMore && showMoreMenu;

            return (
              <button
                key={item.id}
                data-bottom-nav={item.id}
                onClick={() => handleItemClick(item)}
                aria-current={isActive ? 'page' : undefined}
                aria-expanded={item.isMore ? showMoreMenu : undefined}
                className={`relative flex flex-col items-center justify-center flex-1 py-1 px-1 rounded-2xl transition-all ${
                  item.highlight
                    ? 'text-volt-neon'
                    : isActive || isMoreActive
                    ? 'text-volt-neon font-black'
                    : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                <div className={`relative p-1.5 rounded-xl transition-all ${
                  item.highlight
                    ? 'btn-volt shadow-volt-md scale-110 mb-0.5'
                    : isActive || isMoreActive
                    ? 'bg-volt-neon/15 text-volt-neon ring-1 ring-volt-neon/30'
                    : ''
                }`}>
                  <Icon className={`w-5 h-5 ${item.highlight ? 'text-ink fill-ink' : ''}`} />
                  {item.badge && (
                    <span className="absolute -top-1 -right-1.5 w-4 h-4 rounded-full bg-rose-500 text-white text-[9px] font-black flex items-center justify-center shadow-md">
                      {item.badge}
                    </span>
                  )}
                </div>

                <span className={`text-[10px] mt-0.5 tracking-tight ${
                  isActive || isMoreActive ? 'font-black text-volt-neon' : 'font-semibold'
                }`}>
                  {item.label}
                </span>

                {isActive && (
                  <span className="w-1.5 h-1.5 rounded-full bg-volt-neon mt-0.5 shadow-sm shadow-volt-neon" />
                )}
              </button>
            );
          })}
        </div>
      </nav>
    </>
  );
}
