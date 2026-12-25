import type {
  ClinicDate,
  EvaluatedVaccine,
  HosxpVaccineRecord,
  VaccineSchedule,
} from '../vaccineTypes';

/** แปลง Date เป็น YYYY-MM-DD */
export function toISODate(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

/** บวกเดือนให้กับวันที่ YYYY-MM-DD */
export function addMonths(isoDate: string, months: number): string {
  const d = new Date(`${isoDate}T00:00:00`);
  d.setMonth(d.getMonth() + Math.round(months));
  return toISODate(d);
}

/** บวกวันให้กับวันที่ YYYY-MM-DD */
export function addDays(isoDate: string, days: number): string {
  const d = new Date(`${isoDate}T00:00:00`);
  d.setDate(d.getDate() + days);
  return toISODate(d);
}

/** คำนวณอายุเป็นข้อความ "X ปี Y เดือน Z วัน" */
export function formatAgeThai(birthDate: string, refDate = toISODate(new Date())): string {
  const b = new Date(`${birthDate}T00:00:00`);
  const r = new Date(`${refDate}T00:00:00`);

  let years = r.getFullYear() - b.getFullYear();
  let months = r.getMonth() - b.getMonth();
  let days = r.getDate() - b.getDate();

  if (days < 0) {
    months -= 1;
    const prevMonth = new Date(r.getFullYear(), r.getMonth(), 0);
    days += prevMonth.getDate();
  }
  if (months < 0) {
    years -= 1;
    months += 12;
  }

  return `${Math.max(0, years)} ปี ${Math.max(0, months)} เดือน ${Math.max(0, days)} วัน`;
}

/** แปลง YYYY-MM-DD เป็นวันที่ไทยอ่านง่าย เช่น "พ. 13 ม.ค. 2570" */
export function formatThaiDate(isoDate: string): string {
  const d = new Date(`${isoDate}T00:00:00`);
  return d.toLocaleDateString('th-TH', {
    weekday: 'short',
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  });
}

/** ประเมินสถานะวัคซีนแต่ละเข็ม + คำนวณวันครบกำหนดทั้งแผนปกติและแผนล่าช้า */
export function evaluateVaccines(
  birthDate: string,
  schedules: VaccineSchedule[],
  history: HosxpVaccineRecord[],
  today = toISODate(new Date())
): EvaluatedVaccine[] {
  const active = [...schedules]
    .filter((s) => s.is_active)
    .sort((a, b) => a.sort_order - b.sort_order);

  // เก็บวันที่ฉีดจริงของแต่ละรหัสวัคซีน (code -> service_date)
  const doneMap = new Map<string, string>();

  for (const s of active) {
    const matchCodes = new Set([
      s.code,
      ...(s.hosxp_epi_codes || []),
      ...(s.hosxp_wbc_codes || []),
    ]);
    const matched = history.find((h) => matchCodes.has(h.vaccine_code));
    if (matched) {
      doneMap.set(s.code, matched.service_date);
    }
  }

  return active.map((s) => {
    const administeredDate = doneMap.get(s.code);
    const normalDueDate = addMonths(birthDate, s.target_age_months);

    // แผนล่าช้า (Catch-up): ถ้ามีเข็มก่อนหน้าที่ฉีดไปแล้ว ให้นับจากวันที่ฉีดจริง + ระยะห่างขั้นต่ำ
    let catchupDueDate = normalDueDate;
    if (s.previous_vaccine_code && doneMap.has(s.previous_vaccine_code)) {
      const prevDate = doneMap.get(s.previous_vaccine_code)!;
      const byInterval = addDays(prevDate, s.min_interval_days || 0);
      const byMinAge = addMonths(birthDate, s.min_age_months || 0);
      const candidate = byInterval > byMinAge ? byInterval : byMinAge;
      catchupDueDate = candidate < today ? today : candidate;
    } else if (normalDueDate < today) {
      catchupDueDate = today;
    }

    let status: EvaluatedVaccine['status'] = 'upcoming';
    if (administeredDate) {
      status = 'completed';
    } else if (normalDueDate < today) {
      status = 'overdue';
    } else if (normalDueDate === today) {
      status = 'due_today';
    }

    return {
      schedule: s,
      status,
      administeredDate,
      normalDueDate,
      catchupDueDate,
    };
  });
}

/** หาวันคลินิกที่แนะนำ (ใกล้เคียงวันครบกำหนดจริงที่สุด และต้อง >= วันนี้ และ >= วันครบกำหนด) */
export function findRecommendedClinicDate(
  clinicDates: ClinicDate[],
  dueDate: string,
  today = toISODate(new Date())
): string | null {
  const valid = clinicDates
    .filter((c) => c.status === 'open' && c.clinic_date >= today && c.clinic_date >= dueDate)
    .sort((a, b) => a.clinic_date.localeCompare(b.clinic_date));

  return valid.length > 0 ? valid[0].clinic_date : null;
}

/** ซ่อนบางหลักของเลข 13 หลักสำหรับใบนัด (PDPA) */
export function maskCid(cid: string): string {
  const clean = cid.replace(/\D/g, '');
  if (clean.length !== 13) return cid;
  return `${clean[0]}-${clean.slice(1, 5)}-xxxxx-${clean.slice(10, 12)}-${clean[12]}`;
}