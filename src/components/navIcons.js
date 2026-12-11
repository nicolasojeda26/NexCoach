import {
  LayoutDashboard, Users, CalendarDays, Dumbbell, Ruler, TrendingUp, Video, CreditCard,
  MessageSquare, Droplets, Layers, Settings, ShieldCheck, UserCircle2, BookOpen, Palette,
  MessageCircle, CalendarCheck, CalendarClock, Camera, BarChart3, Table
} from 'lucide-react';

// Íconos de cada sección (los nombres están en src/domain/custom.js → MODULES).
export const NAV_ICONS = {
  LayoutDashboard, Users, CalendarDays, Dumbbell, Ruler, TrendingUp, Video, CreditCard,
  MessageSquare, Droplets, Layers, Settings, ShieldCheck, UserCircle2, BookOpen, Palette,
  MessageCircle, CalendarCheck, CalendarClock, Camera, BarChart3, Table
};

// Contadores que se muestran al lado de cada sección.
export function navBadges(appState, role) {
  const msgs = appState.messages || [];
  if (role !== 'coach') {
    const unread = msgs.filter(m => m.from === 'coach' && !m.readByStudent && m.studentId === appState.activeStudent?.id).length;
    return { messages: unread || null };
  }
  const pending = appState.payments.filter(p => p.status === 'overdue' || p.status === 'pending').length;
  const reviews = (appState.techniqueSubmissions || []).filter(s => s.status === 'pending').length;
  const blocked = (appState.students || []).filter(s => s.access?.blocked && s.status !== 'inactive').length;
  const unread = msgs.filter(m => m.from === 'student' && !m.readByCoach).length;
  return { payments: pending || null, feedback: reviews || null, users: blocked || null, messages: unread || null };
}
