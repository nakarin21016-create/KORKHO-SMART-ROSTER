export interface VaccineSchedule {
  id: string;
  code: string;
  name: string;
  short_name?: string | null;
  target_age_months: number;
  min_age_months: number;
  min_interval_days: number;
  previous_vaccine_code?: string | null;
  hosxp_wbc_codes?: string[];
  hosxp_epi_codes?: string[];
  sort_order: number;
  is_active: boolean;
}

export interface CampaignVaccine {
  id: string;
  name: string;
  vaccine_code?: string | null;
  min_age_months: number;
  max_age_months: number;
  start_date: string; // YYYY-MM-DD
  end_date: string;   // YYYY-MM-DD
  description?: string | null;
  is_active: boolean;
}

export interface ClinicDate {
  id: string;
  clinic_date: string; // YYYY-MM-DD
  session_label: string;
  max_slots?: number | null;
  status: 'open' | 'cancelled' | 'rescheduled';
  rescheduled_to_date?: string | null;
  note?: string | null;
}

export interface VaccineAppointment {
  id: string;
  cid: string;
  child_name: string;
  birth_date: string;
  phone?: string | null;
  moo?: string | null;
  vaccine_type: 'routine' | 'campaign';
  vaccine_code: string;
  vaccine_name: string;
  campaign_id?: string | null;
  plan_type: 'normal' | 'catchup';
  due_date: string;
  clinic_date_id?: string | null;
  appointment_date: string;
  original_appointment_date?: string | null;
  administered_date?: string | null;
  status: 'scheduled' | 'administered' | 'postponed' | 'cancelled';
  note?: string | null;
}

export interface HosxpChildProfile {
  cid: string;
  pname: string;
  fname: string;
  lname: string;
  birthdate: string; // YYYY-MM-DD
  hometel?: string | null;
  moo?: string | null;
  address?: string | null; // สำหรับแสดงที่อยู่เต็มในรายงานสรุปความครอบคลุม
}

export interface HosxpVaccineRecord {
  source_table: 'WBC' | 'EPI';
  service_date: string; // YYYY-MM-DD
  vaccine_code: string;
  vaccine_name: string;
}

export type VaccineStatus = 'completed' | 'overdue' | 'due_today' | 'upcoming';

export interface EvaluatedVaccine {
  schedule: VaccineSchedule;
  status: VaccineStatus;
  administeredDate?: string;
  normalDueDate: string;
  catchupDueDate: string;
}

export interface CoverageChildRow {
  child: HosxpChildProfile;
  history: HosxpVaccineRecord[];
  ageMonths: number;
  ageText: string;
  vaccines: Record<string, string>; // key = schedule.code, value = YYYY-MM-DD (ว่างถ้ายังไม่ฉีด)
  completedCount: number;
  requiredCount: number;
  coveragePercent: number;
}