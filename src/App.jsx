import React, { useState, useEffect, useMemo, useCallback } from 'react';
import Navbar from './components/Navbar';
import Sidebar from './components/Sidebar';
import BottomNav from './components/BottomNav';
import VideoModal from './components/VideoModal';
import RestTimer from './components/RestTimer';
import ReportModal from './components/ReportModal';
import PRBadgesModal from './components/PRBadgesModal';
import PWAInstallBanner from './components/PWAInstallBanner';
import AuthScreen from './components/AuthScreen';
import Toast from './components/Toast';
import AppStatusBar from './components/AppStatusBar';
import { setRootBackHandler } from './platform/backStack';
import { keepScreenOn } from './platform/native';

import DashboardView from './views/DashboardView';
import StudentsView from './views/StudentsView';
import RoutinesView from './views/RoutinesView';
import WorkoutView from './views/WorkoutView';
import AnthropometryView from './views/AnthropometryView';
import StrengthProgressView from './views/StrengthProgressView';
import VideoLibraryView from './views/VideoLibraryView';
import PaymentsView from './views/PaymentsView';
import TechniqueFeedbackView from './views/TechniqueFeedbackView';
import RoutineTemplatesView from './views/RoutineTemplatesView';
import HabitsNutritionView from './views/HabitsNutritionView';
import SettingsView from './views/SettingsView';
import UsersView from './views/UsersView';
import ProfileView from './views/ProfileView';
import LockScreen from './components/LockScreen';
import CustomizeView from './views/CustomizeView';
import ExercisesView from './views/ExercisesView';
import { BrandContext } from './components/Logo';
import { applyTheme } from './theme';
import { getBranding, getStudentPrefs, getNavModules, getLifts } from './domain/custom';
import CalendarView from './views/CalendarView';
import MessagesView from './views/MessagesView';
import ProgressPhotosView from './views/ProgressPhotosView';
import ClassesView from './views/ClassesView';
import BusinessView from './views/BusinessView';
import SheetsView from './views/SheetsView';
import { SHEET_TEMPLATE_OWNER } from './domain/sheets';
import NotificationBell from './components/NotificationBell';
import ErrorBoundary from './components/ErrorBoundary';
import { enablePush } from './platform/push';
import { setErrorContext } from './platform/errors';
import { COACH_INBOX } from './domain/model';
import { computeAccess, TABS_ALLOWED_WHEN_BLOCKED } from './domain/access';

import { useAppData } from './hooks/useAppData';
import { scopeToStudent, emptyHabits, cloneDays, newId } from './domain/model';
import { missingMonthlyCharges, monthlyPaymentId } from './domain/payments';
import { computeProgress } from './domain/progress';
import { resolveHabits } from './domain/habits';
import { effectiveStatus, periodKey, todayISO, monthLabel, addMonthsISO } from './utils/helpers';

const STUDENT_TABS = new Set(['dashboard', 'workout', 'sheets', 'routines', 'feedback', 'messages', 'calendar', 'classes', 'habits', 'anthropometry', 'strength', 'photos', 'videos', 'exercises', 'payments', 'profile']);
const COACH_ONLY_TABS = ['templates', 'students', 'users', 'settings', 'customize', 'business'];
const daysUntil = (iso, today) => Math.round((Date.parse(`${iso}T12:00:00`) - Date.parse(`${today}T12:00:00`)) / 864e5);

export default function App() {
  const data = useAppData();

  if (data.mode === 'cloud' && data.status !== 'ready') {
    return <AuthScreen data={data} />;
  }
  if (!data.state) {
    return <div className="min-h-screen flex items-center justify-center text-slate-400 text-sm">Cargando…</div>;
  }
  return <MainApp data={data} />;
}

function MainApp({ data }) {
  const { state, actions, mode, profile } = data;
  const isCloud = mode === 'cloud';
  // En la nube el rol lo define la cuenta. El ayudante usa la vista del profe, sin plata ni configuración.
  const isAssistant = isCloud && profile?.role === 'assistant';
  const lockedRole = isCloud ? (isAssistant ? 'coach' : profile?.role) : null;
  useEffect(() => { setErrorContext(() => ({ coachId: profile?.coachId, role: profile?.role || 'demo' }), isCloud); }, [profile, isCloud]);

  // Accesos directos del ícono (mantener presionado): /?tab=workout, /?tab=payments
  const [currentTab, setCurrentTabRaw] = useState(() => {
    try {
      const t = new URLSearchParams(window.location.search).get('tab');
      return t && (STUDENT_TABS.has(t) || COACH_ONLY_TABS.includes(t)) ? t : 'dashboard';
    } catch (e) { return 'dashboard'; }
  });
  const setCurrentTab = useCallback((t) => {
    setCurrentTabRaw(t);
    // Cada pantalla arranca desde arriba (en el celular quedaba scrolleada a la mitad).
    window.scrollTo({ top: 0 });
    document.getElementById('contenido')?.scrollTo?.({ top: 0 });
  }, []);
  const [demoRole, setDemoRole] = useState('coach');
  const currentRole = lockedRole || demoRole;
  const [selectedVideo, setSelectedVideo] = useState(null);
  const [activeWorkoutDay, setActiveWorkoutDay] = useState(null);
  const [activeMesoName, setActiveMesoName] = useState(null);
  const [isReportModalOpen, setIsReportModalOpen] = useState(false);
  const [isBadgesModalOpen, setIsBadgesModalOpen] = useState(false);
  const [toast, setToast] = useState(null);
  const [previewBranding, setPreviewBranding] = useState(null); // vista previa mientras el profe edita la marca
  const notify = useCallback((message, kind = 'ok') => setToast({ message, kind, at: Date.now() }), []);

  // Alumno activo: el propio (alumno en la nube) o el que elige el profe en el selector.
  const [pickedStudentId, setPickedStudentId] = useState(() => {
    try { return localStorage.getItem('nexcoach_active_student') || null; } catch (e) { return null; }
  });
  const activeStudentId = (lockedRole === 'student' ? profile.studentId : null)
    || (state.students.some(s => s.id === pickedStudentId) ? pickedStudentId : state.students[0]?.id)
    || null;
  const setActiveStudentId = (id) => {
    setPickedStudentId(id);
    setActiveWorkoutDay(null);
    try { localStorage.setItem('nexcoach_active_student', id); } catch (e) { /* noop */ }
  };

  // Acciones con aviso de error (en la nube puede fallar la conexión o un permiso).
  const run = useCallback(async (fn, okMsg) => {
    try {
      await fn();
      if (okMsg) notify(okMsg);
      return true;
    } catch (e) {
      console.error(e);
      notify(e.message || 'No se pudo guardar. Revisá la conexión.', 'error');
      return false;
    }
  }, [notify]);

  // Cuotas del mes: el profe las genera solas al abrir la app (IDs fijos, no se duplican).
  useEffect(() => {
    if (currentRole !== 'coach' || isAssistant) return;
    const missing = missingMonthlyCharges(state);
    if (missing.length) run(() => actions.upsert('payments', missing));
  }, [state.students, state.payments, state.plans, state.coach?.billingDay, currentRole]); // eslint-disable-line react-hooks/exhaustive-deps

  // Estado derivado para las pantallas.
  const viewState = useMemo(() => {
    const today = todayISO();
    const payments = state.payments.map(p => ({ ...p, status: effectiveStatus(p, today) }));
    const students = state.students.map(s => {
      const latest = payments
        .filter(p => p.studentId === s.id)
        .sort((a, b) => periodKey(b.monthPeriod) - periodKey(a.monthPeriod))[0];
      const access = computeAccess(s, payments, state.coach, today);
      const base = latest ? { ...s, paymentStatus: latest.status, nextDueDate: latest.status === 'paid' ? s.nextDueDate : latest.dueDate } : s;
      return { ...base, access };
    });
    const activeStudent = students.find(s => s.id === activeStudentId) || null;
    const scoped = activeStudent ? scopeToStudent({ ...state, payments }, activeStudent.id) : scopeToStudent({}, null);
    const studentPlan = state.plans.find(p => p.id === activeStudent?.planId);
    const habitsDoc = activeStudent ? resolveHabits(scoped.habits, activeStudent.id, today, state.coach?.habitDefaults) : null;
    const progress = computeProgress({ studentPlan, scoped, today, lifts: getLifts(state.coach) });
    // Para el alumno, las correcciones de técnica son solo las suyas.
    const techniqueSubmissions = currentRole === 'student' ? scoped.techniqueSubmissions : state.techniqueSubmissions;
    const activeAccess = activeStudent?.access || { blocked: false, reason: 'ok' };
    return { ...state, payments, students, techniqueSubmissions, activeStudent, activeAccess, scoped, studentPlan, habitsDoc, progress, isAssistant };
  }, [state, activeStudentId, currentRole, isAssistant]);

  // El profe mantiene actualizado el campo "blocked" de cada alumno (las reglas de seguridad lo usan;
  // el servidor hace lo mismo todos los días y cuando cambia una cuota).
  useEffect(() => {
    if (currentRole !== 'coach' || isAssistant) return;
    const changed = viewState.students
      .filter(s => Boolean(s.blocked) !== s.access.blocked || (s.blockReason || 'ok') !== s.access.reason)
      .map(s => {
        const raw = state.students.find(x => x.id === s.id);
        return { ...raw, blocked: s.access.blocked, blockReason: s.access.reason };
      });
    if (changed.length) run(() => actions.upsert('students', changed));
  }, [viewState.students, currentRole]); // eslint-disable-line react-hooks/exhaustive-deps

  // Marca del profe + preferencias del alumno → colores, tema, letra y bordes de toda la app.
  const branding = useMemo(() => getBranding(state.coach), [state.coach]);
  const studentPrefs = currentRole === 'student' ? getStudentPrefs(viewState.activeStudent) : null;
  useEffect(() => {
    const b = previewBranding || branding;
    const theme = studentPrefs && studentPrefs.theme !== 'coach' ? studentPrefs.theme : b.theme;
    const fontSize = previewBranding?.fontSize || (studentPrefs ? studentPrefs.fontSize : state.coach?.coachFontSize) || 'md';
    applyTheme({ primary: b.primary, accent: b.accent, theme, fontSize, radius: b.radius, appName: b.appName });
  }, [branding, previewBranding, studentPrefs?.theme, studentPrefs?.fontSize, state.coach?.coachFontSize]); // eslint-disable-line react-hooks/exhaustive-deps

  // Si el profe apaga una sección, el alumno que estaba ahí vuelve al inicio.
  const navIds = useMemo(() => new Set(getNavModules(state.coach, currentRole, { assistant: isAssistant }).map(m => m.id)), [state.coach, currentRole, isAssistant]);
  useEffect(() => {
    if (!navIds.has(currentTab) && currentTab !== 'dashboard') setCurrentTab(navIds.has('dashboard') ? 'dashboard' : [...navIds][0]);
  }, [navIds, currentTab, setCurrentTab]);

  // Volver de conectar Mercado Pago (?mpconnect=ok|error|cancelled|expired)
  useEffect(() => {
    try {
      const st = new URLSearchParams(window.location.search).get('mpconnect');
      if (!st) return;
      const msgs = {
        ok: ['¡Listo! Mercado Pago quedó conectado. Tus alumnos ya pueden pagar la cuota desde la app.', 'ok'],
        cancelled: ['Cancelaste la conexión con Mercado Pago.', 'error'],
        expired: ['La conexión tardó demasiado. Probá de nuevo.', 'error'],
        error: ['Mercado Pago no pudo completar la conexión. Probá de nuevo en unos minutos.', 'error']
      };
      const [m, k] = msgs[st] || msgs.error;
      notify(m, k);
      setCurrentTab('settings');
      window.history.replaceState(window.history.state, '', window.location.pathname);
    } catch (e) { /* noop */ }
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  // Botón "Atrás" de Android: desde cualquier pantalla vuelve al inicio; en el inicio sale.
  useEffect(() => setRootBackHandler(() => {
    if (currentTab !== 'dashboard') { setCurrentTab('dashboard'); return true; }
    return false;
  }), [currentTab, setCurrentTab]);

  // La pantalla no se apaga mientras se entrena.
  useEffect(() => {
    keepScreenOn(currentTab === 'workout');
    return () => { keepScreenOn(false); };
  }, [currentTab]);

  // Aviso al volver de Mercado Pago (?mp=ok|pending|error)
  useEffect(() => {
    try {
      const mp = new URLSearchParams(window.location.search).get('mp');
      if (!mp) return;
      if (mp === 'ok') notify('¡Pago acreditado! La cuota se marca pagada en unos segundos.');
      else if (mp === 'pending') notify('El pago quedó pendiente. Te avisamos cuando se acredite.');
      else notify('El pago no se completó. Podés intentar de nuevo o pagar por transferencia.', 'error');
      setCurrentTab('payments');
      window.history.replaceState(window.history.state, '', window.location.pathname);
    } catch (e) { /* noop */ }
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const handleRoleChange = (role) => {
    setDemoRole(role);
    if (role === 'student' && !STUDENT_TABS.has(currentTab)) setCurrentTab('workout');
    if (role === 'coach' && currentTab === 'profile') setCurrentTab('dashboard');
    if (role === 'student' && currentTab === 'business') setCurrentTab('workout');
    if (role === 'student' && COACH_ONLY_TABS.includes(currentTab)) setCurrentTab('workout');
  };

  // ---------------------------------------------------------------- Pagos
  const handleUpdatePayment = (p) => run(async () => {
    await actions.upsert('payments', p);
    if (p.status === 'paid') {
      const s = state.students.find(x => x.id === p.studentId);
      if (s) await actions.upsert('students', { ...s, lastPaymentDate: p.paidDate || s.lastPaymentDate, nextDueDate: addMonthsISO(p.dueDate || todayISO(), 1) });
    }
  });
  const handleAddPayment = (p) => run(() => actions.upsert('payments', p), 'Cuota creada');
  const handleUpdateCoachInfo = (patch, okMsg = 'Datos guardados') => run(() => actions.updateCoach(patch), okMsg);
  const handleDeletePayment = (id) => run(() => actions.remove('payments', id), 'Cuota eliminada');

  // ---------------------------------------------------------------- Planes
  const handleSavePlan = (plan, { updatePending } = {}) => run(async () => {
    await actions.upsert('plans', plan);
    if (updatePending) {
      const studentIds = new Set(state.students.filter(s => s.planId === plan.id).map(s => s.id));
      const pend = state.payments.filter(p => studentIds.has(p.studentId) && p.status !== 'paid' && p.status !== 'waived' && p.amount !== plan.price);
      if (pend.length) await actions.upsert('payments', pend.map(p => ({ ...p, amount: plan.price })));
    }
  }, 'Plan guardado');
  const handleDeletePlan = (id) => run(() => actions.remove('plans', id), 'Plan eliminado');

  // ---------------------------------------------------------------- Videoteca
  const handleSaveVideo = (video) => run(() => actions.upsert('videoLibrary', video), 'Video guardado');
  const handleDeleteVideo = (video) => run(async () => {
    await actions.remove('videoLibrary', video.id);
    if (video.storagePath) await actions.deleteFile(video.storagePath).catch(() => {});
    if (video.thumbPath) await actions.deleteFile(video.thumbPath).catch(() => {});
  }, 'Video eliminado');

  // ---------------------------------------------------------------- Avisos
  // En la nube los crea el servidor; en la demo, la propia app.
  const localNotify = (notice) => {
    if (mode !== 'local') return;
    actions.upsert('notifications', { id: newId('ntf'), read: false, createdAt: new Date().toISOString(), ...notice }).catch(() => {});
  };
  const [pushOn, setPushOn] = useState(false);
  const handleEnablePush = async () => {
    try {
      const { token, platform } = await enablePush({
        onMessage: ({ title, body, tab, open }) => {
          if (open && tab) { setCurrentTab(tab); return; }
          notify(`${title || 'Aviso'}${body ? `: ${body}` : ''}`);
        }
      });
      await actions.registerPushToken(token, { platform });
      setPushOn(true);
      notify('Listo: vas a recibir las notificaciones en este dispositivo.');
    } catch (e) { notify(e.message, 'error'); }
  };
  // Tocar una notificación push abre la pantalla correspondiente.
  useEffect(() => {
    if (!('serviceWorker' in navigator)) return undefined;
    const onMsg = (e) => { if (e.data?.type === 'open-tab' && e.data.tab) setCurrentTab(e.data.tab); };
    navigator.serviceWorker.addEventListener('message', onMsg);
    return () => navigator.serviceWorker.removeEventListener('message', onMsg);
  }, [setCurrentTab]);

  // Avisos guardados + recordatorios calculados (cuota por vencer, morosos).
  const bellItems = useMemo(() => {
    const today = todayISO();
    if (currentRole === 'student') {
      const stored = viewState.scoped.notifications || [];
      const derived = (viewState.scoped.payments || [])
        .filter(p => p.dueDate && p.status !== 'paid' && p.status !== 'waived' && daysUntil(p.dueDate, today) <= 3)
        .filter(p => !stored.some(n => n.id === `pay-soon-${p.id}` || n.id === `pay-today-${p.id}` || n.id === `pay-overdue-${p.id}`))
        .map(p => {
          const d = daysUntil(p.dueDate, today);
          return { id: `calc-pay-${p.id}`, derived: true, read: false, tab: 'payments', kind: 'payment',
            title: d < 0 ? 'Tenés una cuota vencida' : d === 0 ? 'Hoy vence tu cuota' : `Tu cuota vence en ${d} ${d === 1 ? 'día' : 'días'}`,
            body: `${p.monthPeriod}: $${Number(p.amount || 0).toLocaleString('es-AR')}`, createdAt: `${today}T23:59:59.000Z`, hideTime: true };
        });
      return [...derived, ...stored].sort((a, b) => (b.createdAt || '').localeCompare(a.createdAt || '')).slice(0, 40);
    }
    const stored = (viewState.notifications || []).filter(n => n.studentId === COACH_INBOX);
    return [...stored].sort((a, b) => (b.createdAt || '').localeCompare(a.createdAt || '')).slice(0, 40);
  }, [viewState, currentRole]);
  const markNotifications = (list) => {
    const docs = list.filter(n => !n.derived && !n.read).map(({ derived, ...n }) => ({ ...n, read: true })); // eslint-disable-line no-unused-vars
    if (docs.length) run(() => actions.upsert('notifications', docs));
  };
  const openNotification = (n) => {
    markNotifications([n]);
    if (n.refStudentId && currentRole === 'coach') setActiveStudentId(n.refStudentId);
    if (n.tab) setCurrentTab(n.tab);
  };

  // ---------------------------------------------------------------- Mensajes, fotos y clases
  const handleSendMessage = (msg) => run(async () => {
    await actions.upsert('messages', msg);
    const st = state.students.find(x => x.id === msg.studentId);
    if (msg.from === 'student') localNotify({ studentId: COACH_INBOX, title: `Mensaje de ${st?.name || 'un alumno'}`, body: msg.text || '📷 Foto', tab: 'messages', kind: 'message', refStudentId: msg.studentId });
    else localNotify({ studentId: msg.studentId, title: `Mensaje de ${state.coach?.name || 'tu profe'}`, body: msg.text || '📷 Foto', tab: 'messages', kind: 'message' });
  });
  const handleMarkMessagesRead = (msgs) => run(() => actions.upsert('messages', msgs));
  const handleSavePhotoSet = (doc) => run(() => actions.upsert('progressPhotos', doc), 'Foto guardada');
  const handleDeletePhotoSet = (id) => run(() => actions.remove('progressPhotos', id), 'Fotos borradas');
  const handleSaveClass = (c) => run(() => actions.upsert('classes', c), 'Clase guardada');
  const handleDeleteClass = (id) => run(async () => {
    await actions.remove('classes', id);
    const related = state.bookings.filter(b => b.classId === id);
    for (const b of related) await actions.remove('bookings', b.id);
  }, 'Clase eliminada');
  const handleBook = (b) => run(async () => {
    const cls = state.classes.find(c => c.id === b.classId);
    const taken = state.bookings.filter(x => x.classId === b.classId && x.date === b.date).length;
    if (mode === 'local' && cls && taken >= cls.capacity) throw new Error('La clase ya está completa.');
    await actions.upsert('bookings', b);
  }, 'Lugar reservado');
  const handleCancelBooking = (b) => run(() => actions.remove('bookings', b.id), 'Reserva cancelada');
  // Planillas
  const handleSaveSheet = (sh) => {
    const isNew = !state.sheets.some(x => x.id === sh.id);
    return run(async () => {
      await actions.upsert('sheets', sh);
      if (isNew && sh.studentId && sh.studentId !== SHEET_TEMPLATE_OWNER) localNotify({ studentId: sh.studentId, title: 'Tu profe te cargó una planilla', body: sh.title, tab: 'sheets', kind: 'sheet' });
    });
  };
  const handleDeleteSheet = (id) => run(async () => {
    await actions.remove('sheets', id);
    if (state.sheetEntries.some(e => e.id === id)) await actions.remove('sheetEntries', id);
  }, 'Pestaña borrada');
  const handleSaveEntries = (doc) => run(() => actions.upsert('sheetEntries', doc));
  const handleUpdateStaff = (m) => run(() => actions.upsert('staff', m), m.active === false ? 'Ayudante desactivado' : 'Ayudante reactivado');

  // ---------------------------------------------------------------- Biblioteca de ejercicios
  const handleSaveExercise = (ex) => run(() => actions.upsert('exercises', ex), 'Ejercicio guardado');
  const handleDeleteExercise = (id) => run(() => actions.remove('exercises', id), 'Ejercicio eliminado');

  // Metas de hábitos por defecto aplicadas a todos los alumnos.
  const handleApplyHabitDefaults = (d) => run(async () => {
    const today = todayISO();
    const docs = state.students.map(s => {
      const current = resolveHabits(state.habits.find(h => h.studentId === s.id), s.id, today, d);
      return { ...current, ...d, id: s.id, studentId: s.id };
    });
    if (docs.length) await actions.upsert('habits', docs);
  }, 'Metas aplicadas a todos los alumnos');

  // ---------------------------------------------------------------- Perfil del alumno
  const handleSaveOwnProfile = (studentId, patch, okMsg = 'Datos guardados') => run(() => (currentRole === 'student'
    ? actions.updateOwnProfile(studentId, patch)
    : actions.upsert('students', { ...state.students.find(x => x.id === studentId), ...patch })), okMsg);
  const handleResetPassword = () => run(() => data.auth.resetPassword(data.user?.email || ''), 'Te mandamos un email para crear una contraseña nueva.');

  // ---------------------------------------------------------------- Alumnos
  const handleAddStudent = (newStudent) => run(async () => {
    const plan = state.plans.find(p => p.id === newStudent.planId);
    const [y, m] = todayISO().split('-').map(Number);
    await actions.upsert('students', newStudent);
    await actions.upsert('payments', {
      id: monthlyPaymentId(newStudent.id, y, m - 1),
      studentId: newStudent.id,
      studentName: newStudent.name,
      monthPeriod: monthLabel(),
      amount: plan?.price || 0,
      dueDate: newStudent.nextDueDate,
      paidDate: null,
      status: 'pending',
      method: 'Transferencia Bancaria',
      receiptUrl: null,
      notes: 'Primera cuota generada al dar de alta al alumno.'
    });
    await actions.upsert('habits', emptyHabits(newStudent.id, state.coach?.habitDefaults));
    setActiveStudentId(newStudent.id);
  }, 'Alumno creado');

  const handleUpdateStudent = (input) => run(async () => {
    // "access" se calcula en pantalla: no se guarda.
    const { access, ...rest } = input; // eslint-disable-line no-unused-vars
    const prevSt = state.students.find(x => x.id === rest.id);
    // Fecha de baja (para el panel de caja) y de vuelta a activo.
    const s = rest.status === 'inactive' && prevSt?.status !== 'inactive' ? { ...rest, inactiveAt: todayISO() }
      : rest.status !== 'inactive' && prevSt?.status === 'inactive' ? { ...rest, inactiveAt: null } : rest;
    await actions.upsert('students', s);
    // Si cambió el nombre, se actualiza en sus cuotas pendientes.
    const pend = state.payments.filter(p => p.studentId === s.id && p.status !== 'paid' && p.studentName !== s.name);
    if (pend.length) await actions.upsert('payments', pend.map(p => ({ ...p, studentName: s.name })));
  }, 'Alumno actualizado');

  // ---------------------------------------------------------------- Seguimiento
  const handleAddMeasurement = (m) => run(() => actions.upsert('anthropometry', { id: newId('anth'), studentId: activeStudentId, date: todayISO(), ...m }), 'Medidas guardadas');
  const handleAddStrengthLog = (l) => run(() => actions.upsert('strengthProgression', { id: newId('str'), studentId: activeStudentId, ...l }), 'Registro de fuerza guardado');
  const handleAddWeight = (w) => run(() => actions.upsert('weightHistory', { id: newId('wt'), studentId: w.studentId || activeStudentId, ...w }), 'Peso registrado');
  const handleUpdateRecord = (col, rec, msg = 'Cambios guardados') => run(() => actions.upsert(col, rec), msg);
  const handleDeleteRecord = (col, id, msg = 'Registro eliminado') => run(() => actions.remove(col, id), msg);

  const handleAddSubmission = (sub) => run(async () => {
    await actions.upsert('techniqueSubmissions', sub);
    localNotify({ studentId: COACH_INBOX, title: 'Video nuevo para corregir', body: `${state.students.find(x => x.id === sub.studentId)?.name || 'Un alumno'} mandó "${sub.exerciseName || 'un ejercicio'}".`, tab: 'feedback', kind: 'submission', refStudentId: sub.studentId });
  }, 'Video enviado al profe');
  const handleReviewSubmission = (subId, review) => run(async () => {
    const sub = state.techniqueSubmissions.find(s => s.id === subId);
    if (sub) {
      await actions.upsert('techniqueSubmissions', { ...sub, ...review });
      if (sub.status !== 'reviewed' && review.status === 'reviewed') localNotify({ studentId: sub.studentId, title: 'Tu profe corrigió tu video', body: `${sub.exerciseName || 'Ejercicio'}: ${review.rating || 'revisado'}.`, tab: 'feedback', kind: 'review' });
    }
  }, 'Corrección guardada');

  const handleUpdateHabits = (patch) => {
    if (!activeStudentId) return;
    const current = viewState.habitsDoc || emptyHabits(activeStudentId);
    run(() => actions.upsert('habits', { ...current, ...patch, id: activeStudentId, studentId: activeStudentId }));
  };

  const handleSaveWorkoutSession = (session) => run(() => actions.upsert('workoutLogs', { ...session, studentId: activeStudentId }), 'Sesión guardada');

  // ---------------------------------------------------------------- Rutinas y plantillas
  const handleSaveMesocycle = (meso) => run(async () => {
    const isNew = !state.mesocycles.some(m => m.id === meso.id);
    const sid = meso.studentId || activeStudentId;
    await actions.upsert('mesocycles', { ...meso, studentId: sid, createdAt: meso.createdAt || todayISO() });
    if (isNew) localNotify({ studentId: sid, title: 'Tenés una rutina nueva', body: `${meso.name}. Entrá para ver los ejercicios.`, tab: 'routines', kind: 'routine' });
  }, 'Rutina guardada');
  const handleDeleteMesocycle = (id) => run(() => actions.remove('mesocycles', id), 'Mesociclo eliminado');
  const handleSaveTemplate = (tmpl) => run(() => actions.upsert('routineTemplates', tmpl), 'Plantilla guardada');
  const handleDeleteTemplate = (id) => run(() => actions.remove('routineTemplates', id), 'Plantilla eliminada');

  const handleApplyTemplate = ({ templateId, studentId, mesoName }) => {
    const template = state.routineTemplates.find(t => t.id === templateId);
    const student = state.students.find(s => s.id === studentId);
    if (!template) return Promise.resolve(false);
    localNotify({ studentId, title: 'Tenés una rutina nueva', body: `${mesoName}. Entrá para ver los ejercicios.`, tab: 'routines', kind: 'routine' });
    return run(() => actions.upsert('mesocycles', {
      id: newId('meso'),
      name: mesoName,
      focus: `${template.name} — ${template.description}`,
      templateId,
      studentId,
      studentName: student?.name || null,
      createdAt: todayISO(),
      days: cloneDays(template.days)
    }));
  };

  const handleResetData = () => {
    if (window.confirm('¿Restablecer todos los datos de la demo? Se pierden los cambios hechos en este dispositivo.')) {
      actions.reset();
      notify('Datos de la demo restablecidos');
    }
  };

  const handleStartWorkout = (day, mesoName) => {
    setActiveWorkoutDay(day);
    setActiveMesoName(mesoName);
    setCurrentTab('workout');
  };

  // Alumno bloqueado: solo puede usar "Mi cuota" y "Mi perfil".
  const isLockedOut = currentRole === 'student' && viewState.activeAccess.blocked && !TABS_ALLOWED_WHEN_BLOCKED.has(currentTab);

  const openReport = () => setIsReportModalOpen(true);
  const openBadges = () => setIsBadgesModalOpen(true);

  return (
    <BrandContext.Provider value={{ ...(previewBranding || branding), coachName: state.coach?.name || '' }}>
    <div className="min-h-screen bg-slate-950 text-slate-100 flex flex-col font-sans selection:bg-emerald-500 selection:text-night">
      <a href="#contenido" className="sr-only focus:not-sr-only focus:fixed focus:top-2 focus:left-2 focus:z-[100] focus:px-3 focus:py-2 focus:rounded-lg focus:bg-emerald-500 focus:text-night focus:font-bold">
        Saltar al contenido
      </a>
      <AppStatusBar />
      <PWAInstallBanner />

      <Navbar
        currentRole={currentRole}
        setCurrentRole={lockedRole ? null : handleRoleChange}
        appState={viewState}
        onResetData={mode === 'local' ? handleResetData : null}
        onOpenBadges={openBadges}
        activeStudentId={activeStudentId}
        onChangeStudent={lockedRole === 'student' ? null : setActiveStudentId}
        mode={mode}
        user={data.user}
        onSignOut={isCloud ? () => data.auth.signOut() : null}
        onExitDemo={mode === 'local' && data.cloudAvailable ? data.exitDemo : null}
        bell={<NotificationBell items={bellItems} onOpenItem={openNotification} onMarkAllRead={() => markNotifications(bellItems)}
          onEnablePush={handleEnablePush} pushEnabled={pushOn} />}
      />

      {data.storageWarning && (
        <div role="alert" className="bg-rose-950 border-b border-rose-500/40 text-rose-200 text-xs px-4 py-2">
          El navegador no tiene más espacio para guardar datos de la demo. Borrá fotos de comidas o restablecé la demo.
        </div>
      )}

      <div className="flex-1 flex flex-col md:flex-row max-w-7xl w-full mx-auto">
        <div className="hidden md:flex">
          <Sidebar
            currentTab={currentTab}
            setCurrentTab={setCurrentTab}
            currentRole={currentRole}
            appState={viewState}
            onOpenReport={openReport}
            onOpenBadges={openBadges}
          />
        </div>

        <main id="contenido" tabIndex={-1} className="flex-1 min-w-0 p-3.5 sm:p-6 lg:p-8 overflow-y-auto pb-24 md:pb-8 focus:outline-none">
          <ErrorBoundary resetKey={currentTab}>
          {isLockedOut ? (
            <LockScreen access={viewState.activeAccess} coach={viewState.coach} onGoToPayments={() => setCurrentTab('payments')} />
          ) : (<>
          {currentRole === 'coach' && viewState.activeAccess.blocked && !['users', 'settings', 'students', 'templates'].includes(currentTab) && (
            <div role="status" className="mb-4 flex flex-wrap items-center justify-between gap-2 px-4 py-2.5 rounded-2xl bg-rose-500/10 border border-rose-500/30 text-rose-200 text-xs font-semibold">
              <span>{viewState.activeStudent?.name} tiene el acceso bloqueado ({viewState.activeAccess.reason === 'unpaid' ? 'cuota impaga' : 'manual'}): él solo ve "Mi cuota".</span>
              <button onClick={() => setCurrentTab('users')} className="underline">Gestionar acceso</button>
            </div>
          )}
          {currentTab === 'dashboard' && (
            <DashboardView appState={viewState} setCurrentTab={setCurrentTab} setSelectedVideo={setSelectedVideo}
              currentRole={currentRole} onOpenReport={openReport} onOpenBadges={openBadges}
              onDeleteSession={(id) => handleDeleteRecord('workoutLogs', id, 'Sesión eliminada')} />
          )}
          {currentTab === 'workout' && (
            <WorkoutView key={`${activeStudentId}-${activeWorkoutDay?.id || 'auto'}`} appState={viewState}
              setSelectedVideo={setSelectedVideo} activeWorkoutDay={activeWorkoutDay} mesoName={activeMesoName}
              onSaveSession={handleSaveWorkoutSession} onExit={() => setCurrentTab('dashboard')}
              onGoToRoutines={() => setCurrentTab('routines')} />
          )}
          {currentTab === 'routines' && (
            <RoutinesView key={activeStudentId} appState={viewState} currentRole={currentRole}
              setSelectedVideo={setSelectedVideo} onStartWorkout={handleStartWorkout}
              onSaveMesocycle={handleSaveMesocycle} onDeleteMesocycle={handleDeleteMesocycle}
              onSaveTemplate={handleSaveTemplate} onGoToTemplates={() => setCurrentTab('templates')} />
          )}
          {currentTab === 'feedback' && (
            <TechniqueFeedbackView appState={viewState} currentRole={currentRole}
              onAddSubmission={handleAddSubmission} onReviewSubmission={handleReviewSubmission}
              onDeleteSubmission={(sub) => handleDeleteRecord('techniqueSubmissions', sub.id, 'Video eliminado')}
              setSelectedVideo={setSelectedVideo} uploadFile={actions.uploadFile} mode={mode} />
          )}
          {currentTab === 'habits' && (
            <HabitsNutritionView appState={viewState} currentRole={currentRole}
              onUpdateHabits={handleUpdateHabits} uploadFile={actions.uploadFile} notify={notify} />
          )}
          {currentTab === 'templates' && currentRole === 'coach' && (
            <RoutineTemplatesView appState={viewState} onApplyTemplate={handleApplyTemplate}
              onSaveTemplate={handleSaveTemplate} onDeleteTemplate={handleDeleteTemplate} />
          )}
          {currentTab === 'students' && currentRole === 'coach' && (
            <StudentsView appState={viewState} onAddStudent={handleAddStudent} onUpdateStudent={handleUpdateStudent}
              onAddWeight={handleAddWeight} onDeleteRecord={handleDeleteRecord} onUpdateRecord={handleUpdateRecord} activeStudentId={activeStudentId} onSelectStudent={setActiveStudentId}
              createInvite={actions.createInvite} mode={mode} notify={notify} />
          )}
          {currentTab === 'anthropometry' && (
            <AnthropometryView key={activeStudentId} appState={viewState} currentRole={currentRole} onAddMeasurement={handleAddMeasurement}
              onUpdateRecord={handleUpdateRecord} onDeleteRecord={handleDeleteRecord} />
          )}
          {currentTab === 'strength' && (
            <StrengthProgressView key={activeStudentId} appState={viewState} currentRole={currentRole} onAddStrengthLog={handleAddStrengthLog}
              onUpdateRecord={handleUpdateRecord} onDeleteRecord={handleDeleteRecord} />
          )}
          {currentTab === 'videos' && (
            <VideoLibraryView appState={viewState} setSelectedVideo={setSelectedVideo} currentRole={currentRole} mode={mode}
              onSaveVideo={handleSaveVideo} onDeleteVideo={handleDeleteVideo} uploadVideo={actions.uploadLibraryVideo} notify={notify} />
          )}
          {currentTab === 'payments' && !isAssistant && (
            <PaymentsView appState={viewState} onUpdatePayment={handleUpdatePayment} onAddPayment={handleAddPayment}
              onDeletePayment={handleDeletePayment}
              onUpdateCoachInfo={handleUpdateCoachInfo} currentRole={currentRole} mode={mode}
              mercadoPagoLink={actions.mercadoPagoLink} notify={notify} />
          )}
          {currentTab === 'settings' && currentRole === 'coach' && !isAssistant && (
            <SettingsView appState={viewState} mode={mode} onUpdateCoach={handleUpdateCoachInfo}
              onSavePlan={handleSavePlan} onDeletePlan={handleDeletePlan}
              connectMercadoPago={actions.connectMercadoPago} disconnectMercadoPago={() => actions.disconnectMP()}
              uploadPhoto={actions.uploadProfilePhoto} notify={notify} />
          )}
          {currentTab === 'sheets' && (
            <SheetsView key={activeStudentId} appState={viewState} currentRole={currentRole} onSaveSheet={handleSaveSheet}
              onDeleteSheet={handleDeleteSheet} onSaveEntries={handleSaveEntries} importGoogleSheet={actions.importGoogleSheet}
              setSelectedVideo={setSelectedVideo} notify={notify} />
          )}
          {currentTab === 'messages' && (
            <MessagesView appState={viewState} currentRole={currentRole} onSend={handleSendMessage} onMarkRead={handleMarkMessagesRead}
              onSelectStudent={setActiveStudentId} uploadFile={actions.uploadFile} notify={notify}
              authorName={currentRole === 'coach' ? (isAssistant ? (data.user?.email || 'Equipo') : state.coach?.name) : viewState.activeStudent?.name} />
          )}
          {currentTab === 'calendar' && (
            <CalendarView appState={viewState} currentRole={currentRole} setCurrentTab={setCurrentTab} />
          )}
          {currentTab === 'photos' && (
            <ProgressPhotosView key={activeStudentId} appState={viewState} currentRole={currentRole} uploadFile={actions.uploadFile}
              onSave={handleSavePhotoSet} onDelete={handleDeletePhotoSet} deleteFile={actions.deleteFile} notify={notify} />
          )}
          {currentTab === 'classes' && (
            <ClassesView appState={viewState} currentRole={currentRole} mode={mode} onSaveClass={handleSaveClass} onDeleteClass={handleDeleteClass}
              onBook={handleBook} onCancelBooking={handleCancelBooking} />
          )}
          {currentTab === 'business' && currentRole === 'coach' && !isAssistant && (
            <BusinessView appState={viewState} onUpdateCoach={handleUpdateCoachInfo} notify={notify}
              onOpenStudent={(id) => { setActiveStudentId(id); setCurrentTab('payments'); }} />
          )}
          {currentTab === 'exercises' && (
            <ExercisesView appState={viewState} currentRole={currentRole} setSelectedVideo={setSelectedVideo}
              onSaveExercise={handleSaveExercise} onDeleteExercise={handleDeleteExercise} />
          )}
          {currentTab === 'customize' && currentRole === 'coach' && !isAssistant && (
            <CustomizeView appState={viewState} onUpdateCoach={handleUpdateCoachInfo} uploadLogo={actions.uploadLogo}
              onPreviewBranding={setPreviewBranding} onApplyHabitDefaults={handleApplyHabitDefaults} notify={notify} />
          )}
          {currentTab === 'users' && currentRole === 'coach' && !isAssistant && (
            <UsersView appState={viewState} mode={mode} onUpdateStudent={handleUpdateStudent}
              createInvite={actions.createInvite} notify={notify} createStaffInvite={actions.createStaffInvite} onUpdateStaff={handleUpdateStaff}
              onOpenStudent={(id) => { setActiveStudentId(id); setCurrentTab('students'); }} />
          )}
          {currentTab === 'profile' && currentRole === 'student' && (
            <ProfileView appState={viewState} mode={mode} user={data.user} onSaveProfile={handleSaveOwnProfile}
              uploadPhoto={actions.uploadProfilePhoto} onResetPassword={handleResetPassword}
              onSignOut={isCloud ? () => data.auth.signOut() : null} notify={notify} />
          )}
          </>)}
          </ErrorBoundary>
        </main>
      </div>

      <BottomNav currentTab={currentTab} setCurrentTab={setCurrentTab} currentRole={currentRole}
        appState={viewState} onOpenReport={openReport} onOpenBadges={openBadges} />

      <VideoModal video={selectedVideo} onClose={() => setSelectedVideo(null)} />
      <RestTimer active={currentTab === 'workout'} />
      <ReportModal isOpen={isReportModalOpen} onClose={() => setIsReportModalOpen(false)} appState={viewState} />
      <PRBadgesModal isOpen={isBadgesModalOpen} onClose={() => setIsBadgesModalOpen(false)} appState={viewState} />
      <Toast toast={toast} onClose={() => setToast(null)} />
    </div>
    </BrandContext.Provider>
  );
}
