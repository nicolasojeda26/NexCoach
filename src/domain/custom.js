// Todo lo que el profe (y el alumno) pueden personalizar, con sus valores por defecto.
// Si el profe nunca tocó algo, la app se ve y funciona exactamente como antes.

// ---------- Marca y apariencia ----------
export const COLOR_PRESETS = [
  { id: 'volt', name: 'Verde neón', primary: '#10f59b', accent: '#00e5ff' },
  { id: 'ocean', name: 'Océano', primary: '#38bdf8', accent: '#818cf8' },
  { id: 'fire', name: 'Fuego', primary: '#fb923c', accent: '#f43f5e' },
  { id: 'violet', name: 'Violeta', primary: '#a78bfa', accent: '#f472b6' },
  { id: 'gold', name: 'Dorado', primary: '#facc15', accent: '#fb923c' },
  { id: 'rose', name: 'Rosa', primary: '#f472b6', accent: '#c084fc' },
  { id: 'lime', name: 'Lima', primary: '#a3e635', accent: '#22d3ee' },
  { id: 'red', name: 'Rojo', primary: '#f87171', accent: '#fbbf24' }
];

export const DEFAULT_BRANDING = {
  appName: 'NexCoach',
  tagline: 'Entrenamiento personalizado',
  logoUrl: null,
  primary: '#10f59b',
  accent: '#00e5ff',
  theme: 'dark', // 'dark' | 'light' — por defecto para los alumnos
  radius: 'rounded', // 'rounded' | 'soft' | 'square'
  welcome: '' // mensaje de bienvenida en el inicio del alumno
};

export const FONT_SCALES = [
  { id: 'sm', label: 'Chica', scale: 0.9 },
  { id: 'md', label: 'Normal', scale: 1 },
  { id: 'lg', label: 'Grande', scale: 1.1 },
  { id: 'xl', label: 'Muy grande', scale: 1.22 }
];

export const DEFAULT_STUDENT_PREFS = {
  theme: 'coach', // 'coach' (lo que eligió el profe) | 'dark' | 'light'
  fontSize: 'md',
  units: 'kg', // 'kg' | 'lb'
  homeCards: null // null = las que definió el profe
};

export function getBranding(coach) {
  const b = { ...DEFAULT_BRANDING, ...(coach?.branding || {}) };
  if (!b.appName?.trim()) b.appName = DEFAULT_BRANDING.appName;
  return b;
}

export function getStudentPrefs(student) {
  return { ...DEFAULT_STUDENT_PREFS, ...(student?.prefs || {}) };
}

// ---------- Secciones (módulos) ----------
// roles: quién puede verla. locked: no se puede apagar. coachOnly: solo aparece en el menú del profe.
export const MODULES = [
  { id: 'dashboard', label: 'Dashboard', studentLabel: 'Inicio', short: 'Inicio', icon: 'LayoutDashboard', roles: ['coach', 'student'], locked: true },
  { id: 'workout', label: 'Entrenar Hoy', short: 'Entrenar', icon: 'Dumbbell', roles: ['coach', 'student'], highlight: true },
  { id: 'routines', label: 'Rutinas & Mesociclos', studentLabel: 'Mi Rutina', short: 'Rutina', icon: 'CalendarDays', roles: ['coach', 'student'] },
  { id: 'sheets', label: 'Planillas', studentLabel: 'Mi Planilla', short: 'Planilla', icon: 'Table', roles: ['coach', 'student'] },
  { id: 'feedback', label: 'Corrección de Video', short: 'Técnica', icon: 'MessageSquare', roles: ['coach', 'student'] },
  { id: 'messages', label: 'Mensajes', short: 'Mensajes', icon: 'MessageCircle', roles: ['coach', 'student'] },
  { id: 'calendar', label: 'Calendario', short: 'Agenda', icon: 'CalendarCheck', roles: ['coach', 'student'] },
  { id: 'classes', label: 'Clases Grupales', short: 'Clases', icon: 'CalendarClock', roles: ['coach', 'student'] },
  { id: 'habits', label: 'Hábitos & Nutrición', short: 'Hábitos', icon: 'Droplets', roles: ['coach', 'student'] },
  { id: 'anthropometry', label: 'Medidas Corporales', studentLabel: 'Mis Medidas', short: 'Medidas', icon: 'Ruler', roles: ['coach', 'student'] },
  { id: 'strength', label: 'Fuerza & Kilos Movidos', studentLabel: 'Fuerza & RMs', short: 'Fuerza', icon: 'TrendingUp', roles: ['coach', 'student'] },
  { id: 'photos', label: 'Fotos de Progreso', studentLabel: 'Mis Fotos', short: 'Fotos', icon: 'Camera', roles: ['coach', 'student'] },
  { id: 'videos', label: 'Videoteca de Técnica', short: 'Videos', icon: 'Video', roles: ['coach', 'student'] },
  { id: 'exercises', label: 'Biblioteca de Ejercicios', short: 'Ejercicios', icon: 'BookOpen', roles: ['coach', 'student'] },
  { id: 'payments', label: 'Control de Pagos', studentLabel: 'Mi Cuota', short: 'Pagos', studentShort: 'Mi Cuota', icon: 'CreditCard', roles: ['coach', 'student'], locked: true, ownerOnly: true },
  { id: 'business', label: 'Panel de Caja', short: 'Caja', icon: 'BarChart3', roles: ['coach'], coachOnly: true, ownerOnly: true },
  { id: 'templates', label: 'Plantillas de Rutina', short: 'Plantillas', icon: 'Layers', roles: ['coach'], coachOnly: true },
  { id: 'students', label: 'Fichas de Alumnos', short: 'Alumnos', icon: 'Users', roles: ['coach'], coachOnly: true, locked: true },
  { id: 'users', label: 'Usuarios y Accesos', short: 'Usuarios', icon: 'ShieldCheck', roles: ['coach'], coachOnly: true, locked: true, ownerOnly: true },
  { id: 'settings', label: 'Configuración', short: 'Ajustes', icon: 'Settings', roles: ['coach'], coachOnly: true, locked: true, ownerOnly: true },
  { id: 'customize', label: 'Personalizar App', short: 'Personalizar', icon: 'Palette', roles: ['coach'], coachOnly: true, locked: true, ownerOnly: true },
  { id: 'profile', label: 'Mi Perfil', short: 'Perfil', icon: 'UserCircle2', roles: ['student'], locked: true }
];

// Extras (no son pantallas, son botones especiales del menú).
export const EXTRA_FEATURES = [
  { id: 'report', label: 'Informe PDF mensual' },
  { id: 'badges', label: 'Récords y medallas' }
];

// Atajos de la barra inferior del celular por defecto (el resto va a "Más").
const DEFAULT_PINNED = {
  coach: ['dashboard', 'feedback', 'routines', 'payments'],
  student: ['workout', 'sheets', 'routines', 'payments']
};

// Configuración de módulos del profe: { [id]: { enabled, label, order, pinned } }.
// Devuelve la lista final para un rol, ya ordenada y con nombres.
// Secciones que un ayudante del profe no puede ver (plata, cuentas y configuración).
export const OWNER_ONLY_TABS = new Set(['payments', 'business', 'users', 'settings', 'customize']);

export function getNavModules(coach, role, { assistant = false } = {}) {
  const conf = coach?.modules || {};
  const pinnedDefault = DEFAULT_PINNED[role] || [];
  return MODULES
    .map((m, i) => {
      const c = conf[m.id] || {};
      const baseLabel = role === 'student' ? (m.studentLabel || m.label) : m.label;
      const custom = (c.label || '').trim();
      return {
        ...m,
        order: Number.isFinite(c.order) ? c.order : i,
        enabled: m.locked ? true : c.enabled !== false,
        // El nombre personalizado aplica a lo que ve el alumno; el profe lo ve también.
        label: custom || baseLabel,
        short: custom || (role === 'student' ? (m.studentShort || m.short) : m.short),
        pinned: Array.isArray(coach?.pinned?.[role]) ? coach.pinned[role].includes(m.id) : pinnedDefault.includes(m.id)
      };
    })
    .filter(m => m.roles.includes(role))
    .filter(m => !(assistant && OWNER_ONLY_TABS.has(m.id)))
    .filter(m => m.enabled)
    .sort((a, b) => a.order - b.order);
}

export function isModuleEnabled(coach, id) {
  const m = MODULES.find(x => x.id === id);
  if (!m) return true;
  if (m.locked) return true;
  return coach?.modules?.[id]?.enabled !== false;
}

export function isExtraEnabled(coach, id) {
  return coach?.extras?.[id] !== false;
}

// ---------- Campos: medidas corporales ----------
export const FIELD_COLORS = ['#10f59b', '#00e5ff', '#f59e0b', '#a855f7', '#f43f5e', '#6366f1', '#14b8a6', '#38bdf8', '#fb923c', '#84cc16'];

export const DEFAULT_MEASURE_FIELDS = [
  { key: 'gluteos', label: 'Glúteos', unit: 'cm', goal: 'up', kpi: true },
  { key: 'muslos', label: 'Muslos', unit: 'cm', goal: 'up', kpi: true },
  { key: 'abdomen', label: 'Abdomen Bajo', unit: 'cm', goal: 'down', kpi: true },
  { key: 'hombros', label: 'Hombros', unit: 'cm', goal: 'up', kpi: true },
  { key: 'pecho', label: 'Pecho', unit: 'cm', goal: 'up' },
  { key: 'gemelos', label: 'Gemelos', unit: 'cm', goal: 'up' },
  { key: 'biceps', label: 'Bíceps', unit: 'cm', goal: 'up' }
];

export const GOAL_LABELS = { up: 'Aumento', down: 'Reducción', none: 'Mantener' };

// ---------- Campos: fuerza ----------
export const DEFAULT_LIFTS = [
  { key: 'sentadillaProfunda', label: 'Sentadilla Profunda', unit: 'kg', inTotal: true },
  { key: 'sentadillaMedia', label: 'Sentadilla Media', unit: 'kg', inTotal: true },
  { key: 'pesoMuerto', label: 'Peso Muerto', unit: 'kg', inTotal: true },
  { key: 'pressPlano', label: 'Press Banco Plano', unit: 'kg', inTotal: true },
  { key: 'remoBarra', label: 'Remo con Barra', unit: 'kg', inTotal: true },
  { key: 'despegueHex', label: 'Despegue Hexagonal', unit: 'kg', inTotal: true }
];

// ---------- Campos extra de la ficha del alumno ----------
export const STUDENT_FIELD_TYPES = [
  { id: 'text', label: 'Texto' },
  { id: 'number', label: 'Número' },
  { id: 'date', label: 'Fecha' },
  { id: 'select', label: 'Lista de opciones' },
  { id: 'checkbox', label: 'Sí / No' }
];

// ---------- Inicio del alumno ----------
export const HOME_CARDS = [
  { id: 'today', label: 'Entrenamiento de hoy' },
  { id: 'stats', label: 'Racha, asistencia y nivel' },
  { id: 'weight', label: 'Peso corporal' },
  { id: 'strength', label: 'Progreso de fuerza' },
  { id: 'payment', label: 'Estado de la cuota' },
  { id: 'sessions', label: 'Últimas sesiones' }
];

const withColors = (list) => list.map((f, i) => ({ color: FIELD_COLORS[i % FIELD_COLORS.length], ...f }));

function resolveFields(custom, defaults) {
  const list = Array.isArray(custom) && custom.length ? custom : defaults;
  return withColors(list).filter(f => f.enabled !== false);
}

export const getMeasureFields = (coach) => resolveFields(coach?.measureFields, DEFAULT_MEASURE_FIELDS);
export const getLifts = (coach) => resolveFields(coach?.strengthLifts, DEFAULT_LIFTS);
export const getStudentFields = (coach) => (Array.isArray(coach?.studentFields) ? coach.studentFields : []).filter(f => f.enabled !== false);
export const getHomeCards = (coach, student) => {
  const fromStudent = getStudentPrefs(student).homeCards;
  const fromCoach = coach?.homeCards;
  const ids = Array.isArray(fromStudent) ? fromStudent : Array.isArray(fromCoach) ? fromCoach : HOME_CARDS.map(c => c.id);
  return new Set(ids);
};

// Total de kilos de un registro de fuerza según los levantamientos que suman al total.
export function strengthTotal(log, lifts) {
  const t = lifts.filter(l => l.inTotal !== false).reduce((acc, l) => acc + (Number(log?.[l.key]) || 0), 0);
  return Math.round(t * 10) / 10;
}

// Clave estable para un campo nuevo a partir de su nombre.
export function fieldKey(label, existing = []) {
  const base = 'c_' + (label || 'campo').toLowerCase()
    .normalize('NFD').replace(/[̀-ͯ]/g, '')
    .replace(/[^a-z0-9]+/g, '_').replace(/^_|_$/g, '').slice(0, 24) || 'c_campo';
  let key = base; let n = 2;
  const taken = new Set(existing.map(f => f.key));
  while (taken.has(key)) key = `${base}_${n++}`;
  return key;
}

// ---------- Unidades ----------
const LB = 2.20462;
export function toUnit(kg, units) {
  const v = Number(kg);
  if (!Number.isFinite(v)) return v;
  return units === 'lb' ? Math.round(v * LB * 10) / 10 : v;
}
export function fromUnit(value, units) {
  const v = Number(value);
  if (!Number.isFinite(v)) return v;
  return units === 'lb' ? Math.round((v / LB) * 100) / 100 : v;
}
export const unitLabel = (units) => (units === 'lb' ? 'lb' : 'kg');

// ---------- Biblioteca de ejercicios ----------
export const MUSCLE_GROUPS = ['Piernas', 'Glúteos', 'Pecho', 'Espalda', 'Hombros', 'Brazos', 'Core', 'Full body', 'Cardio', 'Movilidad'];
export const EQUIPMENT = ['Barra', 'Mancuernas', 'Máquina', 'Polea', 'Peso corporal', 'Kettlebell', 'Banda', 'Otro'];
