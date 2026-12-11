// Exporta los datos del profe a un Excel (.xlsx) con una hoja por tema.
import { getMeasureFields, getLifts, getStudentFields, strengthTotal } from '../domain/custom';
import { isNative } from '../platform/native';

const STATUS = { paid: 'Pagada', pending: 'Pendiente', overdue: 'Vencida', waived: 'Bonificada' };
const head = (labels) => labels.map(l => ({ value: l, fontWeight: 'bold', backgroundColor: '#E2E8F0' }));
const num = (v) => (v === '' || v === null || v === undefined || !Number.isFinite(Number(v)) ? null : Number(v));
const dt = (v) => (v ? String(v).slice(0, 10) : null);

export function buildSheets(state) {
  const coach = state.coach || {};
  const students = state.students || [];
  const nameOf = (id) => students.find(s => s.id === id)?.name || '';
  const planOf = (id) => (state.plans || []).find(p => p.id === id)?.name || '';
  const extra = getStudentFields(coach);
  const fields = getMeasureFields(coach);
  const lifts = getLifts(coach);

  const alumnos = [
    head(['Nombre', 'Email', 'WhatsApp', 'Edad', 'Altura (cm)', 'Peso (kg)', 'Peso meta (kg)', 'Plan', 'Estado', 'Alta', 'Contacto de emergencia', 'Notas del profe', ...extra.map(f => f.label)]),
    ...students.map(s => [s.name, s.email || s.accountEmail || '', s.phone || '', num(s.age), num(s.height), num(s.currentWeight), num(s.targetWeight),
      planOf(s.planId), s.status === 'inactive' ? 'Inactivo' : 'Activo', dt(s.startDate), s.emergencyContact || '', s.notes || '',
      ...extra.map(f => { const v = s.custom?.[f.key]; return f.type === 'checkbox' ? (v ? 'Sí' : 'No') : (v ?? ''); })])
  ];
  const cuotas = [
    head(['Alumno', 'Período', 'Monto', 'Vencimiento', 'Estado', 'Fecha de pago', 'Medio', 'Notas']),
    ...[...(state.payments || [])].sort((a, b) => (b.dueDate || '').localeCompare(a.dueDate || ''))
      .map(p => [p.studentName || nameOf(p.studentId), p.monthPeriod || '', num(p.amount), dt(p.dueDate), STATUS[p.status] || p.status || '', dt(p.paidDate), p.method || '', p.notes || ''])
  ];
  const medidas = [
    head(['Alumno', 'Control', 'Fecha', ...fields.map(f => `${f.label}${f.unit ? ` (${f.unit})` : ''}`)]),
    ...(state.anthropometry || []).map(a => [nameOf(a.studentId), a.mesociclo || '', dt(a.date), ...fields.map(f => num(a[f.key]))])
  ];
  const fuerza = [
    head(['Alumno', 'Registro', ...lifts.map(l => `${l.label} (${l.unit || 'kg'})`), 'Total']),
    ...(state.strengthProgression || []).map(l => [nameOf(l.studentId), l.mes || '', ...lifts.map(x => num(l[x.key])), strengthTotal(l, lifts)])
  ];
  const sesiones = [
    head(['Alumno', 'Fecha', 'Rutina', 'Día', 'Duración (min)', 'Series hechas', 'Series totales', 'Esfuerzo (RPE)']),
    ...[...(state.workoutLogs || [])].sort((a, b) => (b.date || '').localeCompare(a.date || ''))
      .map(l => [nameOf(l.studentId), dt(l.date), l.mesoName || '', l.dayName || '', Math.round((l.durationSeconds || 0) / 60), num(l.completedSets), num(l.totalSets), num(l.rpe)])
  ];
  const width = (rows) => rows[0].map((_, i) => ({ width: Math.min(40, Math.max(10, ...rows.map(r => String((r[i] && r[i].value) ?? r[i] ?? '').length + 2))) }));
  return [
    { sheet: 'Alumnos', data: alumnos },
    { sheet: 'Cuotas', data: cuotas },
    { sheet: 'Medidas', data: medidas },
    { sheet: 'Fuerza', data: fuerza },
    { sheet: 'Sesiones', data: sesiones }
  ].map(s => ({ ...s, columns: width(s.data), stickyRowsCount: 1 }));
}

export async function exportToExcel(state, fileName = 'NexCoach.xlsx') {
  const { default: writeExcelFile } = await import('write-excel-file/browser');
  const blob = await writeExcelFile(buildSheets(state), { worker: false }).toBlob();
  await saveBlob(blob, fileName);
  return blob;
}

// Descarga en la compu; en el APK lo guarda y abre el menú "Compartir" (Drive, WhatsApp, mail…).
export async function saveBlob(blob, fileName) {
  if (isNative()) {
    const [{ Filesystem, Directory }, { Share }] = await Promise.all([import('@capacitor/filesystem'), import('@capacitor/share')]);
    const base64 = await new Promise((resolve, reject) => {
      const r = new FileReader();
      r.onload = () => resolve(String(r.result).split(',')[1]);
      r.onerror = () => reject(new Error('No se pudo preparar el archivo.'));
      r.readAsDataURL(blob);
    });
    const { uri } = await Filesystem.writeFile({ path: fileName, data: base64, directory: Directory.Cache });
    await Share.share({ title: fileName, url: uri });
    return;
  }
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = fileName;
  a.dataset.internal = '1';
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 4000);
}
