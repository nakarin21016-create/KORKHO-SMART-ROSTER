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

/** ปรับรูปแบบรหัสวัคซีนให้เปรียบเทียบได้แม่นยำ (ตัดช่องว่างทั้งหมด + ตัวพิมพ์ใหญ่) */
function cleanCode(code?: string | null): string {
  return (code || '').trim().replace(/\s+/g, '').toUpperCase();
}

/** แปลงรหัส HOSxP / 43 แฟ้ม ให้ได้ชุดคีย์ที่เป็นไปได้ทั้งหมด */
function getHistoryKeys(h: any): string[] {
  const keys = new Set<string>();
  const rawCode = cleanCode(h.vaccine_code);
  const expCode = cleanCode(h.export_vaccine_code);

  if (rawCode) keys.add(rawCode);
  if (expCode) keys.add(expCode);

  // แมปรหัส 43 แฟ้ม / HOSxP ที่พบบ่อย
  const aliasMap: Record<string, string[]> = {
    '010': ['BCG'],
    '041': ['HB1', 'HBV1'],
    'D21': ['DTP-HB-HIB1', 'DTP-HB+HIB1', 'DTPHBHIB1', 'DTPHB1'],
    'D22': ['DTP-HB-HIB2', 'DTP-HB+HIB2', 'DTPHBHIB2', 'DTPHB2'],
    'D23': ['DTP-HB-HIB3', 'DTP-HB+HIB3', 'DTPHBHIB3', 'DTPHB3'],
    '081': ['OPV1'],
    '082': ['OPV2'],
    '083': ['OPV3'],
    'I11': ['IPV', 'IPV1'],
    '401': ['IPV', 'IPV1'],
    'I12': ['IPV2'],
    'R11': ['ROTA1', 'RV2-1'],
    'R21': ['ROTA1', 'RV3-1'],
    'R12': ['ROTA2', 'RV2-2'],
    'R22': ['ROTA2', 'RV3-2'],
    'R23': ['ROTA3', 'RV3-3'],
    '061': ['MMR1', 'MEAS'],
    'J11': ['LAJE1', 'JE1'],
    'J12': ['LAJE2', 'JE2'],
    'P21': ['PCV1'],
  };

  if (expCode && aliasMap[expCode]) {
    aliasMap[expCode].forEach((k) => keys.add(cleanCode(k)));
  }

  return Array.from(keys);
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

  // เก็บวันที่ฉีดจริงของแต่ละรหัสวัคซีน (code -> vaccine_date หรือ service_date)
  const doneMap = new Map<string, string>();

  for (const s of active) {
    const matchCodes = new Set(
      [
        s.code,
        ...(s.hosxp_epi_codes || []),
        ...(s.hosxp_wbc_codes || []),
      ]
        .map(cleanCode)
        .filter(Boolean)
    );

    const matched = history.find((h) => {
      const hKeys = getHistoryKeys(h);
      if (hKeys.some((k) => matchCodes.has(k))) return true;

      const exp = cleanCode((h as any).export_vaccine_code);
      const sCodeClean = cleanCode(s.code);
      const sNameClean = cleanCode((s as any).name || (s as any).vaccine_name);

      // เช็กจากทั้ง code และ name ในตารางเกณฑ์วัคซีน
      if (exp === 'D21' && ((sCodeClean.includes('DTP') && sCodeClean.includes('1')) || (sNameClean.includes('DTP') && sNameClean.includes('1')))) return true;
      if (exp === 'D22' && ((sCodeClean.includes('DTP') && sCodeClean.includes('2')) || (sNameClean.includes('DTP') && sNameClean.includes('2')))) return true;
      if (exp === 'D23' && ((sCodeClean.includes('DTP') && sCodeClean.includes('3')) || (sNameClean.includes('DTP') && sNameClean.includes('3')))) return true;
      if ((exp === 'I11' || exp === '401') && (sCodeClean.includes('IPV') || sNameClean.includes('IPV'))) return true;

      return false;
    });

    if (matched) {
      const adminDate = (matched as any).vaccine_date || matched.service_date;
      if (adminDate) {
        doneMap.set(s.code, adminDate);
      }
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