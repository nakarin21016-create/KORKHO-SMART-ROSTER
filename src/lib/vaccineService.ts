import { supabase } from './supabase';
import { getHosxpApiUrl } from '../utils/hosxpConfig';
import type {
  CampaignVaccine,
  ClinicDate,
  HosxpChildProfile,
  HosxpVaccineRecord,
  VaccineAppointment,
  VaccineSchedule,
} from '../vaccineTypes';

// ฟังก์ชันช่วยเช็กให้มั่นใจว่า supabase ไม่เป็น null
function requireSupabase() {
  if (!supabase) {
    throw new Error('ยังไม่ได้ตั้งค่าการเชื่อมต่อ Supabase (.env)');
  }
  return supabase;
}

// 1. ดึงข้อมูลเด็กและประวัติวัคซีนจาก hosxp-bridge
export async function fetchChildVaccineFromHosxp(cid: string): Promise<{
  child: HosxpChildProfile;
  history: HosxpVaccineRecord[];
}> {
  const baseUrl = await getHosxpApiUrl();
  const cleanUrl = baseUrl.replace(/\/+$/, '');
  const res = await fetch(`${cleanUrl}/api/vaccine-history/${cid}`);
  const data = await res.json();
  if (!res.ok) {
    throw new Error(data?.error || 'ไม่สามารถดึงข้อมูลจาก HOSxP ได้');
  }
  return data;
}

// 1.1 ดึงข้อมูลเด็กทั้งหมดตามช่วงอายุพร้อมประวัติวัคซีน สำหรับสรุปความครอบคลุม (Excel)
export async function fetchVaccineCoverageFromHosxp(
  minMonths: number,
  maxMonths: number
): Promise<
  Array<{
    child: HosxpChildProfile;
    history: HosxpVaccineRecord[];
  }>
> {
  const baseUrl = await getHosxpApiUrl();
  const cleanUrl = baseUrl.replace(/\/+$/, '');
  const params = new URLSearchParams({
    minMonths: String(minMonths),
    maxMonths: String(maxMonths),
  });
  const res = await fetch(`${cleanUrl}/api/vaccine-coverage?${params.toString()}`);
  const data = await res.json();
  if (!res.ok) {
    throw new Error(data?.error || 'ไม่สามารถดึงข้อมูลความครอบคลุมจาก HOSxP ได้');
  }
  return data?.items || data || [];
}

// 2. จัดการเกณฑ์วัคซีนพื้นฐาน (vaccines_schedule)
export async function fetchSchedules(): Promise<VaccineSchedule[]> {
  const { data, error } = await requireSupabase()
    .from('vaccines_schedule')
    .select('*')
    .order('sort_order', { ascending: true });
  if (error) throw error;
  return data || [];
}

export async function updateSchedule(schedule: VaccineSchedule): Promise<void> {
  const { error } = await requireSupabase()
    .from('vaccines_schedule')
    .update({
      name: schedule.name,
      target_age_months: schedule.target_age_months,
      min_age_months: schedule.min_age_months,
      min_interval_days: schedule.min_interval_days,
      is_active: schedule.is_active,
    })
    .eq('id', schedule.id);
  if (error) throw error;
}

// 3. จัดการวัคซีนรณรงค์ (campaign_vaccines)
export async function fetchCampaigns(): Promise<CampaignVaccine[]> {
  const { data, error } = await requireSupabase()
    .from('campaign_vaccines')
    .select('*')
    .order('start_date', { ascending: false });
  if (error) throw error;
  return data || [];
}

export async function createCampaign(
  camp: Omit<CampaignVaccine, 'id'>
): Promise<CampaignVaccine> {
  const { data, error } = await requireSupabase()
    .from('campaign_vaccines')
    .insert(camp)
    .select()
    .single();
  if (error) throw error;
  return data;
}

// 4. จัดการวันเปิดคลินิก (clinic_dates)
export async function fetchClinicDates(): Promise<ClinicDate[]> {
  const { data, error } = await requireSupabase()
    .from('clinic_dates')
    .select('*')
    .order('clinic_date', { ascending: true });
  if (error) throw error;
  return data || [];
}

export async function createClinicDate(
  clinic_date: string,
  session_label: string
): Promise<ClinicDate> {
  const { data, error } = await requireSupabase()
    .from('clinic_dates')
    .insert({ clinic_date, session_label, max_slots: 40, status: 'open' })
    .select()
    .single();
  if (error) throw error;
  return data;
}

export async function rescheduleClinicDate(
  clinicId: string,
  oldDate: string,
  newDate: string
): Promise<void> {
  const db = requireSupabase();

  const { error: e1 } = await db
    .from('clinic_dates')
    .update({ clinic_date: newDate, note: `เลื่อนจาก ${oldDate}` })
    .eq('id', clinicId);
  if (e1) throw e1;

  const { error: e2 } = await db
    .from('vaccine_appointments')
    .update({ original_appointment_date: oldDate, appointment_date: newDate })
    .eq('appointment_date', oldDate)
    .eq('status', 'scheduled');
  if (e2) throw e2;
}

// 5. จัดการการนัดหมาย (vaccine_appointments)
export async function fetchAppointments(): Promise<VaccineAppointment[]> {
  const { data, error } = await requireSupabase()
    .from('vaccine_appointments')
    .select('*')
    .order('appointment_date', { ascending: true });
  if (error) throw error;
  return data || [];
}

export async function createAppointment(
  appt: Omit<VaccineAppointment, 'id'>
): Promise<VaccineAppointment> {
  const { data, error } = await requireSupabase()
    .from('vaccine_appointments')
    .insert(appt)
    .select()
    .single();
  if (error) throw error;
  return data;
}