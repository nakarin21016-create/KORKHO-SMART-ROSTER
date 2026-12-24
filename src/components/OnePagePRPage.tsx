import { useState, useEffect, useRef, type ChangeEvent } from 'react'
import {
  ImagePlus, Trash2, Printer, Sparkles, Palette, Save, FilePlus2,
  FolderOpen, Clock, UserCog, Upload, Hexagon, LayoutGrid, Download, Layers
} from 'lucide-react'
import html2canvas from 'html2canvas'
import { supabase } from '../lib/supabase'

interface ThemePreset {
  id: string
  name: string
  headerBg: string
  bannerBg: string
  ribbonBg: string
  accent: string
  mottoBg: string
  mottoText: string
  softBg: string
}

const THEMES: ThemePreset[] = [
  {
    id: 'korkho',
    name: 'น้ำเงิน-ฟ้า (ต้นแบบ รพ.สต.)',
    headerBg: 'linear-gradient(135deg, #005b96 0%, #0284c7 60%, #0ea5e9 100%)',
    bannerBg: 'linear-gradient(135deg, #082f49 0%, #0c4a6e 55%, #0369a1 100%)',
    ribbonBg: 'linear-gradient(90deg, #0d9488 0%, #2563eb 50%, #9333ea 100%)',
    accent: '#0284c7',
    mottoBg: '#facc15',
    mottoText: '#1e293b',
    softBg: '#e0f2fe',
  },
  {
    id: 'emerald',
    name: 'เขียว-มิ้นต์ (สาธารณสุข)',
    headerBg: 'linear-gradient(135deg, #047857 0%, #059669 60%, #10b981 100%)',
    bannerBg: 'linear-gradient(135deg, #064e3b 0%, #065f46 60%, #047857 100%)',
    ribbonBg: 'linear-gradient(90deg, #0284c7 0%, #059669 50%, #16a34a 100%)',
    accent: '#059669',
    mottoBg: '#fde047',
    mottoText: '#1e293b',
    softBg: '#d1fae5',
  },
  {
    id: 'sunset',
    name: 'ส้ม-ทอง (อบอุ่นน่าอ่าน)',
    headerBg: 'linear-gradient(135deg, #c2410c 0%, #ea580c 60%, #f97316 100%)',
    bannerBg: 'linear-gradient(135deg, #7c2d12 0%, #9a3412 60%, #c2410c 100%)',
    ribbonBg: 'linear-gradient(90deg, #dc2626 0%, #ea580c 50%, #d97706 100%)',
    accent: '#ea580c',
    mottoBg: '#fde047',
    mottoText: '#1e293b',
    softBg: '#ffedd5',
  },
  {
    id: 'violet',
    name: 'ม่วง-ชมพู (ทันสมัย)',
    headerBg: 'linear-gradient(135deg, #5b21b6 0%, #7c3aed 60%, #a855f7 100%)',
    bannerBg: 'linear-gradient(135deg, #2e1065 0%, #4c1d95 60%, #6d28d9 100%)',
    ribbonBg: 'linear-gradient(90deg, #7c3aed 0%, #c026d3 50%, #ec4899 100%)',
    accent: '#7c3aed',
    mottoBg: '#facc15',
    mottoText: '#1e293b',
    softBg: '#ede9fe',
  },
]

interface UploadedImage {
  id: string
  url: string
  name: string
}

interface BgLayer {
  id: string
  url: string
  name: string
  x: number       // % แนวนอน (0 - 100)
  y: number       // % แนวตั้ง (0 - 100)
  scale: number   // % ขนาด (20 - 220)
  opacity: number // ความโปร่งใส (0.05 - 1)
}

interface SavedPRRecord {
  id: string
  title: string
  subtitle: string
  badge_text: string
  event_date: string
  details: string
  motto: string
  footer_note: string
  theme_id: string
  layout_style: 'hexagon' | 'rounded'
  images: UploadedImage[]
  bg_layers?: BgLayer[]
  logo_url: string
  exec1_name: string
  exec1_title: string
  exec1_photo: string
  exec2_name: string
  exec2_title: string
  exec2_photo: string
  updated_at: string
}

function compressImageToDataUrl(file: File, maxWidth = 900, quality = 0.78): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader()
    reader.onload = () => {
      const img = new Image()
      img.onload = () => {
        const scale = img.width > maxWidth ? maxWidth / img.width : 1
        const canvas = document.createElement('canvas')
        canvas.width = Math.round(img.width * scale)
        canvas.height = Math.round(img.height * scale)
        const ctx = canvas.getContext('2d')
        if (!ctx) return reject(new Error('Canvas unavailable'))
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height)
        resolve(canvas.toDataURL('image/jpeg', quality))
      }
      img.onerror = reject
      img.src = reader.result as string
    }
    reader.onerror = reject
    reader.readAsDataURL(file)
  })
}

const EXEC_CACHE_KEY = 'korkho_pr_exec_defaults'

export function OnePagePRPage() {
  const [editingId, setEditingId] = useState<string | null>(null)
  const [savedList, setSavedList] = useState<SavedPRRecord[]>([])
  const [loadingList, setLoadingList] = useState(false)
  const [saving, setSaving] = useState(false)
  const [showHistory, setShowHistory] = useState(false)
  const [statusMsg, setStatusMsg] = useState<string | null>(null)

  const canvasRef = useRef<HTMLDivElement>(null)
  const [downloadingImg, setDownloadingImg] = useState(false)

  const [badgeText, setBadgeText] = useState('ประชาสัมพันธ์')
  const [title, setTitle] = useState('KICK OFF กำจัดลูกน้ำยุงลาย')
  const [subtitle, setSubtitle] = useState('ลดป่วยตาย จากโรคไข้เลือดออก')
  const [eventDate, setEventDate] = useState('วันที่ 19 พฤษภาคม 2569')
  const [details, setDetails] = useState(
    'โรงพยาบาลส่งเสริมสุขภาพตำบลคอโค ได้จัดกิจกรรม รณรงค์ Kick off กำจัดลูกน้ำยุงลาย ลดป่วยตาย จากโรคไข้เลือดออก ณ โรงเรียนบ้านดงมัน ตำบลคอโค โดยได้รับความร่วมมือจากองค์การบริหารส่วนตำบลคอโค โรงเรียนบ้านดงมัน และอาสาสมัครสาธารณสุขประจำหมู่บ้าน (อสม.) ตำบลคอโค ร่วมกันเดินสำรวจ รณรงค์ให้ความรู้ และกำจัดแหล่งเพาะพันธุ์ เพื่อกระตุ้นให้เยาวชนและประชาชนมีความตระหนักในการป้องกันไข้เลือดออกต่อไป'
  )
  const [motto, setMotto] = useState('ซื่อสัตย์ ประหยัด กตัญญู')
  const [footerNote, setFooterNote] = useState(
    'โรงพยาบาลส่งเสริมสุขภาพตำบลคอโค ม.1 ต.คอโค อ.เมือง จ.สุรินทร์ 32000   โทร 0619355154   email:phc03100kk@hotmail.com'
  )
  const [selectedThemeId, setSelectedThemeId] = useState('korkho')
  const [layoutStyle, setLayoutStyle] = useState<'hexagon' | 'rounded'>('hexagon')
  const [images, setImages] = useState<UploadedImage[]>([])
  const [bgLayers, setBgLayers] = useState<BgLayer[]>([])

  const [logoUrl, setLogoUrl] = useState('')
  const [exec1Name, setExec1Name] = useState('นายจรูญ ดวงพร')
  const [exec1Title, setExec1Title] = useState('สาธารณสุขอำเภอเมืองสุรินทร์')
  const [exec1Photo, setExec1Photo] = useState('')
  const [exec2Name, setExec2Name] = useState('นางปิยนาถ เหมือนวาจา')
  const [exec2Title, setExec2Title] = useState('ผู้อำนวยการ\nโรงพยาบาลส่งเสริมสุขภาพตำบลคอโค')
  const [exec2Photo, setExec2Photo] = useState('')

  const theme = THEMES.find(t => t.id === selectedThemeId) || THEMES[0]

  useEffect(() => {
    try {
      const raw = localStorage.getItem(EXEC_CACHE_KEY)
      if (raw) {
        const cached = JSON.parse(raw)
        if (cached.logoUrl) setLogoUrl(cached.logoUrl)
        if (cached.exec1Name) setExec1Name(cached.exec1Name)
        if (cached.exec1Title) setExec1Title(cached.exec1Title)
        if (cached.exec1Photo) setExec1Photo(cached.exec1Photo)
        if (cached.exec2Name) setExec2Name(cached.exec2Name)
        if (cached.exec2Title) setExec2Title(cached.exec2Title)
        if (cached.exec2Photo) setExec2Photo(cached.exec2Photo)
      }
    } catch {
      // ignore
    }
    fetchSavedPRs()
  }, [])

  function cacheExecDefaults(
    next?: Partial<{
      logoUrl: string
      exec1Name: string
      exec1Title: string
      exec1Photo: string
      exec2Name: string
      exec2Title: string
      exec2Photo: string
    }>
  ) {
    try {
      const payload = {
        logoUrl: next?.logoUrl ?? logoUrl,
        exec1Name: next?.exec1Name ?? exec1Name,
        exec1Title: next?.exec1Title ?? exec1Title,
        exec1Photo: next?.exec1Photo ?? exec1Photo,
        exec2Name: next?.exec2Name ?? exec2Name,
        exec2Title: next?.exec2Title ?? exec2Title,
        exec2Photo: next?.exec2Photo ?? exec2Photo,
      }
      localStorage.setItem(EXEC_CACHE_KEY, JSON.stringify(payload))
    } catch {
      // ignore quota error
    }
  }

  async function fetchSavedPRs() {
    if (!supabase) return
    setLoadingList(true)
    const { data, error } = await supabase
      .from('one_page_prs')
      .select('*')
      .order('updated_at', { ascending: false })
    if (!error && data) {
      const records = data as SavedPRRecord[]
      setSavedList(records)

      // ดึงโลโก้และรูปผู้บังคับบัญชาจากใบล่าสุดใน Supabase มาใส่ให้อัตโนมัติ (กรณีเครื่องนี้ยังไม่มีรูป)
      const latest = records.find(r => r.logo_url || r.exec1_photo || r.exec2_photo)
      if (latest) {
        setLogoUrl(prev => prev || latest.logo_url || '')
        setExec1Name(prev => prev || latest.exec1_name || '')
        setExec1Title(prev => prev || latest.exec1_title || '')
        setExec1Photo(prev => prev || latest.exec1_photo || '')
        setExec2Name(prev => prev || latest.exec2_name || '')
        setExec2Title(prev => prev || latest.exec2_title || '')
        setExec2Photo(prev => prev || latest.exec2_photo || '')
      }
    }
    setLoadingList(false)
  }

  function handleLoadExecFromHistory(item: SavedPRRecord) {
    if (item.logo_url) setLogoUrl(item.logo_url)
    if (item.exec1_name) setExec1Name(item.exec1_name)
    if (item.exec1_title) setExec1Title(item.exec1_title)
    if (item.exec1_photo) setExec1Photo(item.exec1_photo)
    if (item.exec2_name) setExec2Name(item.exec2_name)
    if (item.exec2_title) setExec2Title(item.exec2_title)
    if (item.exec2_photo) setExec2Photo(item.exec2_photo)
    cacheExecDefaults({
      logoUrl: item.logo_url || logoUrl,
      exec1Name: item.exec1_name || exec1Name,
      exec1Title: item.exec1_title || exec1Title,
      exec1Photo: item.exec1_photo || exec1Photo,
      exec2Name: item.exec2_name || exec2Name,
      exec2Title: item.exec2_title || exec2Title,
      exec2Photo: item.exec2_photo || exec2Photo,
    })
    notify(`ดึงโลโก้และรูปผู้บังคับบัญชาจาก "${item.title}" แล้ว`)
  }

  function notify(msg: string) {
    setStatusMsg(msg)
    setTimeout(() => setStatusMsg(null), 3000)
  }

  async function handleDownloadImage() {
    if (!canvasRef.current) return
    setDownloadingImg(true)
    try {
      const a4Width = 794   // ความกว้าง A4 (210mm ที่ 96 DPI)
      const a4Height = 1123 // ความสูง A4 (297mm ที่ 96 DPI)
      const canvas = await html2canvas(canvasRef.current, {
        scale: 2, // ได้ไฟล์รูป 1588 × 2246 px (คมชัดสูงระดับงานพิมพ์)
        width: a4Width,
        height: a4Height,
        windowWidth: a4Width,
        useCORS: true,
        backgroundColor: '#ffffff',
      })
      const dataUrl = canvas.toDataURL('image/png')
      const link = document.createElement('a')
      const safeTitle = (title.trim() || 'one-page-pr').replace(/[/\\?%*:|"<>]/g, '-')
      link.download = `${safeTitle}-A4.png`
      link.href = dataUrl
      link.click()
      notify('ดาวน์โหลดไฟล์รูปภาพขนาด A4 (PNG) เรียบร้อยแล้ว')
    } catch {
      alert('ไม่สามารถสร้างไฟล์รูปภาพได้ กรุณาลองใหม่อีกครั้ง')
    }
    setDownloadingImg(false)
  }

  async function handleSingleImageUpload(
    e: ChangeEvent<HTMLInputElement>,
    setter: (val: string) => void,
    cacheKey: 'logoUrl' | 'exec1Photo' | 'exec2Photo'
  ) {
    const file = e.target.files?.[0]
    if (!file) return
    try {
      const dataUrl = await compressImageToDataUrl(file, 400, 0.85)
      setter(dataUrl)
      cacheExecDefaults({ [cacheKey]: dataUrl })
      notify('อัปเดตรูปภาพเรียบร้อยแล้ว')
    } catch {
      alert('ไม่สามารถอ่านไฟล์รูปภาพได้')
    }
    e.target.value = ''
  }

  async function handleActivityImagesUpload(e: ChangeEvent<HTMLInputElement>) {
    const files = Array.from(e.target.files || [])
    if (files.length === 0) return
    const processed: UploadedImage[] = []
    for (const file of files) {
      try {
        const dataUrl = await compressImageToDataUrl(file, 850, 0.78)
        processed.push({
          id: `${Date.now()}-${Math.random().toString(36).slice(2, 9)}`,
          url: dataUrl,
          name: file.name,
        })
      } catch {
        // skip
      }
    }
    setImages(prev => [...prev, ...processed])
    e.target.value = ''
  }

  async function handleBgUpload(e: ChangeEvent<HTMLInputElement>) {
    const files = Array.from(e.target.files || [])
    if (files.length === 0) return
    const nextLayers: BgLayer[] = []
    for (const file of files) {
      try {
        const dataUrl = await compressImageToDataUrl(file, 1000, 0.78)
        nextLayers.push({
          id: `${Date.now()}-${Math.random().toString(36).slice(2, 9)}`,
          url: dataUrl,
          name: file.name,
          x: 50,
          y: 50,
          scale: 100,
          opacity: 0.25,
        })
      } catch {
        // skip invalid file
      }
    }
    setBgLayers(prev => [...prev, ...nextLayers])
    notify(`เพิ่มภาพพื้นหลังแล้ว ${nextLayers.length} ไฟล์`)
    e.target.value = ''
  }

  function updateBgLayer(id: string, patch: Partial<BgLayer>) {
    setBgLayers(prev => prev.map(l => (l.id === id ? { ...l, ...patch } : l)))
  }

  function handleNewPR() {
    setEditingId(null)
    setTitle('')
    setSubtitle('')
    setEventDate('')
    setDetails('')
    setImages([])
    setBgLayers([])
    notify('เริ่มสร้างใบประชาสัมพันธ์ใหม่ (คงข้อมูลผู้บังคับบัญชาเดิมไว้)')
  }

  function handleLoadRecord(item: SavedPRRecord) {
    setEditingId(item.id)
    setBadgeText(item.badge_text || 'ประชาสัมพันธ์')
    setTitle(item.title || '')
    setSubtitle(item.subtitle || '')
    setEventDate(item.event_date || '')
    setDetails(item.details || '')
    setMotto(item.motto || 'ซื่อสัตย์ ประหยัด กตัญญู')
    setFooterNote(item.footer_note || '')
    setSelectedThemeId(item.theme_id || 'korkho')
    setLayoutStyle(item.layout_style === 'rounded' ? 'rounded' : 'hexagon')
    setImages(Array.isArray(item.images) ? item.images : [])
    setBgLayers(Array.isArray(item.bg_layers) ? item.bg_layers : [])
    if (item.logo_url) setLogoUrl(item.logo_url)
    if (item.exec1_name) setExec1Name(item.exec1_name)
    if (item.exec1_title) setExec1Title(item.exec1_title)
    if (item.exec1_photo) setExec1Photo(item.exec1_photo)
    if (item.exec2_name) setExec2Name(item.exec2_name)
    if (item.exec2_title) setExec2Title(item.exec2_title)
    if (item.exec2_photo) setExec2Photo(item.exec2_photo)
    setShowHistory(false)
    notify(`โหลด "${item.title}" เพื่อแก้ไขแล้ว`)
  }

  async function handleSave() {
    if (!supabase) {
      alert('ยังไม่ได้เชื่อมต่อฐานข้อมูล Supabase')
      return
    }
    if (!title.trim()) {
      alert('กรุณากรอกหัวข้อเรื่องกิจกรรมก่อนบันทึกครับ')
      return
    }
    setSaving(true)
    cacheExecDefaults()
    const payload = {
      title: title.trim(),
      subtitle,
      badge_text: badgeText,
      event_date: eventDate,
      details,
      motto,
      footer_note: footerNote,
      theme_id: selectedThemeId,
      layout_style: layoutStyle,
      images,
      bg_layers: bgLayers,
      logo_url: logoUrl,
      exec1_name: exec1Name,
      exec1_title: exec1Title,
      exec1_photo: exec1Photo,
      exec2_name: exec2Name,
      exec2_title: exec2Title,
      exec2_photo: exec2Photo,
      updated_at: new Date().toISOString(),
    }

    if (editingId) {
      const { error } = await supabase
        .from('one_page_prs')
        .update(payload)
        .eq('id', editingId)
      if (error) {
        alert('บันทึกไม่สำเร็จ: ' + error.message)
      } else {
        notify('บันทึกการแก้ไขเรียบร้อยแล้ว')
        await fetchSavedPRs()
      }
    } else {
      const { data, error } = await supabase
        .from('one_page_prs')
        .insert(payload)
        .select()
        .single()
      if (error) {
        alert('บันทึกไม่สำเร็จ: ' + error.message)
      } else if (data) {
        setEditingId(data.id)
        notify('บันทึกใบประชาสัมพันธ์ใหม่เรียบร้อยแล้ว')
        await fetchSavedPRs()
      }
    }
    setSaving(false)
  }

  async function handleDeleteRecord(id: string, itemTitle: string) {
    if (!supabase) return
    if (!confirm(`ต้องการลบ "${itemTitle}" ใช่หรือไม่?`)) return
    const { error } = await supabase.from('one_page_prs').delete().eq('id', id)
    if (error) {
      alert('ลบไม่สำเร็จ: ' + error.message)
      return
    }
    if (editingId === id) setEditingId(null)
    notify('ลบรายการเรียบร้อยแล้ว')
    await fetchSavedPRs()
  }

  function renderGallery() {
    if (images.length === 0) {
      return (
        <div
          style={{
            border: `2px dashed ${theme.accent}`,
            backgroundColor: theme.softBg,
            borderRadius: '14px',
            padding: '44px 20px',
            textAlign: 'center',
            color: theme.accent,
          }}
        >
          <ImagePlus size={36} style={{ margin: '0 auto 8px auto', opacity: 0.7 }} />
          <div style={{ fontWeight: 'bold', fontSize: '15px' }}>ยังไม่ได้แนบรูปภาพกิจกรรม</div>
          <div style={{ fontSize: '12.5px', opacity: 0.85 }}>
            อัปโหลดรูปภาพทางด้านซ้าย (แนะนำ 4-8 รูป จะจัดทรงหกเหลี่ยมสวยพอดีหน้า A4)
          </div>
        </div>
      )
    }

    const isHex = layoutStyle === 'hexagon'
    const hexClip = 'polygon(25% 2%, 75% 2%, 98% 50%, 75% 98%, 25% 98%, 2% 50%)'
    const colCount = images.length <= 2 ? images.length : images.length <= 4 ? 2 : 3

    return (
      <div
        style={{
          display: 'grid',
          gridTemplateColumns: `repeat(${colCount}, 1fr)`,
          gap: isHex ? '10px' : '12px',
          alignItems: 'center',
          justifyItems: 'center',
          padding: '4px 0',
        }}
      >
        {images.map(img => (
          <div
            key={img.id}
            style={{
              width: '100%',
              aspectRatio: isHex ? '1.12 / 1' : '4 / 3',
              clipPath: isHex ? hexClip : undefined,
              borderRadius: isHex ? undefined : '12px',
              overflow: 'hidden',
              backgroundColor: theme.accent,
              padding: isHex ? '4px' : '0',
              boxSizing: 'border-box',
              boxShadow: isHex ? undefined : '0 4px 10px rgba(0,0,0,0.12)',
            }}
          >
            <img
              src={img.url}
              alt={img.name}
              style={{
                width: '100%',
                height: '100%',
                objectFit: 'cover',
                display: 'block',
                clipPath: isHex ? hexClip : undefined,
                borderRadius: isHex ? undefined : '12px',
              }}
            />
          </div>
        ))}
      </div>
    )
  }

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '18px' }}>
      <style>{`
        @media print {
          @page { size: A4 portrait; margin: 4mm; }
          body * { visibility: hidden; }
          .sidebar, .topbar, .page-heading, .no-print { display: none !important; }
          .pr-print-canvas, .pr-print-canvas * {
            visibility: visible !important;
            -webkit-print-color-adjust: exact !important;
            print-color-adjust: exact !important;
          }
          .pr-print-canvas {
            position: absolute !important;
            left: 0 !important;
            top: 0 !important;
            width: 100% !important;
            border: none !important;
            box-shadow: none !important;
            margin: 0 !important;
            border-radius: 0 !important;
          }
        }
      `}</style>

      {/* Header bar */}
      <div
        className="page-heading no-print"
        style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '10px' }}
      >
        <div>
          <div className="eyebrow font-semibold">ONE-PAGE PR DESIGNER</div>
          <h1 className="text-2xl font-bold">สร้างวันเพจประชาสัมพันธ์กิจกรรม</h1>
          <p className="text-gray-600">ปรับเปลี่ยนรูปและชื่อผู้บังคับบัญชาได้ จัดรูปภาพอัตโนมัติ แนบภาพพื้นหลังได้หลายไฟล์ โหลด PNG ขนาด A4 พร้อมบันทึกกลับมาแก้ไขได้</p>
        </div>
        <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
          <button
            type="button"
            onClick={() => setShowHistory(v => !v)}
            className="btn"
            style={{ display: 'flex', alignItems: 'center', gap: '6px', backgroundColor: '#f1f5f9', border: '1px solid #cbd5e1', color: '#0f172a' }}
          >
            <FolderOpen size={17} /> ประวัติ ({savedList.length})
          </button>
          <button
            type="button"
            onClick={handleNewPR}
            className="btn"
            style={{ display: 'flex', alignItems: 'center', gap: '6px', backgroundColor: '#ffffff', border: '1px solid #cbd5e1', color: '#0f172a' }}
          >
            <FilePlus2 size={17} /> สร้างใบใหม่
          </button>
          <button
            type="button"
            onClick={handleSave}
            disabled={saving}
            className="btn"
            style={{ display: 'flex', alignItems: 'center', gap: '6px', backgroundColor: '#059669', color: '#ffffff', border: 'none' }}
          >
            <Save size={17} /> {saving ? 'กำลังบันทึก...' : editingId ? 'บันทึกการแก้ไข' : 'บันทึก'}
          </button>
          <button
            type="button"
            onClick={handleDownloadImage}
            disabled={downloadingImg}
            className="btn"
            style={{ display: 'flex', alignItems: 'center', gap: '6px', backgroundColor: '#7c3aed', color: '#ffffff', border: 'none' }}
          >
            <Download size={17} /> {downloadingImg ? 'กำลังสร้างรูป A4...' : 'โหลดรูปภาพ (A4)'}
          </button>
          <button
            type="button"
            onClick={() => window.print()}
            className="btn primary"
            style={{ display: 'flex', alignItems: 'center', gap: '6px' }}
          >
            <Printer size={17} /> พิมพ์ / PDF
          </button>
        </div>
      </div>

      {statusMsg && (
        <div
          className="no-print"
          style={{ backgroundColor: '#ecfdf5', border: '1px solid #6ee7b7', color: '#065f46', padding: '10px 16px', borderRadius: '10px', fontSize: '14px', fontWeight: '600' }}
        >
          {statusMsg}
        </div>
      )}

      {/* รายการประวัติ */}
      {showHistory && (
        <div
          className="no-print"
          style={{ backgroundColor: '#ffffff', border: '1px solid #cbd5e1', borderRadius: '14px', padding: '16px' }}
        >
          <div style={{ fontWeight: 'bold', fontSize: '15px', marginBottom: '10px', display: 'flex', alignItems: 'center', gap: '8px' }}>
            <Clock size={17} color="#0284c7" /> รายการวันเพจที่บันทึกไว้
          </div>
          {loadingList ? (
            <div style={{ fontSize: '13px', color: '#64748b' }}>กำลังโหลด...</div>
          ) : savedList.length === 0 ? (
            <div style={{ fontSize: '13px', color: '#64748b' }}>ยังไม่มีรายการที่บันทึกไว้</div>
          ) : (
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(250px, 1fr))', gap: '10px' }}>
              {savedList.map(item => (
                <div
                  key={item.id}
                  style={{
                    border: editingId === item.id ? '2px solid #0284c7' : '1px solid #e2e8f0',
                    backgroundColor: editingId === item.id ? '#f0f9ff' : '#f8fafc',
                    borderRadius: '10px',
                    padding: '12px',
                    display: 'flex',
                    flexDirection: 'column',
                    gap: '6px',
                  }}
                >
                  <div style={{ fontWeight: 'bold', fontSize: '14px' }}>{item.title}</div>
                  <div style={{ fontSize: '12px', color: '#64748b' }}>
                    {item.event_date || 'ไม่ระบุวันที่'} • {Array.isArray(item.images) ? item.images.length : 0} รูป
                  </div>
                  <div style={{ display: 'flex', gap: '6px', marginTop: '4px' }}>
                    <button
                      type="button"
                      onClick={() => handleLoadRecord(item)}
                      style={{ flex: 1, padding: '6px', borderRadius: '6px', border: 'none', backgroundColor: '#0284c7', color: '#fff', fontSize: '12px', cursor: 'pointer', fontWeight: 'bold' }}
                    >
                      เปิดแก้ไข / พิมพ์
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDeleteRecord(item.id, item.title)}
                      style={{ padding: '6px 10px', borderRadius: '6px', border: '1px solid #fecaca', backgroundColor: '#fef2f2', color: '#dc2626', cursor: 'pointer' }}
                    >
                      <Trash2 size={14} />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Main Split View */}
      <div style={{ display: 'grid', gridTemplateColumns: 'minmax(330px, 400px) 1fr', gap: '20px', alignItems: 'start', overflowX: 'auto' }}>
        {/* ซ้าย: ฟอร์มแก้ไข */}
        <div className="no-print" style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
          <div style={{ backgroundColor: '#fff', border: '1px solid #cbd5e1', borderRadius: '14px', padding: '18px', display: 'flex', flexDirection: 'column', gap: '12px' }}>
            <h2 style={{ fontSize: '15px', fontWeight: 'bold', margin: 0, display: 'flex', alignItems: 'center', gap: '8px' }}>
              <Sparkles size={17} color={theme.accent} /> เนื้อหากิจกรรมและดีไซน์
            </h2>

            <div>
              <label style={{ fontSize: '12.5px', fontWeight: 'bold', color: '#334155', display: 'flex', alignItems: 'center', gap: '6px', marginBottom: '6px' }}>
                <Palette size={14} /> โทนสี
              </label>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '6px' }}>
                {THEMES.map(t => (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => setSelectedThemeId(t.id)}
                    style={{
                      padding: '7px 8px',
                      borderRadius: '8px',
                      border: selectedThemeId === t.id ? `2px solid ${t.accent}` : '1px solid #cbd5e1',
                      backgroundColor: selectedThemeId === t.id ? t.softBg : '#fff',
                      cursor: 'pointer',
                      fontSize: '11.5px',
                      fontWeight: selectedThemeId === t.id ? 'bold' : 'normal',
                      display: 'flex',
                      alignItems: 'center',
                      gap: '6px',
                    }}
                  >
                    <span style={{ width: '14px', height: '14px', borderRadius: '50%', background: t.headerBg, flexShrink: 0 }} />
                    {t.name}
                  </button>
                ))}
              </div>
            </div>

            <div style={{ display: 'flex', gap: '8px' }}>
              <button
                type="button"
                onClick={() => setLayoutStyle('hexagon')}
                style={{
                  flex: 1,
                  padding: '8px',
                  borderRadius: '8px',
                  border: layoutStyle === 'hexagon' ? `2px solid ${theme.accent}` : '1px solid #cbd5e1',
                  backgroundColor: layoutStyle === 'hexagon' ? theme.softBg : '#fff',
                  cursor: 'pointer',
                  fontSize: '12px',
                  fontWeight: 'bold',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  gap: '6px',
                }}
              >
                <Hexagon size={15} /> ทรงหกเหลี่ยม
              </button>
              <button
                type="button"
                onClick={() => setLayoutStyle('rounded')}
                style={{
                  flex: 1,
                  padding: '8px',
                  borderRadius: '8px',
                  border: layoutStyle === 'rounded' ? `2px solid ${theme.accent}` : '1px solid #cbd5e1',
                  backgroundColor: layoutStyle === 'rounded' ? theme.softBg : '#fff',
                  cursor: 'pointer',
                  fontSize: '12px',
                  fontWeight: 'bold',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  gap: '6px',
                }}
              >
                <LayoutGrid size={15} /> กรอบโค้งมน
              </button>
            </div>

            <input
              type="text"
              value={badgeText}
              onChange={e => setBadgeText(e.target.value)}
              placeholder="ป้ายกำกับ (เช่น ประชาสัมพันธ์)"
              style={{ width: '100%', padding: '8px 10px', borderRadius: '8px', border: '1px solid #cbd5e1', fontSize: '13px', boxSizing: 'border-box' }}
            />
            <input
              type="text"
              value={title}
              onChange={e => setTitle(e.target.value)}
              placeholder="หัวข้อเรื่องกิจกรรม *"
              style={{ width: '100%', padding: '8px 10px', borderRadius: '8px', border: '1px solid #cbd5e1', fontSize: '13px', boxSizing: 'border-box' }}
            />
            <input
              type="text"
              value={subtitle}
              onChange={e => setSubtitle(e.target.value)}
              placeholder="คำโปรยรอง"
              style={{ width: '100%', padding: '8px 10px', borderRadius: '8px', border: '1px solid #cbd5e1', fontSize: '13px', boxSizing: 'border-box' }}
            />
            <input
              type="text"
              value={eventDate}
              onChange={e => setEventDate(e.target.value)}
              placeholder="วันที่จัดกิจกรรม"
              style={{ width: '100%', padding: '8px 10px', borderRadius: '8px', border: '1px solid #cbd5e1', fontSize: '13px', boxSizing: 'border-box' }}
            />
            <textarea
              rows={4}
              value={details}
              onChange={e => setDetails(e.target.value)}
              placeholder="รายละเอียดกิจกรรม"
              style={{ width: '100%', padding: '8px 10px', borderRadius: '8px', border: '1px solid #cbd5e1', fontSize: '13px', boxSizing: 'border-box', resize: 'vertical', lineHeight: 1.5 }}
            />

            <div>
              <label
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  gap: '8px',
                  padding: '10px',
                  borderRadius: '10px',
                  border: `2px dashed ${theme.accent}`,
                  backgroundColor: theme.softBg,
                  color: theme.accent,
                  fontWeight: 'bold',
                  fontSize: '13px',
                  cursor: 'pointer',
                }}
              >
                <ImagePlus size={18} /> เพิ่มรูปภาพกิจกรรม (เลือกได้หลายรูป)
                <input type="file" accept="image/*" multiple onChange={handleActivityImagesUpload} style={{ display: 'none' }} />
              </label>
              {images.length > 0 && (
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px', marginTop: '8px' }}>
                  {images.map(img => (
                    <div key={img.id} style={{ position: 'relative', width: '56px', height: '56px', borderRadius: '8px', overflow: 'hidden', border: '1px solid #cbd5e1' }}>
                      <img src={img.url} alt={img.name} style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
                      <button
                        type="button"
                        onClick={() => setImages(prev => prev.filter(i => i.id !== img.id))}
                        style={{ position: 'absolute', top: '2px', right: '2px', backgroundColor: 'rgba(239,68,68,0.9)', color: '#fff', border: 'none', borderRadius: '50%', width: '18px', height: '18px', cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 0 }}
                      >
                        <Trash2 size={10} />
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <input
              type="text"
              value={motto}
              onChange={e => setMotto(e.target.value)}
              placeholder="คติพจน์"
              style={{ width: '100%', padding: '8px 10px', borderRadius: '8px', border: '1px solid #cbd5e1', fontSize: '13px', boxSizing: 'border-box' }}
            />
            <input
              type="text"
              value={footerNote}
              onChange={e => setFooterNote(e.target.value)}
              placeholder="ข้อมูลติดต่อส่วนท้าย"
              style={{ width: '100%', padding: '8px 10px', borderRadius: '8px', border: '1px solid #cbd5e1', fontSize: '12.5px', boxSizing: 'border-box' }}
            />
          </div>

          <div style={{ backgroundColor: '#fff', border: '1px solid #cbd5e1', borderRadius: '14px', padding: '18px', display: 'flex', flexDirection: 'column', gap: '12px' }}>
            <h2 style={{ fontSize: '15px', fontWeight: 'bold', margin: 0, display: 'flex', alignItems: 'center', gap: '8px' }}>
              <UserCog size={17} color={theme.accent} /> โลโก้และผู้บังคับบัญชา (เปลี่ยนได้)
            </h2>

            {savedList.length > 0 && (
              <button
                type="button"
                onClick={() => handleLoadExecFromHistory(savedList[0])}
                style={{
                  padding: '8px 10px',
                  borderRadius: '8px',
                  border: `1px solid ${theme.accent}`,
                  backgroundColor: theme.softBg,
                  color: theme.accent,
                  fontSize: '12.5px',
                  fontWeight: 'bold',
                  cursor: 'pointer',
                }}
              >
                ดึงโลโก้และรูปผู้บังคับบัญชาจากใบล่าสุด
              </button>
            )}

            <div style={{ display: 'flex', alignItems: 'center', gap: '10px', padding: '8px', backgroundColor: '#f8fafc', borderRadius: '10px', border: '1px solid #e2e8f0' }}>
              <div style={{ width: '48px', height: '48px', borderRadius: '50%', backgroundColor: '#e2e8f0', overflow: 'hidden', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
                {logoUrl ? <img src={logoUrl} alt="logo" style={{ width: '100%', height: '100%', objectFit: 'contain' }} /> : <span style={{ fontSize: '10px', color: '#64748b' }}>โลโก้</span>}
              </div>
              <label style={{ flex: 1, fontSize: '12.5px', fontWeight: 'bold', color: theme.accent, cursor: 'pointer', display: 'flex', alignItems: 'center', gap: '6px' }}>
                <Upload size={14} /> อัปโหลดโลโก้กระทรวงฯ / หน่วยงาน
                <input type="file" accept="image/*" onChange={e => handleSingleImageUpload(e, setLogoUrl, 'logoUrl')} style={{ display: 'none' }} />
              </label>
            </div>

            <div style={{ padding: '10px', backgroundColor: '#f8fafc', borderRadius: '10px', border: '1px solid #e2e8f0', display: 'flex', flexDirection: 'column', gap: '8px' }}>
              <div style={{ fontSize: '12.5px', fontWeight: 'bold', color: '#0f172a' }}>ผู้บังคับบัญชาคนที่ 1 (บนขวา)</div>
              <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                <div style={{ width: '52px', height: '52px', borderRadius: '8px', backgroundColor: '#e2e8f0', overflow: 'hidden', flexShrink: 0, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                  {exec1Photo ? <img src={exec1Photo} alt="exec1" style={{ width: '100%', height: '100%', objectFit: 'cover' }} /> : <span style={{ fontSize: '10px', color: '#64748b' }}>รูป</span>}
                </div>
                <label style={{ fontSize: '12px', fontWeight: 'bold', color: theme.accent, cursor: 'pointer', display: 'flex', alignItems: 'center', gap: '5px' }}>
                  <Upload size={14} /> เปลี่ยนรูปถ่าย
                  <input type="file" accept="image/*" onChange={e => handleSingleImageUpload(e, setExec1Photo, 'exec1Photo')} style={{ display: 'none' }} />
                </label>
              </div>
              <input
                type="text"
                value={exec1Name}
                onChange={e => {
                  setExec1Name(e.target.value)
                  cacheExecDefaults({ exec1Name: e.target.value })
                }}
                placeholder="ชื่อ-สกุล"
                style={{ width: '100%', padding: '7px 9px', borderRadius: '6px', border: '1px solid #cbd5e1', fontSize: '12.5px', boxSizing: 'border-box' }}
              />
              <input
                type="text"
                value={exec1Title}
                onChange={e => {
                  setExec1Title(e.target.value)
                  cacheExecDefaults({ exec1Title: e.target.value })
                }}
                placeholder="ตำแหน่ง"
                style={{ width: '100%', padding: '7px 9px', borderRadius: '6px', border: '1px solid #cbd5e1', fontSize: '12.5px', boxSizing: 'border-box' }}
              />
            </div>

            <div style={{ padding: '10px', backgroundColor: '#f8fafc', borderRadius: '10px', border: '1px solid #e2e8f0', display: 'flex', flexDirection: 'column', gap: '8px' }}>
              <div style={{ fontSize: '12.5px', fontWeight: 'bold', color: '#0f172a' }}>ผู้บังคับบัญชาคนที่ 2 (รองลงมา)</div>
              <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                <div style={{ width: '52px', height: '52px', borderRadius: '8px', backgroundColor: '#e2e8f0', overflow: 'hidden', flexShrink: 0, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                  {exec2Photo ? <img src={exec2Photo} alt="exec2" style={{ width: '100%', height: '100%', objectFit: 'cover' }} /> : <span style={{ fontSize: '10px', color: '#64748b' }}>รูป</span>}
                </div>
                <label style={{ fontSize: '12px', fontWeight: 'bold', color: theme.accent, cursor: 'pointer', display: 'flex', alignItems: 'center', gap: '5px' }}>
                  <Upload size={14} /> เปลี่ยนรูปถ่าย
                  <input type="file" accept="image/*" onChange={e => handleSingleImageUpload(e, setExec2Photo, 'exec2Photo')} style={{ display: 'none' }} />
                </label>
              </div>
              <input
                type="text"
                value={exec2Name}
                onChange={e => {
                  setExec2Name(e.target.value)
                  cacheExecDefaults({ exec2Name: e.target.value })
                }}
                placeholder="ชื่อ-สกุล"
                style={{ width: '100%', padding: '7px 9px', borderRadius: '6px', border: '1px solid #cbd5e1', fontSize: '12.5px', boxSizing: 'border-box' }}
              />
              <textarea
                rows={2}
                value={exec2Title}
                onChange={e => {
                  setExec2Title(e.target.value)
                  cacheExecDefaults({ exec2Title: e.target.value })
                }}
                placeholder="ตำแหน่ง"
                style={{ width: '100%', padding: '7px 9px', borderRadius: '6px', border: '1px solid #cbd5e1', fontSize: '12.5px', boxSizing: 'border-box', resize: 'vertical' }}
              />
            </div>
          </div>

          {/* กล่องควบคุมภาพพื้นหลัง (หลายไฟล์) */}
          <div style={{ backgroundColor: '#fff', border: '1px solid #cbd5e1', borderRadius: '14px', padding: '18px', display: 'flex', flexDirection: 'column', gap: '12px' }}>
            <h2 style={{ fontSize: '15px', fontWeight: 'bold', margin: 0, display: 'flex', alignItems: 'center', gap: '8px' }}>
              <Layers size={17} color={theme.accent} /> ภาพพื้นหลัง (แนบได้หลายไฟล์)
            </h2>
            <label
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                gap: '8px',
                padding: '10px',
                borderRadius: '10px',
                border: `2px dashed ${theme.accent}`,
                backgroundColor: theme.softBg,
                color: theme.accent,
                fontWeight: 'bold',
                fontSize: '13px',
                cursor: 'pointer',
              }}
            >
              <ImagePlus size={18} /> เพิ่มภาพพื้นหลัง (เลือกได้หลายรูป)
              <input type="file" accept="image/*" multiple onChange={handleBgUpload} style={{ display: 'none' }} />
            </label>

            {bgLayers.map((layer, idx) => (
              <div
                key={layer.id}
                style={{
                  border: '1px solid #e2e8f0',
                  borderRadius: '10px',
                  padding: '10px',
                  backgroundColor: '#f8fafc',
                  display: 'flex',
                  flexDirection: 'column',
                  gap: '6px',
                  fontSize: '12px',
                }}
              >
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <strong style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', maxWidth: '220px' }}>
                    พื้นหลัง #{idx + 1}: {layer.name}
                  </strong>
                  <button
                    type="button"
                    onClick={() => setBgLayers(prev => prev.filter(l => l.id !== layer.id))}
                    style={{ background: '#fef2f2', color: '#dc2626', border: '1px solid #fecaca', borderRadius: '6px', padding: '3px 7px', cursor: 'pointer' }}
                  >
                    <Trash2 size={13} />
                  </button>
                </div>
                <label>
                  แนวนอน (X): {layer.x}%
                  <input type="range" min={0} max={100} value={layer.x} onChange={e => updateBgLayer(layer.id, { x: Number(e.target.value) })} style={{ width: '100%' }} />
                </label>
                <label>
                  แนวตั้ง (Y): {layer.y}%
                  <input type="range" min={0} max={100} value={layer.y} onChange={e => updateBgLayer(layer.id, { y: Number(e.target.value) })} style={{ width: '100%' }} />
                </label>
                <label>
                  ขนาด: {layer.scale}%
                  <input type="range" min={20} max={220} value={layer.scale} onChange={e => updateBgLayer(layer.id, { scale: Number(e.target.value) })} style={{ width: '100%' }} />
                </label>
                <label>
                  ความชัด (Opacity): {Math.round(layer.opacity * 100)}%
                  <input type="range" min={5} max={100} value={Math.round(layer.opacity * 100)} onChange={e => updateBgLayer(layer.id, { opacity: Number(e.target.value) / 100 })} style={{ width: '100%' }} />
                </label>
              </div>
            ))}
          </div>
        </div>

        {/* ขวา: พรีวิว A4 วันเพจ */}
        <div
          ref={canvasRef}
          className="pr-print-canvas"
          style={{
            backgroundColor: '#ffffff',
            borderRadius: '14px',
            overflow: 'hidden',
            boxShadow: '0 10px 30px rgba(15,23,42,0.14)',
            border: '1px solid #cbd5e1',
            display: 'flex',
            flexDirection: 'column',
            width: '794px',        // ล็อกความกว้างเท่ากระดาษ A4 (210mm)
            minHeight: '1123px',   // ล็อกความสูงเท่ากระดาษ A4 (297mm)
            aspectRatio: '210 / 297',
            margin: '0 auto',
            position: 'relative',
          }}
        >
          {/* Layer ภาพพื้นหลัง */}
          {bgLayers.map(layer => (
            <img
              key={layer.id}
              src={layer.url}
              alt=""
              style={{
                position: 'absolute',
                left: `${layer.x}%`,
                top: `${layer.y}%`,
                width: `${layer.scale}%`,
                transform: 'translate(-50%, -50%)',
                opacity: layer.opacity,
                pointerEvents: 'none',
                zIndex: 0,
              }}
            />
          ))}

          {/* เนื้อหาหลักอยู่ด้านบนภาพพื้นหลัง */}
          <div style={{ position: 'relative', zIndex: 1, display: 'flex', flexDirection: 'column', flex: 1 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'stretch', background: theme.headerBg, color: '#fff', padding: '14px 20px', gap: '12px' }}>
              <div style={{ width: '88px', height: '88px', borderRadius: '50%', backgroundColor: '#ffffff', padding: '4px', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0, boxShadow: '0 4px 10px rgba(0,0,0,0.2)' }}>
                {logoUrl ? (
                  <img src={logoUrl} alt="logo" style={{ width: '100%', height: '100%', objectFit: 'contain', borderRadius: '50%' }} />
                ) : (
                  <div style={{ fontSize: '10px', textAlign: 'center', color: '#0369a1', fontWeight: 'bold', lineHeight: 1.2 }}>
                    กระทรวง
                    <br />
                    สาธารณสุข
                  </div>
                )}
              </div>

              <div style={{ flex: 1, display: 'flex', flexDirection: 'column', justifyContent: 'center', textAlign: 'center' }}>
                <div style={{ fontSize: '21px', fontWeight: '800', textShadow: '0 2px 4px rgba(0,0,0,0.25)' }}>
                  สำนักงานสาธารณสุขอำเภอเมืองสุรินทร์
                </div>
                <div style={{ fontSize: '14px', fontWeight: '600', opacity: 0.95 }}>
                  (Muang Surin district public health office)
                </div>
                <div style={{ marginTop: '6px' }}>
                  <span style={{ backgroundColor: 'rgba(15,23,42,0.55)', padding: '3px 18px', borderRadius: '999px', fontSize: '16px', fontWeight: '800', letterSpacing: '1px' }}>
                    {badgeText}
                  </span>
                </div>
              </div>

              <div style={{ width: '132px', backgroundColor: '#ffffff', color: '#0f172a', borderRadius: '12px', padding: '6px', textAlign: 'center', flexShrink: 0, boxShadow: '0 4px 10px rgba(0,0,0,0.18)', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center' }}>
                <div style={{ width: '66px', height: '74px', borderRadius: '8px', overflow: 'hidden', backgroundColor: '#e2e8f0', marginBottom: '4px' }}>
                  {exec1Photo ? <img src={exec1Photo} alt="exec1" style={{ width: '100%', height: '100%', objectFit: 'cover', objectPosition: 'top' }} /> : null}
                </div>
                <div style={{ fontSize: '10.5px', fontWeight: '800', lineHeight: 1.2 }}>{exec1Name}</div>
                <div style={{ fontSize: '9px', color: '#334155', lineHeight: 1.2 }}>{exec1Title}</div>
              </div>
            </div>

            <div style={{ backgroundColor: 'rgba(248,250,252,0.85)', padding: '8px 20px', display: 'flex', justifyContent: 'center' }}>
              <div style={{ background: theme.ribbonBg, color: '#ffffff', padding: '6px 34px', borderRadius: '999px', fontSize: '20px', fontWeight: '800', boxShadow: '0 4px 10px rgba(0,0,0,0.15)', letterSpacing: '0.5px' }}>
                โรงพยาบาลส่งเสริมสุขภาพตำบลคอโค
              </div>
            </div>

            <div style={{ display: 'flex', alignItems: 'center', gap: '14px', padding: '6px 20px 10px 20px' }}>
              <div style={{ flex: 1, background: theme.bannerBg, color: '#ffffff', padding: '18px 24px', borderRadius: '14px', boxShadow: '0 6px 14px rgba(15,23,42,0.2)' }}>
                <div style={{ fontSize: '26px', fontWeight: '900', color: '#fb923c', textShadow: '0 2px 4px rgba(0,0,0,0.4)', lineHeight: 1.2 }}>
                  {title || 'หัวข้อกิจกรรมประชาสัมพันธ์'}
                </div>
                {subtitle && (
                  <div style={{ fontSize: '18px', fontWeight: '700', color: '#fde047', marginTop: '4px' }}>
                    {subtitle}
                  </div>
                )}
              </div>

              <div style={{ width: '132px', backgroundColor: '#ffffff', color: '#0f172a', border: `2px solid ${theme.softBg}`, borderRadius: '12px', padding: '6px', textAlign: 'center', flexShrink: 0, boxShadow: '0 4px 10px rgba(0,0,0,0.08)', display: 'flex', flexDirection: 'column', alignItems: 'center' }}>
                <div style={{ width: '66px', height: '74px', borderRadius: '8px', overflow: 'hidden', backgroundColor: '#e2e8f0', marginBottom: '4px' }}>
                  {exec2Photo ? <img src={exec2Photo} alt="exec2" style={{ width: '100%', height: '100%', objectFit: 'cover', objectPosition: 'top' }} /> : null}
                </div>
                <div style={{ fontSize: '10.5px', fontWeight: '800', lineHeight: 1.2 }}>{exec2Name}</div>
                <div style={{ fontSize: '9px', color: '#334155', lineHeight: 1.2, whiteSpace: 'pre-line' }}>{exec2Title}</div>
              </div>
            </div>

            <div style={{ padding: '6px 24px', flex: 1 }}>
              {renderGallery()}
            </div>

            <div style={{ padding: '12px 24px 8px 24px', display: 'flex', flexDirection: 'column', gap: '8px' }}>
              <div style={{ backgroundColor: 'rgba(241,245,249,0.92)', borderLeft: `6px solid ${theme.accent}`, borderRadius: '0 14px 14px 0', padding: '14px 18px', fontSize: '13.5px', lineHeight: 1.65, color: '#0f172a' }}>
                {eventDate && <div style={{ fontWeight: '800', fontSize: '14.5px', marginBottom: '4px', color: theme.accent }}>{eventDate}</div>}
                <div style={{ whiteSpace: 'pre-wrap' }}>{details}</div>
              </div>

              {motto && (
                <div style={{ display: 'flex', justifyContent: 'center' }}>
                  <span style={{ backgroundColor: theme.mottoBg, color: theme.mottoText, padding: '4px 26px', borderRadius: '999px', fontSize: '15px', fontWeight: '800', boxShadow: '0 2px 6px rgba(0,0,0,0.12)' }}>
                    {motto}
                  </span>
                </div>
              )}
            </div>

            <div style={{ backgroundColor: 'rgba(248,250,252,0.95)', borderTop: `3px solid ${theme.accent}`, padding: '10px 16px', textAlign: 'center', fontSize: '12px', fontWeight: '700', color: '#0f172a' }}>
              {footerNote}
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}