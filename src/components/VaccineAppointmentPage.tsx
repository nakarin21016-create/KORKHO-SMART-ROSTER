import React, { useEffect, useMemo, useState } from 'react';
import type {
  CampaignVaccine,
  ClinicDate,
  CoverageChildRow,
  EvaluatedVaccine,
  HosxpChildProfile,
  HosxpVaccineRecord,
  VaccineAppointment,
  VaccineSchedule,
} from '../vaccineTypes';
import {
  evaluateVaccines,
  findRecommendedClinicDate,
  formatAgeThai,
  formatThaiDate,
  maskCid,
  toISODate,
} from '../utils/vaccineCalculator';
import {
  createAppointment,
  createCampaign,
  createClinicDate,
  fetchAppointments,
  fetchCampaigns,
  fetchChildVaccineFromHosxp,
  fetchClinicDates,
  fetchSchedules,
  fetchVaccineCoverageFromHosxp,
  rescheduleClinicDate,
  updateSchedule,
} from '../lib/vaccineService';

// คำนวณอายุเป็นจำนวนเดือนเต็ม
function calcAgeMonths(birthdate: string, refDate: string): number {
  const b = new Date(birthdate);
  const r = new Date(refDate);
  if (Number.isNaN(b.getTime()) || Number.isNaN(r.getTime())) return 0;
  let months = (r.getFullYear() - b.getFullYear()) * 12 + (r.getMonth() - b.getMonth());
  if (r.getDate() < b.getDate()) months -= 1;
  return Math.max(0, months);
}

// ส่งออก Excel (.csv รองรับภาษาไทย UTF-8 with BOM)
function exportCoverageToCSV(
  rows: CoverageChildRow[],
  vaccineList: VaccineSchedule[],
  minMonths: number,
  maxMonths: number
) {
  const headers = [
    'ชื่อ-สกุล',
    'เลขบัตรประชาชน',
    'อายุ',
    'ที่อยู่/หมู่บ้าน',
    ...vaccineList.map((v) => v.short_name || v.name),
    'ฉีดแล้ว/ที่ต้องฉีด',
    'ความครอบคลุมรายคน (%)',
  ];

  const dataRows = rows.map((row) => {
    const vaxCols = vaccineList.map((v) => {
      const dateStr = row.vaccines[v.code];
      return dateStr ? formatThaiDate(dateStr) : '';
    });
    return [
      `${row.child.pname}${row.child.fname} ${row.child.lname}`,
      `'${row.child.cid}`,
      row.ageText,
      row.child.address || (row.child.moo ? `หมู่ ${row.child.moo}` : '-'),
      ...vaxCols,
      `${row.completedCount}/${row.requiredCount}`,
      `${row.coveragePercent.toFixed(1)}%`,
    ];
  });

  // แถวสรุปจำนวนคนที่ฉีด
  const countRow = [
    'สรุปจำนวนที่ฉีด (คน)',
    '',
    '',
    '',
    ...vaccineList.map(
      (v) => rows.filter((r) => Boolean(r.vaccines[v.code])).length
    ),
    '',
    '',
  ];

  // แถวสรุปร้อยละความครอบคลุมรวม
  const totalPeople = rows.length || 1;
  const pctCols = vaccineList.map((v) => {
    const c = rows.filter((r) => Boolean(r.vaccines[v.code])).length;
    return `${((c / totalPeople) * 100).toFixed(1)}%`;
  });

  const avgPersonPct =
    rows.length > 0
      ? (rows.reduce((sum, r) => sum + r.coveragePercent, 0) / rows.length).toFixed(1)
      : '0.0';

  const summaryPctRow = [
    'ความครอบคลุมรวม (%)',
    '',
    '',
    '',
    ...pctCols,
    '',
    `${avgPersonPct}%`,
  ];

  const escapeCsv = (val: unknown) =>
    `"${String(val ?? '').replace(/"/g, '""')}"`;

  const csvContent =
    '\uFEFF' +
    [headers, ...dataRows, countRow, summaryPctRow]
      .map((line) => line.map(escapeCsv).join(','))
      .join('\r\n');

  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `สรุปความครอบคลุมวัคซีน_${minMonths}-${maxMonths}เดือน_${toISODate(new Date())}.csv`;
  a.click();
  URL.revokeObjectURL(url);
}

export function VaccineAppointmentPage() {
  const today = toISODate(new Date());
  const [activeTab, setActiveTab] = useState<'appointment' | 'clinic' | 'settings' | 'coverage'>('appointment');
  const [loading, setLoading] = useState(false);

  // States หลัก (โหลดจาก Supabase และ HOSxP จริง)
  const [cidInput, setCidInput] = useState('');
  const [child, setChild] = useState<HosxpChildProfile | null>(null);
  const [history, setHistory] = useState<HosxpVaccineRecord[]>([]);
  const [schedules, setSchedules] = useState<VaccineSchedule[]>([]);
  const [campaigns, setCampaigns] = useState<CampaignVaccine[]>([]);
  const [clinicDates, setClinicDates] = useState<ClinicDate[]>([]);
  const [appointments, setAppointments] = useState<VaccineAppointment[]>([]);

  // Modal นัดหมาย & Modal หลังบันทึก
  const [selectedVax, setSelectedVax] = useState<EvaluatedVaccine | null>(null);
  const [planType, setPlanType] = useState<'normal' | 'catchup'>('normal');
  const [chosenClinicDate, setChosenClinicDate] = useState<string>('');
  const [savedAppt, setSavedAppt] = useState<VaccineAppointment | null>(null);
  const [printMode, setPrintMode] = useState(false);

  // ฟอร์มเพิ่มวันคลินิก & เลื่อนวัน
  const [newClinicDate, setNewClinicDate] = useState('');
  const [newClinicLabel, setNewClinicLabel] = useState('เช้า 08.30 - 12.00 น.');
  const [rescheduleTarget, setRescheduleTarget] = useState<ClinicDate | null>(null);
  const [rescheduleTo, setRescheduleTo] = useState('');

  // ฟอร์มเพิ่ม/แก้ไขวัคซีน
  const [editingSchedule, setEditingSchedule] = useState<VaccineSchedule | null>(null);
  const [newCampName, setNewCampName] = useState('');
  const [newCampMin, setNewCampMin] = useState(6);
  const [newCampMax, setNewCampMax] = useState(60);

  // States แท็บ 4: สรุปความครอบคลุมวัคซีน
  const [covMinMonths, setCovMinMonths] = useState(0);
  const [covMaxMonths, setCovMaxMonths] = useState(12);
  const [coverageRows, setCoverageRows] = useState<CoverageChildRow[]>([]);
  const [hasLoadedCoverage, setHasLoadedCoverage] = useState(false);

  const [notice, setNotice] = useState<string | null>(null);
  const notify = (msg: string) => {
    setNotice(msg);
    setTimeout(() => setNotice(null), 3500);
  };

  // โหลดข้อมูลทั้งหมดจาก Supabase เมื่อเปิดหน้า
  useEffect(() => {
    setLoading(true);
    Promise.all([
      fetchSchedules(),
      fetchCampaigns(),
      fetchClinicDates(),
      fetchAppointments(),
    ])
      .then(([sch, camp, clinics, appts]) => {
        setSchedules(sch);
        setCampaigns(camp);
        setClinicDates(clinics);
        setAppointments(appts);
      })
      .catch((err) => notify(`โหลดข้อมูลจาก Supabase ไม่สำเร็จ: ${err.message}`))
      .finally(() => setLoading(false));
  }, []);

  // กรองเฉพาะวัคซีนที่เปิดใช้งาน (is_active !== false)
  const activeSchedules = useMemo(
    () => schedules.filter((s) => s.is_active !== false),
    [schedules]
  );

  // ค้นหาข้อมูลเด็กและประวัติวัคซีนจาก hosxp-bridge จริง
  const handleSearchChild = async () => {
    const clean = cidInput.replace(/\D/g, '');
    if (clean.length !== 13) {
      notify('กรุณากรอกเลขบัตรประชาชนให้ครบ 13 หลัก');
      return;
    }
    setLoading(true);
    try {
      const result = await fetchChildVaccineFromHosxp(clean);
      setChild(result.child);
      setHistory(result.history);
    } catch (err: any) {
      notify(err?.message || 'ดึงข้อมูลจาก HOSxP ไม่สำเร็จ');
    } finally {
      setLoading(false);
    }
  };

  const evaluated = useMemo(() => {
    if (!child) return [];
    return evaluateVaccines(child.birthdate, activeSchedules, history, today);
  }, [child, activeSchedules, history, today]);

  // เปิดหน้าต่างนัดหมาย
  const openBooking = (item: EvaluatedVaccine, plan: 'normal' | 'catchup') => {
    setSelectedVax(item);
    setPlanType(plan);
    const due = plan === 'normal' ? item.normalDueDate : item.catchupDueDate;
    const rec = findRecommendedClinicDate(clinicDates, due, today);
    setChosenClinicDate(rec || '');
  };

  // บันทึกการนัดลง Supabase จริง
  const handleConfirmBooking = async () => {
    if (!child || !selectedVax || !chosenClinicDate) {
      notify('กรุณาเลือกวันเปิดคลินิกก่อนบันทึก');
      return;
    }
    const due = planType === 'normal' ? selectedVax.normalDueDate : selectedVax.catchupDueDate;
    const clinic = clinicDates.find((c) => c.clinic_date === chosenClinicDate);
    setLoading(true);
    try {
      const created = await createAppointment({
        cid: child.cid,
        child_name: `${child.pname}${child.fname} ${child.lname}`,
        birth_date: child.birthdate,
        phone: child.hometel,
        moo: child.moo,
        vaccine_type: 'routine',
        vaccine_code: selectedVax.schedule.code,
        vaccine_name: selectedVax.schedule.name,
        plan_type: planType,
        due_date: due,
        clinic_date_id: clinic?.id,
        appointment_date: chosenClinicDate,
        status: 'scheduled',
      });
      setAppointments((prev) => [created, ...prev]);
      setSelectedVax(null);
      setSavedAppt(created);
    } catch (err: any) {
      notify(`บันทึกการนัดไม่สำเร็จ: ${err.message}`);
    } finally {
      setLoading(false);
    }
  };

  // ฟังก์ชันพิมพ์ใบนัดแบบแยกหน้าต่าง (ชัวร์ 100% ไม่ติด Sidebar / ไม่ขึ้นหน้าขาว)
  const handlePrintSlip = (appt: VaccineAppointment) => {
    const win = window.open('', '_blank', 'width=480,height=640');
    if (!win) {
      notify('เบราว์เซอร์บล็อกหน้าต่างป๊อปอัป กรุณาอนุญาต Pop-up แล้วลองใหม่');
      return;
    }

    const html = `<!doctype html>
<html lang="th">
<head>
  <meta charset="UTF-8" />
  <title>ใบนัดรับวัคซีนเด็ก - ${appt.child_name}</title>
  <link href="https://fonts.googleapis.com/css2?family=Sarabun:wght@400;600;700&display=swap" rel="stylesheet">
  <style>
    * { box-sizing: border-box; }
    body {
      font-family: 'Sarabun', Tahoma, sans-serif;
      margin: 0;
      padding: 24px;
      color: #0f172a;
      background: #fff;
    }
    .slip {
      max-width: 380px;
      margin: 0 auto;
      border: 2px dashed #334155;
      border-radius: 10px;
      padding: 20px;
    }
    h2 { margin: 0 0 4px; text-align: center; font-size: 20px; }
    .sub { text-align: center; font-size: 13px; color: #475569; margin-bottom: 14px; }
    p { margin: 6px 0; font-size: 15px; line-height: 1.5; }
    .appt-date { font-size: 18px; margin: 10px 0; color: #0f172a; }
    hr { border: 0; border-top: 1px solid #cbd5e1; margin: 12px 0; }
    .note { font-size: 12px; color: #475569; margin-top: 14px; }
    @media print {
      body { padding: 0; }
      .slip { border: 1px dashed #334155; max-width: 100%; }
    }
  </style>
</head>
<body>
  <div class="slip">
    <h2>ใบนัดรับวัคซีนเด็ก</h2>
    <div class="sub">รพ.สต.คอโค อ.เมืองสุรินทร์ จ.สุรินทร์</div>
    <p><strong>ชื่อ-สกุล:</strong> ${appt.child_name}</p>
    <p><strong>เลขประจำตัว:</strong> ${maskCid(appt.cid)}</p>
    <p><strong>หมู่บ้าน:</strong> ${appt.moo || '-'}</p>
    <hr />
    <p class="appt-date"><strong>วันนัด:</strong> ${formatThaiDate(appt.appointment_date)}</p>
    <p><strong>วัคซีนที่ต้องรับ:</strong> ${appt.vaccine_name}</p>
    <p class="note">
      * กรุณานำสมุดสีชมพูและบัตรประชาชนมาด้วยทุกครั้ง<br/>
      * หากเด็กมีไข้สูงสามารถติดต่อขอเลื่อนนัดได้
    </p>
  </div>
  <script>
    window.onload = function () {
      setTimeout(function () {
        window.print();
      }, 300);
    };
  </script>
</body>
</html>`;

    win.document.open();
    win.document.write(html);
    win.document.close();
  };

  // คัดลอกข้อความส่งไลน์
  const handleCopyLine = (appt: VaccineAppointment) => {
    const text =
      `📌 แจ้งนัดฉีดวัคซีนเด็ก รพ.สต.คอโค\n` +
      `ชื่อ: ${appt.child_name} (${appt.moo || '-'})\n` +
      `วัคซีน: ${appt.vaccine_name}\n` +
      `วันนัด: ${formatThaiDate(appt.appointment_date)}\n` +
      `กรุณานำสมุดสีชมพูและบัตรประชาชนมาด้วยทุกครั้งครับ`;
    navigator.clipboard?.writeText(text);
    notify('คัดลอกข้อความสำหรับส่งไลน์เรียบร้อยแล้ว');
  };

  // เพิ่มวันคลินิกลง Supabase จริง
  const handleAddClinicDate = async () => {
    if (!newClinicDate) return;
    if (clinicDates.some((c) => c.clinic_date === newClinicDate)) {
      notify('มีวันคลินิกนี้ในตารางแล้ว');
      return;
    }
    setLoading(true);
    try {
      const created = await createClinicDate(newClinicDate, newClinicLabel);
      setClinicDates((prev) =>
        [...prev, created].sort((a, b) => a.clinic_date.localeCompare(b.clinic_date))
      );
      setNewClinicDate('');
      notify('เพิ่มวันเปิดคลินิกเรียบร้อยแล้ว');
    } catch (err: any) {
      notify(`เพิ่มวันคลินิกไม่สำเร็จ: ${err.message}`);
    } finally {
      setLoading(false);
    }
  };

  // เลื่อนวันคลินิกพร้อมย้ายคิวอัตโนมัติใน Supabase
  const handleConfirmReschedule = async () => {
    if (!rescheduleTarget || !rescheduleTo) return;
    const oldDate = rescheduleTarget.clinic_date;
    setLoading(true);
    try {
      await rescheduleClinicDate(rescheduleTarget.id, oldDate, rescheduleTo);
      setClinicDates((prev) =>
        prev.map((c) =>
          c.id === rescheduleTarget.id
            ? { ...c, clinic_date: rescheduleTo, note: `เลื่อนจาก ${oldDate}` }
            : c
        )
      );
      setAppointments((prev) =>
        prev.map((a) =>
          a.appointment_date === oldDate && a.status === 'scheduled'
            ? { ...a, original_appointment_date: oldDate, appointment_date: rescheduleTo }
            : a
        )
      );
      notify(
        `เลื่อนวันคลินิกจาก ${formatThaiDate(oldDate)} ไปเป็น ${formatThaiDate(rescheduleTo)} เรียบร้อยแล้ว`
      );
      setRescheduleTarget(null);
      setRescheduleTo('');
    } catch (err: any) {
      notify(`เลื่อนวันคลินิกไม่สำเร็จ: ${err.message}`);
    } finally {
      setLoading(false);
    }
  };

  // คัดลอกรายชื่อแยกหมู่บ้านส่งไลน์ อสม.
  const handleCopyOsmNotice = (clinicDate: string) => {
    const list = appointments.filter(
      (a) => a.appointment_date === clinicDate && a.status === 'scheduled'
    );
    if (list.length === 0) {
      notify('ยังไม่มีรายชื่อเด็กที่นัดในวันนี้');
      return;
    }
    const grouped: Record<string, VaccineAppointment[]> = {};
    list.forEach((a) => {
      const m = a.moo || 'ไม่ระบุหมู่';
      if (!grouped[m]) grouped[m] = [];
      grouped[m].push(a);
    });
    let text = `📢 แจ้งเตือน/เลื่อนนัดฉีดวัคซีนเด็ก รพ.สต.คอโค\nวันที่นัด: ${formatThaiDate(clinicDate)} (รวม ${list.length} คน)\n`;
    Object.entries(grouped).forEach(([moo, items]) => {
      text += `\n[${moo}] (${items.length} คน)\n`;
      items.forEach((a, i) => {
        text += `${i + 1}. ${a.child_name} (โทร ${a.phone || '-'}) - ${a.vaccine_name}\n`;
      });
    });
    navigator.clipboard?.writeText(text);
    notify('คัดลอกรายชื่อแยกหมู่บ้านสำหรับส่งไลน์ อสม. แล้ว');
  };

  // บันทึกแก้ไขเกณฑ์วัคซีนลง Supabase
  const handleSaveSchedule = async () => {
    if (!editingSchedule) return;
    setLoading(true);
    try {
      await updateSchedule(editingSchedule);
      setSchedules((prev) =>
        prev.map((x) => (x.id === editingSchedule.id ? editingSchedule : x))
      );
      setEditingSchedule(null);
      notify('บันทึกการแก้ไขเกณฑ์วัคซีนเรียบร้อยแล้ว');
    } catch (err: any) {
      notify(`บันทึกไม่สำเร็จ: ${err.message}`);
    } finally {
      setLoading(false);
    }
  };

  // เปิด/ปิดใช้งานวัคซีน (ไม่นำไปคำนวณนัดหมายและไม่คิดความครอบคลุม)
  const handleToggleScheduleActive = async (sch: VaccineSchedule) => {
    const nextActive = sch.is_active === false ? true : false;
    const updated: VaccineSchedule = { ...sch, is_active: nextActive };
    setLoading(true);
    try {
      await updateSchedule(updated);
      setSchedules((prev) => prev.map((x) => (x.id === sch.id ? updated : x)));
      notify(
        nextActive
          ? `เปิดใช้งาน "${sch.name}" แล้ว`
          : `ปิดใช้งาน "${sch.name}" แล้ว (จะไม่นำมาคิดความครอบคลุม)`
      );
    } catch (err: any) {
      notify(`เปลี่ยนสถานะไม่สำเร็จ: ${err.message}`);
    } finally {
      setLoading(false);
    }
  };

  // เพิ่มวัคซีนรณรงค์ลง Supabase
  const handleAddCampaign = async () => {
    if (!newCampName.trim()) return;
    setLoading(true);
    try {
      const created = await createCampaign({
        name: newCampName.trim(),
        min_age_months: newCampMin,
        max_age_months: newCampMax,
        start_date: today,
        end_date: today,
        is_active: true,
      });
      setCampaigns((prev) => [created, ...prev]);
      setNewCampName('');
      notify('เพิ่มวัคซีนรณรงค์เรียบร้อยแล้ว');
    } catch (err: any) {
      notify(`เพิ่มวัคซีนรณรงค์ไม่สำเร็จ: ${err.message}`);
    } finally {
      setLoading(false);
    }
  };

  // ดึงข้อมูลสรุปความครอบคลุมวัคซีนตามช่วงอายุ
  const handleLoadCoverage = async () => {
    if (covMaxMonths < covMinMonths) {
      notify('อายุสูงสุดต้องมากกว่าหรือเท่ากับอายุต่ำสุด');
      return;
    }
    setLoading(true);
    try {
      const rawItems = await fetchVaccineCoverageFromHosxp(covMinMonths, covMaxMonths);
      const rows: CoverageChildRow[] = rawItems.map(({ child: c, history: hist }) => {
        const evalList = evaluateVaccines(c.birthdate, activeSchedules, hist, today);
        const vaccines: Record<string, string> = {};
        let completedCount = 0;

        evalList.forEach((ev) => {
          if (ev.status === 'completed' && ev.administeredDate) {
            vaccines[ev.schedule.code] = ev.administeredDate;
            completedCount++;
          } else {
            vaccines[ev.schedule.code] = '';
          }
        });

        const requiredCount = activeSchedules.length;
        const coveragePercent =
          requiredCount > 0 ? (completedCount / requiredCount) * 100 : 0;

        return {
          child: c,
          history: hist,
          ageMonths: calcAgeMonths(c.birthdate, today),
          ageText: formatAgeThai(c.birthdate, today),
          vaccines,
          completedCount,
          requiredCount,
          coveragePercent,
        };
      });

      setCoverageRows(rows);
      setHasLoadedCoverage(true);
      notify(`ดึงข้อมูลสรุปเรียบร้อยแล้ว จำนวน ${rows.length} คน`);
    } catch (err: any) {
      notify(`ดึงข้อมูลความครอบคลุมไม่สำเร็จ: ${err.message}`);
    } finally {
      setLoading(false);
    }
  };

  const cardStyle: React.CSSProperties = {
    backgroundColor: '#fff',
    border: '1px solid #e2e8f0',
    borderRadius: 12,
    padding: 16,
    marginBottom: 16,
  };

  const btnStyle = (bg: string, color = '#fff'): React.CSSProperties => ({
    padding: '8px 14px',
    borderRadius: 8,
    border: 'none',
    backgroundColor: bg,
    color,
    fontWeight: 600,
    cursor: loading ? 'wait' : 'pointer',
    opacity: loading ? 0.75 : 1,
  });

  // โหมดพิมพ์ใบนัด
  if (printMode && savedAppt) {
    return (
      <div style={{ padding: 24, maxWidth: 420, margin: '0 auto', fontFamily: 'sans-serif' }}>
        <div style={{ border: '2px dashed #334155', borderRadius: 10, padding: 20, backgroundColor: '#fff' }}>
          <h2 style={{ margin: '0 0 4px', textAlign: 'center' }}>ใบนัดรับวัคซีนเด็ก</h2>
          <div style={{ textAlign: 'center', fontSize: 13, color: '#475569', marginBottom: 14 }}>
            รพ.สต.คอโค อ.เมืองสุรินทร์ จ.สุรินทร์
          </div>
          <p><strong>ชื่อ-สกุล:</strong> {savedAppt.child_name}</p>
          <p><strong>เลขประจำตัว:</strong> {maskCid(savedAppt.cid)}</p>
          <p><strong>หมู่บ้าน:</strong> {savedAppt.moo || '-'}</p>
          <hr style={{ margin: '12px 0' }} />
          <p style={{ fontSize: 18, margin: '6px 0' }}>
            <strong>วันนัด:</strong> {formatThaiDate(savedAppt.appointment_date)}
          </p>
          <p><strong>วัคซีนที่ต้องรับ:</strong> {savedAppt.vaccine_name}</p>
          <p style={{ fontSize: 12, color: '#64748b', marginTop: 14 }}>
            - กรุณานำสมุดสีชมพูและบัตรประชาชนมาด้วยทุกครั้ง หากเด็กมีไข้สูงสามารถติดต่อขอเลื่อนนัดได้
          </p>
        </div>
        <div style={{ display: 'flex', gap: 10, marginTop: 14 }}>
          <button style={{ ...btnStyle('#0f172a'), flex: 1 }} onClick={() => handlePrintSlip(savedAppt)}>
            🖨️ สั่งพิมพ์
          </button>
          <button style={{ ...btnStyle('#e2e8f0', '#0f172a'), flex: 1 }} onClick={() => setPrintMode(false)}>
            ปิดตัวอย่าง
          </button>
        </div>
      </div>
    );
  }

  return (
    <div style={{ padding: 20, maxWidth: 1200, margin: '0 auto', fontFamily: 'sans-serif' }}>
      <h2 style={{ margin: '0 0 12px', color: '#0f172a' }}>
        ระบบนัดฉีดวัคซีนเด็ก — รพ.สต.คอโค {loading && <span style={{ fontSize: 13, color: '#64748b' }}>(กำลังโหลด...)</span>}
      </h2>

      {notice && (
        <div style={{ padding: '10px 14px', backgroundColor: '#dcfce7', color: '#166534', borderRadius: 8, marginBottom: 12 }}>
          {notice}
        </div>
      )}

      {/* แท็บเมนู */}
      <div style={{ display: 'flex', gap: 8, marginBottom: 16, flexWrap: 'wrap' }}>
        <button style={btnStyle(activeTab === 'appointment' ? '#0284c7' : '#e2e8f0', activeTab === 'appointment' ? '#fff' : '#0f172a')} onClick={() => setActiveTab('appointment')}>
          ค้นหา & นัดหมาย
        </button>
        <button style={btnStyle(activeTab === 'clinic' ? '#0284c7' : '#e2e8f0', activeTab === 'clinic' ? '#fff' : '#0f172a')} onClick={() => setActiveTab('clinic')}>
          ตารางวันคลินิก ({clinicDates.length})
        </button>
        <button style={btnStyle(activeTab === 'settings' ? '#0284c7' : '#e2e8f0', activeTab === 'settings' ? '#fff' : '#0f172a')} onClick={() => setActiveTab('settings')}>
          ตั้งค่าเกณฑ์วัคซีน & รณรงค์
        </button>
        <button style={btnStyle(activeTab === 'coverage' ? '#0284c7' : '#e2e8f0', activeTab === 'coverage' ? '#fff' : '#0f172a')} onClick={() => setActiveTab('coverage')}>
          สรุปความครอบคลุม (Excel)
        </button>
      </div>

      {/* ================== แท็บ 1: ค้นหา & นัดหมาย ================== */}
      {activeTab === 'appointment' && (
        <>
          <div style={cardStyle}>
            <div style={{ display: 'flex', gap: 10, alignItems: 'center' }}>
              <input
                type="text"
                maxLength={13}
                value={cidInput}
                onChange={(e) => setCidInput(e.target.value)}
                onKeyDown={(e) => e.key === 'Enter' && handleSearchChild()}
                placeholder="กรอกเลขบัตรประชาชนเด็ก 13 หลัก"
                style={{ flex: 1, padding: '10px 12px', borderRadius: 8, border: '1px solid #cbd5e1', fontSize: 15 }}
              />
              <button style={btnStyle('#059669')} onClick={handleSearchChild} disabled={loading}>
                ดึงประวัติจาก HOSxP
              </button>
            </div>
          </div>

          {child && (
            <div style={cardStyle}>
              <div>
                <h3 style={{ margin: 0 }}>{child.pname}{child.fname} {child.lname}</h3>
                <div style={{ fontSize: 14, color: '#475569', marginTop: 4 }}>
                  เกิด: {formatThaiDate(child.birthdate)} | อายุปัจจุบัน: <strong>{formatAgeThai(child.birthdate, today)}</strong> | {child.moo || '-'} | โทร {child.hometel || '-'}
                </div>
              </div>

              <table style={{ width: '100%', borderCollapse: 'collapse', marginTop: 14, fontSize: 14 }}>
                <thead>
                  <tr style={{ backgroundColor: '#f1f5f9', textAlign: 'left' }}>
                    <th style={{ padding: 8 }}>วัคซีน</th>
                    <th style={{ padding: 8 }}>ครบเกณฑ์อายุจริง</th>
                    <th style={{ padding: 8 }}>สถานะ</th>
                    <th style={{ padding: 8 }}>จัดการนัด</th>
                  </tr>
                </thead>
                <tbody>
                  {evaluated.map((item) => (
                    <tr key={item.schedule.id} style={{ borderBottom: '1px solid #e2e8f0' }}>
                      <td style={{ padding: 8 }}>
                        <strong>{item.schedule.name}</strong>
                        <div style={{ fontSize: 12, color: '#64748b' }}>อายุ {item.schedule.target_age_months} เดือน</div>
                      </td>
                      <td style={{ padding: 8 }}>{formatThaiDate(item.normalDueDate)}</td>
                      <td style={{ padding: 8 }}>
                        {item.status === 'completed' && <span style={{ color: '#15803d', fontWeight: 600 }}>✓ ฉีดแล้ว ({formatThaiDate(item.administeredDate!)})</span>}
                        {item.status === 'overdue' && <span style={{ color: '#b91c1c', fontWeight: 600 }}>⚠ ล่าช้าเกินกำหนด</span>}
                        {item.status === 'due_today' && <span style={{ color: '#b45309', fontWeight: 600 }}>● ถึงกำหนดวันนี้</span>}
                        {item.status === 'upcoming' && <span style={{ color: '#0369a1' }}>ยังไม่ถึงกำหนด</span>}
                      </td>
                      <td style={{ padding: 8 }}>
                        {item.status !== 'completed' && (
                          <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                            <button style={btnStyle('#0284c7')} onClick={() => openBooking(item, 'normal')}>
                              แผนนัดปกติ
                            </button>
                            <button style={btnStyle('#d97706')} onClick={() => openBooking(item, 'catchup')}>
                              ปรับแผนล่าช้า
                            </button>
                          </div>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          {/* กล่องเลือกวันคลินิก */}
          {selectedVax && child && (
            <div style={{ position: 'fixed', inset: 0, backgroundColor: 'rgba(0,0,0,0.45)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 50 }}>
              <div style={{ ...cardStyle, width: 520, maxWidth: '92vw', marginBottom: 0 }}>
                <h3 style={{ margin: '0 0 8px' }}>เลือกวันนัดคลินิก: {selectedVax.schedule.name}</h3>
                <div style={{ padding: 10, backgroundColor: '#eff6ff', borderRadius: 8, marginBottom: 12, fontSize: 14 }}>
                  📅 <strong>วันครบกำหนด ({planType === 'normal' ? 'นับตามอายุจริง' : 'แผนล่าช้า/ระยะห่างขั้นต่ำ'}):</strong>{' '}
                  {formatThaiDate(planType === 'normal' ? selectedVax.normalDueDate : selectedVax.catchupDueDate)}
                </div>

                {(() => {
                  const due = planType === 'normal' ? selectedVax.normalDueDate : selectedVax.catchupDueDate;
                  const rec = findRecommendedClinicDate(clinicDates, due, today);
                  return (
                    <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8, maxHeight: 260, overflowY: 'auto' }}>
                      {clinicDates.map((c) => {
                        const disabled = c.status !== 'open' || c.clinic_date < today || c.clinic_date < due;
                        const isRec = c.clinic_date === rec;
                        const isChosen = c.clinic_date === chosenClinicDate;
                        return (
                          <button
                            key={c.id}
                            disabled={disabled}
                            onClick={() => setChosenClinicDate(c.clinic_date)}
                            style={{
                              padding: 10,
                              borderRadius: 8,
                              textAlign: 'left',
                              border: isChosen ? '2px solid #0284c7' : isRec ? '2px solid #059669' : '1px solid #cbd5e1',
                              backgroundColor: disabled ? '#f1f5f9' : isChosen ? '#e0f2fe' : isRec ? '#ecfdf5' : '#fff',
                              color: disabled ? '#94a3b8' : '#0f172a',
                              cursor: disabled ? 'not-allowed' : 'pointer',
                            }}
                          >
                            <div style={{ fontWeight: 700 }}>
                              {isRec && <span style={{ color: '#d97706' }}>★ * </span>}
                              {formatThaiDate(c.clinic_date)}
                            </div>
                            <div style={{ fontSize: 12 }}>{disabled ? 'ผ่านไปแล้ว / ก่อนเกณฑ์' : c.session_label}</div>
                          </button>
                        );
                      })}
                    </div>
                  );
                })()}

                <div style={{ display: 'flex', gap: 8, marginTop: 14 }}>
                  <button style={{ ...btnStyle('#059669'), flex: 1 }} onClick={handleConfirmBooking} disabled={loading}>
                    บันทึกการนัด
                  </button>
                  <button style={{ ...btnStyle('#e2e8f0', '#0f172a'), flex: 1 }} onClick={() => setSelectedVax(null)}>
                    ยกเลิก
                  </button>
                </div>
              </div>
            </div>
          )}

          {/* กล่องหลังบันทึกเสร็จ: พิมพ์ใบนัด / ส่งไลน์ / ข้าม */}
          {savedAppt && (
            <div style={{ position: 'fixed', inset: 0, backgroundColor: 'rgba(0,0,0,0.45)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 50 }}>
              <div style={{ ...cardStyle, width: 440, maxWidth: '92vw', marginBottom: 0, textAlign: 'center' }}>
                <h3 style={{ margin: '0 0 6px', color: '#15803d' }}>✓ บันทึกการนัดสำเร็จ</h3>
                <p style={{ margin: '6px 0' }}>{savedAppt.child_name} — <strong>{savedAppt.vaccine_name}</strong></p>
                <p style={{ margin: '4px 0 14px', color: '#0369a1', fontWeight: 700 }}>
                  วันนัด: {formatThaiDate(savedAppt.appointment_date)}
                </p>
                <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                  <button style={btnStyle('#0f172a')} onClick={() => setPrintMode(true)}>
                    🖨️ พิมพ์ใบนัด
                  </button>
                  <button style={btnStyle('#059669')} onClick={() => handleCopyLine(savedAppt)}>
                    📋 คัดลอกข้อความส่งไลน์
                  </button>
                  <button
                    style={btnStyle('#e2e8f0', '#0f172a')}
                    onClick={() => {
                      setSavedAppt(null);
                      setCidInput('');
                      setChild(null);
                      setHistory([]);
                    }}
                  >
                    เสร็จสิ้น / รับเคสถัดไป
                  </button>
                </div>
              </div>
            </div>
          )}
        </>
      )}

      {/* ================== แท็บ 2: จัดการตารางวันคลินิก ================== */}
      {activeTab === 'clinic' && (
        <div style={cardStyle}>
          <h3 style={{ margin: '0 0 10px' }}>จัดการวันเปิดคลินิกวัคซีน</h3>
          <div style={{ display: 'flex', gap: 8, marginBottom: 14, flexWrap: 'wrap' }}>
            <input type="date" min={today} value={newClinicDate} onChange={(e) => setNewClinicDate(e.target.value)} style={{ padding: 8, borderRadius: 8, border: '1px solid #cbd5e1' }} />
            <input type="text" value={newClinicLabel} onChange={(e) => setNewClinicLabel(e.target.value)} placeholder="ช่วงเวลาคลินิก" style={{ padding: 8, borderRadius: 8, border: '1px solid #cbd5e1', flex: 1 }} />
            <button style={btnStyle('#059669')} onClick={handleAddClinicDate} disabled={loading}>+ เพิ่มวันคลินิก</button>
          </div>

          <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 14 }}>
            <thead>
              <tr style={{ backgroundColor: '#f1f5f9', textAlign: 'left' }}>
                <th style={{ padding: 8 }}>วันที่เปิดคลินิก</th>
                <th style={{ padding: 8 }}>ช่วงเวลา</th>
                <th style={{ padding: 8 }}>จำนวนเด็กนัดไว้</th>
                <th style={{ padding: 8 }}>จัดการ</th>
              </tr>
            </thead>
            <tbody>
              {clinicDates.map((c) => {
                const count = appointments.filter((a) => a.appointment_date === c.clinic_date && a.status === 'scheduled').length;
                return (
                  <tr key={c.id} style={{ borderBottom: '1px solid #e2e8f0' }}>
                    <td style={{ padding: 8, fontWeight: 600 }}>{formatThaiDate(c.clinic_date)}</td>
                    <td style={{ padding: 8 }}>{c.session_label}</td>
                    <td style={{ padding: 8 }}><strong>{count} คน</strong></td>
                    <td style={{ padding: 8, display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                      <button style={btnStyle('#d97706')} onClick={() => { setRescheduleTarget(c); setRescheduleTo(''); }}>
                        เลื่อนวัน
                      </button>
                      <button style={btnStyle('#0284c7')} onClick={() => handleCopyOsmNotice(c.clinic_date)}>
                        คัดลอกส่งไลน์ อสม.
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>

          {rescheduleTarget && (
            <div style={{ marginTop: 14, padding: 12, backgroundColor: '#fef3c7', borderRadius: 8 }}>
              <div>
                ⚠️ กำลังเลื่อนวันที่ <strong>{formatThaiDate(rescheduleTarget.clinic_date)}</strong> (มีเด็กนัดไว้{' '}
                <strong>{appointments.filter((a) => a.appointment_date === rescheduleTarget.clinic_date && a.status === 'scheduled').length} คน</strong>)
              </div>
              <div style={{ display: 'flex', gap: 8, marginTop: 8 }}>
                <input type="date" min={today} value={rescheduleTo} onChange={(e) => setRescheduleTo(e.target.value)} style={{ padding: 8, borderRadius: 8, border: '1px solid #cbd5e1' }} />
                <button style={btnStyle('#b45309')} onClick={handleConfirmReschedule} disabled={loading}>ยืนยันเลื่อน & ย้ายคิวอัตโนมัติ</button>
                <button style={btnStyle('#e2e8f0', '#0f172a')} onClick={() => setRescheduleTarget(null)}>ยกเลิก</button>
              </div>
            </div>
          )}
        </div>
      )}

      {/* ================== แท็บ 3: ตั้งค่าเกณฑ์วัคซีน & รณรงค์ ================== */}
      {activeTab === 'settings' && (
        <>
          <div style={cardStyle}>
            <h3 style={{ margin: '0 0 10px' }}>ตั้งค่าเกณฑ์วัคซีนพื้นฐาน (EPI)</h3>
            <p style={{ fontSize: 13, color: '#64748b', margin: '0 0 12px' }}>
              วัคซีนที่กด <strong>ปิดใช้งาน</strong> จะถูกยกเว้นจากการคำนวณนัดหมาย และไม่นำมาคิดในรายงานความครอบคลุม
            </p>
            <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 14 }}>
              <thead>
                <tr style={{ backgroundColor: '#f1f5f9', textAlign: 'left' }}>
                  <th style={{ padding: 8 }}>รหัส</th>
                  <th style={{ padding: 8 }}>ชื่อวัคซีน</th>
                  <th style={{ padding: 8 }}>อายุรับ (เดือน)</th>
                  <th style={{ padding: 8 }}>ระยะห่างขั้นต่ำ (วัน)</th>
                  <th style={{ padding: 8 }}>สถานะ</th>
                  <th style={{ padding: 8 }}>จัดการ</th>
                </tr>
              </thead>
              <tbody>
                {schedules.map((s) => {
                  const isActive = s.is_active !== false;
                  return (
                    <tr
                      key={s.id}
                      style={{
                        borderBottom: '1px solid #e2e8f0',
                        opacity: isActive ? 1 : 0.6,
                        backgroundColor: isActive ? 'transparent' : '#f8fafc',
                      }}
                    >
                      <td style={{ padding: 8 }}>{s.code}</td>
                      <td style={{ padding: 8, textDecoration: isActive ? 'none' : 'line-through' }}>
                        {s.name}
                      </td>
                      <td style={{ padding: 8 }}>{s.target_age_months}</td>
                      <td style={{ padding: 8 }}>{s.min_interval_days}</td>
                      <td style={{ padding: 8 }}>
                        {isActive ? (
                          <span style={{ color: '#15803d', fontWeight: 600 }}>● ใช้งาน</span>
                        ) : (
                          <span style={{ color: '#64748b', fontWeight: 600 }}>○ ยกเลิกใช้</span>
                        )}
                      </td>
                      <td style={{ padding: 8, display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                        <button style={btnStyle('#0284c7')} onClick={() => setEditingSchedule(s)}>
                          แก้ไข
                        </button>
                        <button
                          style={btnStyle(isActive ? '#dc2626' : '#059669')}
                          onClick={() => handleToggleScheduleActive(s)}
                          disabled={loading}
                        >
                          {isActive ? 'ปิดใช้งาน' : 'เปิดใช้งาน'}
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>

            {editingSchedule && (
              <div style={{ marginTop: 14, padding: 12, backgroundColor: '#f8fafc', borderRadius: 8, display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'center' }}>
                <input value={editingSchedule.name} onChange={(e) => setEditingSchedule({ ...editingSchedule, name: e.target.value })} style={{ padding: 8, borderRadius: 8, border: '1px solid #cbd5e1', flex: 1 }} />
                <input type="number" value={editingSchedule.target_age_months} onChange={(e) => setEditingSchedule({ ...editingSchedule, target_age_months: Number(e.target.value) })} style={{ padding: 8, width: 90, borderRadius: 8, border: '1px solid #cbd5e1' }} />
                <input type="number" value={editingSchedule.min_interval_days} onChange={(e) => setEditingSchedule({ ...editingSchedule, min_interval_days: Number(e.target.value) })} style={{ padding: 8, width: 90, borderRadius: 8, border: '1px solid #cbd5e1' }} />
                <button style={btnStyle('#059669')} onClick={handleSaveSchedule} disabled={loading}>
                  บันทึก
                </button>
                <button style={btnStyle('#e2e8f0', '#0f172a')} onClick={() => setEditingSchedule(null)}>
                  ยกเลิก
                </button>
              </div>
            )}
          </div>

          <div style={cardStyle}>
            <h3 style={{ margin: '0 0 10px' }}>เพิ่มวัคซีนรณรงค์ (Subset)</h3>
            <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
              <input value={newCampName} onChange={(e) => setNewCampName(e.target.value)} placeholder="ชื่อวัคซีนรณรงค์ เช่น MMR เก็บตก 2570" style={{ flex: 1, padding: 8, borderRadius: 8, border: '1px solid #cbd5e1' }} />
              <input type="number" value={newCampMin} onChange={(e) => setNewCampMin(Number(e.target.value))} placeholder="อายุต่ำสุด(เดือน)" style={{ width: 100, padding: 8, borderRadius: 8, border: '1px solid #cbd5e1' }} />
              <input type="number" value={newCampMax} onChange={(e) => setNewCampMax(Number(e.target.value))} placeholder="อายุสูงสุด(เดือน)" style={{ width: 100, padding: 8, borderRadius: 8, border: '1px solid #cbd5e1' }} />
              <button style={btnStyle('#059669')} onClick={handleAddCampaign} disabled={loading}>
                + เพิ่มแคมเปญ
              </button>
            </div>
            {campaigns.length > 0 && (
              <ul style={{ marginTop: 10, paddingLeft: 18 }}>
                {campaigns.map((c) => (
                  <li key={c.id}>{c.name} (ช่วงอายุ {c.min_age_months}–{c.max_age_months} เดือน)</li>
                ))}
              </ul>
            )}
          </div>
        </>
      )}

      {/* ================== แท็บ 4: สรุปความครอบคลุม (Excel) ================== */}
      {activeTab === 'coverage' && (
        <div style={cardStyle}>
          <h3 style={{ margin: '0 0 6px' }}>สรุปความครอบคลุมวัคซีน (คำนวณเฉพาะวัคซีนที่เปิดใช้งาน {activeSchedules.length} รายการ)</h3>
          <p style={{ fontSize: 13, color: '#64748b', margin: '0 0 14px' }}>
            1 แถว = ข้อมูลเด็ก 1 คน (มีวันที่ = ฉีดแล้ว, ช่องว่าง = ยังไม่ฉีด/ไม่มีข้อมูล) พร้อมคำนวณความครอบคลุมรายบุคคลคอลัมน์สุดท้าย
          </p>

          <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap', alignItems: 'flex-end', marginBottom: 14 }}>
            <label style={{ display: 'grid', gap: 4, fontSize: 13 }}>
              <span>อายุต่ำสุด (เดือน)</span>
              <input
                type="number"
                min={0}
                value={covMinMonths}
                onChange={(e) => setCovMinMonths(Number(e.target.value))}
                style={{ width: 110, padding: '8px 10px', borderRadius: 8, border: '1px solid #cbd5e1' }}
              />
            </label>
            <label style={{ display: 'grid', gap: 4, fontSize: 13 }}>
              <span>อายุสูงสุด (เดือน)</span>
              <input
                type="number"
                min={0}
                value={covMaxMonths}
                onChange={(e) => setCovMaxMonths(Number(e.target.value))}
                style={{ width: 110, padding: '8px 10px', borderRadius: 8, border: '1px solid #cbd5e1' }}
              />
            </label>
            <button style={btnStyle('#0284c7')} onClick={handleLoadCoverage} disabled={loading}>
              🔍 ดึงข้อมูลสรุป
            </button>
            {coverageRows.length > 0 && (
              <button
                style={btnStyle('#059669')}
                onClick={() => exportCoverageToCSV(coverageRows, activeSchedules, covMinMonths, covMaxMonths)}
              >
                📥 ส่งออก Excel (.csv)
              </button>
            )}
          </div>

          {hasLoadedCoverage && coverageRows.length === 0 && (
            <div style={{ padding: 24, textAlign: 'center', color: '#64748b', backgroundColor: '#f8fafc', borderRadius: 8 }}>
              ไม่พบข้อมูลเด็กในช่วงอายุ {covMinMonths}–{covMaxMonths} เดือน
            </div>
          )}

          {coverageRows.length > 0 && (
            <div style={{ overflowX: 'auto' }}>
              <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 13, minWidth: 900 }}>
                <thead>
                  <tr style={{ backgroundColor: '#f1f5f9', textAlign: 'left' }}>
                    <th style={{ padding: 8, whiteSpace: 'nowrap' }}>ชื่อ-สกุล</th>
                    <th style={{ padding: 8, whiteSpace: 'nowrap' }}>อายุ</th>
                    <th style={{ padding: 8, whiteSpace: 'nowrap' }}>ที่อยู่ / หมู่บ้าน</th>
                    {activeSchedules.map((v) => (
                      <th key={v.id} style={{ padding: 8, textAlign: 'center', whiteSpace: 'nowrap' }}>
                        {v.short_name || v.name}
                      </th>
                    ))}
                    <th style={{ padding: 8, textAlign: 'center', whiteSpace: 'nowrap' }}>ฉีดแล้ว/ทั้งหมด</th>
                    <th style={{ padding: 8, textAlign: 'center', whiteSpace: 'nowrap', backgroundColor: '#e0f2fe' }}>
                      ความครอบคลุมรายคน
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {coverageRows.map((row) => (
                    <tr key={row.child.cid} style={{ borderBottom: '1px solid #e2e8f0' }}>
                      <td style={{ padding: 8, whiteSpace: 'nowrap' }}>
                        <strong>{row.child.pname}{row.child.fname} {row.child.lname}</strong>
                      </td>
                      <td style={{ padding: 8, whiteSpace: 'nowrap' }}>{row.ageText}</td>
                      <td style={{ padding: 8, whiteSpace: 'nowrap' }}>
                        {row.child.address || (row.child.moo ? `หมู่ ${row.child.moo}` : '-')}
                      </td>
                      {activeSchedules.map((v) => {
                        const d = row.vaccines[v.code];
                        return (
                          <td
                            key={v.id}
                            style={{
                              padding: 8,
                              textAlign: 'center',
                              whiteSpace: 'nowrap',
                              color: d ? '#15803d' : '#94a3b8',
                              backgroundColor: d ? '#f0fdf4' : 'transparent',
                            }}
                          >
                            {d ? formatThaiDate(d) : '-'}
                          </td>
                        );
                      })}
                      <td style={{ padding: 8, textAlign: 'center', whiteSpace: 'nowrap', fontWeight: 600 }}>
                        {row.completedCount} / {row.requiredCount}
                      </td>
                      <td
                        style={{
                          padding: 8,
                          textAlign: 'center',
                          whiteSpace: 'nowrap',
                          fontWeight: 700,
                          color: row.coveragePercent >= 90 ? '#15803d' : row.coveragePercent >= 60 ? '#b45309' : '#b91c1c',
                          backgroundColor: '#f0f9ff',
                        }}
                      >
                        {row.coveragePercent.toFixed(1)}%
                      </td>
                    </tr>
                  ))}
                </tbody>
                <tfoot>
                  <tr style={{ backgroundColor: '#f8fafc', fontWeight: 700, borderTop: '2px solid #cbd5e1' }}>
                    <td colSpan={3} style={{ padding: 8 }}>สรุปจำนวนที่ฉีด (คน)</td>
                    {activeSchedules.map((v) => {
                      const count = coverageRows.filter((r) => Boolean(r.vaccines[v.code])).length;
                      return (
                        <td key={v.id} style={{ padding: 8, textAlign: 'center' }}>{count}</td>
                      );
                    })}
                    <td colSpan={2} />
                  </tr>
                  <tr style={{ backgroundColor: '#e0f2fe', fontWeight: 700 }}>
                    <td colSpan={3} style={{ padding: 8 }}>ความครอบคลุมรวม (%)</td>
                    {activeSchedules.map((v) => {
                      const count = coverageRows.filter((r) => Boolean(r.vaccines[v.code])).length;
                      const pct = (count / coverageRows.length) * 100;
                      return (
                        <td key={v.id} style={{ padding: 8, textAlign: 'center' }}>{pct.toFixed(1)}%</td>
                      );
                    })}
                    <td style={{ padding: 8, textAlign: 'center' }}>เฉลี่ย</td>
                    <td style={{ padding: 8, textAlign: 'center', color: '#0369a1' }}>
                      {(
                        coverageRows.reduce((sum, r) => sum + r.coveragePercent, 0) /
                        coverageRows.length
                      ).toFixed(1)}%
                    </td>
                  </tr>
                </tfoot>
              </table>
            </div>
          )}
        </div>
      )}
    </div>
  );
}