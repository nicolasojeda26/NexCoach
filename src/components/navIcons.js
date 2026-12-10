import {
  LayoutDashboard, Users, CalendarDays, Dumbbell, Ruler, TrendingUp, Video, CreditCard,
  MessageSquare, Droplets, Layers, Settings, ShieldCheck, UserCircle2, BookOpen, Palette
} from 'lucide-react';

// Íconos de cada sección (los nombres están en src/domain/custom.js → MODULES).
export const NAV_ICONS = {
  LayoutDashboard, Users, CalendarDays, Dumbbell, Ruler, TrendingUp, Video, CreditCard,
  MessageSquare, Droplets, Layers, Settings, ShieldCheck, UserCircle2, BookOpen, Palette
};

// Contadores que se muestran al lado de cada sección (solo para el profe).
export function navBadges(appState, role) {
  if (role !== 'coach') return {};
  const pending = appState.payments.filter(p => p.status === 'overdue' || p.status === 'pending').length;
  const reviews = (appState.techniqueSubmissions || []).filter(s => s.status === 'pending').length;
  const blocked = (appState.students || []).filter(s => s.access?.blocked && s.status !== 'inactive').length;
  return { payments: pending || null, feedback: reviews || null, users: blocked || null };
}
