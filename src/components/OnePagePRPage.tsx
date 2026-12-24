import { useState, useEffect, useRef, type ChangeEvent, type MouseEvent as ReactMouseEvent } from 'react'
import {
  ImagePlus, Trash2, Printer, Sparkles, Palette, Save, FilePlus2,
  FolderOpen, Clock, UserCog, Upload, Hexagon, LayoutGrid, Download,
  Layers, Type, SlidersHorizontal, RotateCcw, Wand2, CheckSquare,
  ArrowUpToLine, ArrowDownToLine, ArrowUp, ArrowDown,
  Newspaper, Orbit, Disc3, Images, Grid3X3,
  Film, Columns2, GalleryHorizontal,
  Move, Sticker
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

interface CustomThemeColors {
  primary: string
  secondary: string
  bannerBg: string
  mottoBg: string
}

const DEFAULT_CUSTOM_COLORS: CustomThemeColors = {
  primary: '#0284c7',
  secondary: '#0ea5e9',
  bannerBg: '#0c4a6e',
  mottoBg: '#facc15',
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

type ShadowStyle = 'none' | 'soft' | 'deep'
type LayoutPresetId =
  | 'magazine'
  | 'spiral'
  | 'orbit'
  | 'polaroid'
  | 'grid'
  | 'filmstrip'
  | 'fan'
  | 'leftHero'
  | 'honeycomb'

type MovableKey =
  | 'logo'
  | 'headerText'
  | 'exec1'
  | 'ribbon'
  | 'banner'
  | 'exec2'
  | 'details'
  | 'motto'

const MOVABLE_LABELS: Record<MovableKey, string> = {
  logo: 'โลโก้',
  headerText: 'ชื่อหน่วยงาน',
  exec1: 'ผู้บังคับบัญชา 1',
  ribbon: 'แถบชื่อ รพ.สต.',
  banner: 'แบนเนอร์หัวข้อ',
  exec2: 'ผู้บังคับบัญชา 2',
  details: 'กล่องรายละเอียด',
  motto: 'ป้ายคติพจน์',
}

interface ElementOffset {
  x: number
  y: number
  scale?: number
}

interface StickerItem {
  id: string
  emoji: string
  label: string
  x: number
  y: number
  size: number
  rotate: number
}

const STICKER_PRESETS = [
  // กลุ่มหน้ายิ้มไว้ปิดหน้าคน (PDPA)
  { emoji: '😊', label: 'หน้ายิ้ม' },
  { emoji: '😄', label: 'ยิ้มกว้าง' },
  { emoji: '🙂', label: 'ยิ้มอ่อน' },
  { emoji: '😎', label: 'แว่นดำ' },
  { emoji: '🥰', label: 'ยิ้มรัก' },
  { emoji: '🤩', label: 'ตาเป็นดาว' },
  { emoji: '😉', label: 'ขยิบตา' },
  { emoji: '😺', label: 'หน้าแมว' },
  // กลุ่มตกแต่งเดิม
  { emoji: '⭐', label: 'ดาว' },
  { emoji: '✨', label: 'ประกาย' },
  { emoji: '❤️', label: 'หัวใจ' },
  { emoji: '📢', label: 'ประกาศ' },
  { emoji: '✅', label: 'ติ๊กถูก' },
  { emoji: '🏅', label: 'เหรียญ' },
  { emoji: '🛡️', label: 'โล่' },
  { emoji: '🏥', label: 'รพ.สต.' },
  { emoji: '💊', label: 'สุขภาพ' },
  { emoji: '🦟', label: 'ยุงลาย' },
  { emoji: '🎉', label: 'ฉลอง' },
  { emoji: '👏', label: 'ปรบมือ' },
]

interface UploadedImage {
  id: string
  url: string
  name: string
  x?: number
  y?: number
  scale?: number
  rotate?: number
  brightness?: number
  contrast?: number
  saturate?: number
  borderWidth?: number
  borderColor?: string
  borderRadius?: number
  shadow?: ShadowStyle
}

interface BgLayer {
  id: string
  url: string
  name: string
  x: number
  y: number
  scale: number
  opacity: number
}

interface TextSettings {
  titleSize: number
  subtitleSize: number
  detailsSize: number
  mottoSize: number
  offsets?: Partial<Record<MovableKey, ElementOffset>>
  stickers?: StickerItem[]
  customColors?: CustomThemeColors
}

const DEFAULT_TEXT_SETTINGS: TextSettings = {
  titleSize: 26,
  subtitleSize: 18,
  detailsSize: 13.5,
  mottoSize: 15,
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
  text_settings?: Partial<TextSettings>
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
  const galleryRef = useRef<HTMLDivElement>(null)
  const dragStateRef = useRef<{
    id: string
    startX: number
    startY: number
    origX: number
    origY: number
    moved: boolean
  } | null>(null)
  const [draggingId, setDraggingId] = useState<string | null>(null)
  const [downloadingImg, setDownloadingImg] = useState(false)

  // โหมดขยับและปรับขนาดองค์ประกอบ + สติกเกอร์ตกแต่ง
  const [moveElementsMode, setMoveElementsMode] = useState(false)
  const [selectedElementKey, setSelectedElementKey] = useState<MovableKey | null>('logo')
  const [layoutOffsets, setLayoutOffsets] = useState<Partial<Record<MovableKey, ElementOffset>>>({})
  const [stickers, setStickers] = useState<StickerItem[]>([])
  const [selectedStickerId, setSelectedStickerId] = useState<string | null>(null)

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
  const [customColors, setCustomColors] = useState<CustomThemeColors>(DEFAULT_CUSTOM_COLORS)
  const [layoutStyle, setLayoutStyle] = useState<'hexagon' | 'rounded'>('hexagon')
  const [textSettings, setTextSettings] = useState<TextSettings>(DEFAULT_TEXT_SETTINGS)
  const [images, setImages] = useState<UploadedImage[]>([])
  const [bgLayers, setBgLayers] = useState<BgLayer[]>([])

  // เลือกได้หลายรูปพร้อมกัน + เก็บค่าเดิมสำหรับปุ่มยกเลิก
  const [selectedImgIds, setSelectedImgIds] = useState<string[]>([])
  const [imgSnapshots, setImgSnapshots] = useState<UploadedImage[]>([])

  const [logoUrl, setLogoUrl] = useState('')
  const [exec1Name, setExec1Name] = useState('นายจรูญ ดวงพร')
  const [exec1Title, setExec1Title] = useState('สาธารณสุขอำเภอเมืองสุรินทร์')
  const [exec1Photo, setExec1Photo] = useState('')
  const [exec2Name, setExec2Name] = useState('นางปิยนาถ เหมือนวาจา')
  const [exec2Title, setExec2Title] = useState('ผู้อำนวยการ\nโรงพยาบาลส่งเสริมสุขภาพตำบลคอโค')
  const [exec2Photo, setExec2Photo] = useState('')

  const theme: ThemePreset =
    selectedThemeId === 'custom'
      ? {
          id: 'custom',
          name: 'กำหนดเอง',
          headerBg: `linear-gradient(135deg, ${customColors.primary} 0%, ${customColors.secondary} 100%)`,
          bannerBg: customColors.bannerBg,
          ribbonBg: `linear-gradient(90deg, ${customColors.primary} 0%, ${customColors.secondary} 100%)`,
          accent: customColors.primary,
          mottoBg: customColors.mottoBg,
          mottoText: '#1e293b',
          softBg: `${customColors.primary}1a`,
        }
      : THEMES.find(t => t.id === selectedThemeId) || THEMES[0]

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
      // ignore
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

  // ลากขยับและปรับขนาดองค์ประกอบหลัก (โลโก้, หัวข้อ, ผู้บังคับบัญชา ฯลฯ)
  function getMovableStyle(key: MovableKey): React.CSSProperties {
    const off = layoutOffsets[key] || { x: 0, y: 0, scale: 1 }
    const scale = off.scale ?? 1
    const isSel = moveElementsMode && selectedElementKey === key
    return {
      transform: `translate(${off.x}px, ${off.y}px) scale(${scale})`,
      cursor: moveElementsMode ? 'move' : undefined,
      outline: moveElementsMode
        ? isSel
          ? '2px solid #f59e0b'
          : '2px dashed #0284c7'
        : undefined,
      outlineOffset: moveElementsMode ? '3px' : undefined,
      position: 'relative',
      zIndex: moveElementsMode ? (isSel ? 60 : 40) : undefined,
    }
  }

  function handleElementPointerDown(e: ReactMouseEvent, key: MovableKey) {
    if (!moveElementsMode || e.button !== 0) return
    e.preventDefault()
    e.stopPropagation()
    setSelectedElementKey(key)
    const orig = layoutOffsets[key] || { x: 0, y: 0, scale: 1 }
    const startX = e.clientX
    const startY = e.clientY

    const onMove = (me: MouseEvent) => {
      const dx = Math.round(me.clientX - startX)
      const dy = Math.round(me.clientY - startY)
      setLayoutOffsets(prev => ({
        ...prev,
        [key]: {
          ...prev[key],
          x: orig.x + dx,
          y: orig.y + dy,
          scale: prev[key]?.scale ?? orig.scale ?? 1,
        },
      }))
    }
    const onUp = () => {
      window.removeEventListener('mousemove', onMove)
      window.removeEventListener('mouseup', onUp)
    }
    window.addEventListener('mousemove', onMove)
    window.addEventListener('mouseup', onUp)
  }

  function updateElementScale(key: MovableKey, scale: number) {
    setLayoutOffsets(prev => {
      const cur = prev[key] || { x: 0, y: 0, scale: 1 }
      return {
        ...prev,
        [key]: { ...cur, scale },
      }
    })
  }

  // เพิ่ม / ลาก / ปรับแต่งสติกเกอร์ตกแต่ง
  function addSticker(emoji: string, label: string) {
    const newItem: StickerItem = {
      id: `stk-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
      emoji,
      label,
      x: 50,
      y: 50,
      size: 48,
      rotate: 0,
    }
    setStickers(prev => [...prev, newItem])
    setSelectedStickerId(newItem.id)
    setSelectedImgIds([])
    notify(`เพิ่มไอคอน "${label}" แล้ว คลิกซ้ายค้างเพื่อลากวางได้`)
  }

  function handleStickerPointerDown(e: ReactMouseEvent, item: StickerItem) {
    if (e.button !== 0) return
    e.preventDefault()
    e.stopPropagation()
    setSelectedStickerId(item.id)
    setSelectedImgIds([])
    const startX = e.clientX
    const startY = e.clientY
    const origX = item.x
    const origY = item.y

    const onMove = (me: MouseEvent) => {
      const container = canvasRef.current
      if (!container) return
      const rect = container.getBoundingClientRect()
      const dx = me.clientX - startX
      const dy = me.clientY - startY
      const nextX = Math.max(4, Math.min(96, origX + (dx / rect.width) * 100))
      const nextY = Math.max(4, Math.min(96, origY + (dy / rect.height) * 100))
      setStickers(prev =>
        prev.map(s => (s.id === item.id ? { ...s, x: Math.round(nextX), y: Math.round(nextY) } : s))
      )
    }
    const onUp = () => {
      window.removeEventListener('mousemove', onMove)
      window.removeEventListener('mouseup', onUp)
    }
    window.addEventListener('mousemove', onMove)
    window.addEventListener('mouseup', onUp)
  }

  function updateSelectedSticker(patch: Partial<StickerItem>) {
    if (!selectedStickerId) return
    setStickers(prev => prev.map(s => (s.id === selectedStickerId ? { ...s, ...patch } : s)))
  }

  async function handleDownloadImage() {
    if (!canvasRef.current) return
    const prevSelected = selectedImgIds
    const prevMoveMode = moveElementsMode
    const prevStickerId = selectedStickerId
    setSelectedImgIds([])
    setSelectedStickerId(null)
    setMoveElementsMode(false)
    setDownloadingImg(true)
    await new Promise(r => setTimeout(r, 80))
    try {
      const a4Width = 794
      const a4Height = 1123
      const canvas = await html2canvas(canvasRef.current, {
        scale: 2,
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
    setSelectedImgIds(prevSelected)
    setSelectedStickerId(prevStickerId)
    setMoveElementsMode(prevMoveMode)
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
    const baseCount = images.length
    for (let idx = 0; idx < files.length; idx++) {
      const file = files[idx]
      try {
        const dataUrl = await compressImageToDataUrl(file, 850, 0.78)
        const slot = baseCount + idx
        const col = slot % 3
        const row = Math.floor(slot / 3) % 2
        processed.push({
          id: `${Date.now()}-${Math.random().toString(36).slice(2, 9)}`,
          url: dataUrl,
          name: file.name,
          x: 20 + col * 30,
          y: 28 + row * 44,
          scale: 26,
          rotate: 0,
          brightness: 100,
          contrast: 100,
          saturate: 100,
          borderWidth: 4,
          borderColor: '#ffffff',
          borderRadius: 12,
          shadow: 'soft',
        })
      } catch {
        // skip
      }
    }
    setImages(prev => [...prev, ...processed])
    if (processed.length > 0) {
      const last = processed[processed.length - 1]
      setImgSnapshots([{ ...last }])
      setSelectedImgIds([last.id])
      setSelectedStickerId(null)
    }
    e.target.value = ''
  }

  function normalizeImage(img: UploadedImage, idx: number): Required<UploadedImage> {
    const col = idx % 3
    const row = Math.floor(idx / 3) % 2
    return {
      ...img,
      x: img.x ?? 20 + col * 30,
      y: img.y ?? 28 + row * 44,
      scale: img.scale ?? 26,
      rotate: img.rotate ?? 0,
      brightness: img.brightness ?? 100,
      contrast: img.contrast ?? 100,
      saturate: img.saturate ?? 100,
      borderWidth: img.borderWidth ?? 4,
      borderColor: img.borderColor ?? theme.accent,
      borderRadius: img.borderRadius ?? 12,
      shadow: img.shadow ?? 'soft',
    }
  }

  function openImageEditor(id: string, isMulti = false) {
    setSelectedStickerId(null)
    setSelectedImgIds(prev => {
      const next = isMulti
        ? prev.includes(id)
          ? prev.filter(x => x !== id)
          : [...prev, id]
        : [id]

      setImgSnapshots(oldSnaps => {
        const map = new Map(oldSnaps.map(s => [s.id, s]))
        if (!isMulti) map.clear()
        next.forEach(imgId => {
          if (!map.has(imgId)) {
            const idx = images.findIndex(i => i.id === imgId)
            if (idx !== -1) map.set(imgId, { ...normalizeImage(images[idx], idx) })
          }
        })
        return Array.from(map.values())
      })
      return next
    })
  }

  function handleSelectAllImages() {
    setSelectedStickerId(null)
    const allIds = images.map(i => i.id)
    setSelectedImgIds(allIds)
    setImgSnapshots(images.map((im, idx) => ({ ...normalizeImage(im, idx) })))
  }

  function updateSelectedImages(patch: Partial<UploadedImage>) {
    setImages(prev =>
      prev.map(img => (selectedImgIds.includes(img.id) ? { ...img, ...patch } : img))
    )
  }

  function moveImageLayer(direction: 'front' | 'back' | 'forward' | 'backward') {
    if (selectedImgIds.length !== 1) return
    const targetId = selectedImgIds[0]
    setImages(prev => {
      const idx = prev.findIndex(img => img.id === targetId)
      if (idx === -1) return prev
      const next = [...prev]
      const [item] = next.splice(idx, 1)

      if (direction === 'front') {
        next.push(item)
      } else if (direction === 'back') {
        next.unshift(item)
      } else if (direction === 'forward') {
        const newIdx = Math.min(next.length, idx + 1)
        next.splice(newIdx, 0, item)
      } else if (direction === 'backward') {
        const newIdx = Math.max(0, idx - 1)
        next.splice(newIdx, 0, item)
      }
      return next
    })
  }

  function handleCancelImageEdit() {
    if (imgSnapshots.length > 0) {
      const snapMap = new Map(imgSnapshots.map(s => [s.id, s]))
      setImages(prev => prev.map(img => snapMap.get(img.id) ?? img))
    }
    setImgSnapshots([])
    setSelectedImgIds([])
    notify('ยกเลิกการแก้ไขและคืนค่าเดิมแล้ว')
  }

  // เทมเพลตการจัดเรียงอัตโนมัติ 9 รูปแบบ
  function applyLayoutPreset(preset: LayoutPresetId) {
    if (images.length === 0) return
    const n = images.length

    if (preset === 'magazine') {
      setLayoutStyle('rounded')
      const subCount = Math.max(1, n - 1)
      const arranged = images.map((img, idx) => {
        if (n === 1) {
          return { ...img, x: 50, y: 50, scale: 68, rotate: 0, borderWidth: 4, borderColor: '#ffffff', borderRadius: 14, shadow: 'soft' as ShadowStyle }
        }
        if (idx === 0) {
          return { ...img, x: 50, y: 31, scale: 60, rotate: 0, borderWidth: 4, borderColor: '#ffffff', borderRadius: 14, shadow: 'soft' as ShadowStyle }
        }
        const subIdx = idx - 1
        const cols = Math.min(subCount, 4)
        const rows = Math.ceil(subCount / cols)
        const r = Math.floor(subIdx / cols)
        const c = subIdx % cols
        const itemsInRow = r === rows - 1 ? subCount - r * cols : cols
        const padX = 8
        const stepX = itemsInRow === 1 ? 0 : (100 - padX * 2) / itemsInRow
        const x = itemsInRow === 1 ? 50 : padX + stepX * (c + 0.5)
        const y = rows === 1 ? 77 : 68 + r * 20
        const scale = cols === 1 ? 38 : cols === 2 ? 32 : cols === 3 ? 25 : 20
        return { ...img, x: Math.round(x), y: Math.round(y), scale, rotate: 0, borderWidth: 4, borderColor: '#ffffff', borderRadius: 12, shadow: 'soft' as ShadowStyle }
      })
      setImages(arranged)
      notify('จัดเรียงแบบ "นิตยสาร (Magazine Hero)" แล้ว')
      return
    }

    if (preset === 'spiral') {
      setLayoutStyle('hexagon')
      const arranged = images.map((img, idx) => {
        if (idx === 0) {
          return { ...img, x: 50, y: 48, scale: n <= 3 ? 42 : 34, rotate: 0, borderWidth: 5, borderColor: '#ffffff', shadow: 'deep' as ShadowStyle }
        }
        const angle = idx * 1.18
        const radiusX = 16 + (idx / Math.max(1, n - 1)) * 22
        const radiusY = 18 + (idx / Math.max(1, n - 1)) * 23
        const x = Math.max(15, Math.min(85, 50 + Math.cos(angle) * radiusX))
        const y = Math.max(16, Math.min(84, 48 + Math.sin(angle) * radiusY))
        const scale = Math.max(19, 30 - idx * 1.4)
        return { ...img, x: Math.round(x), y: Math.round(y), scale: Math.round(scale), rotate: 0, borderWidth: 5, borderColor: '#ffffff', shadow: 'deep' as ShadowStyle }
      })
      setImages(arranged)
      notify('จัดเรียงแบบ "วนก้นหอย (Spiral)" แล้ว')
      return
    }

    if (preset === 'orbit') {
      setLayoutStyle('hexagon')
      const arranged = images.map((img, idx) => {
        if (n === 1) {
          return { ...img, x: 50, y: 50, scale: 54, rotate: 0, borderWidth: 5, borderColor: '#ffffff', shadow: 'deep' as ShadowStyle }
        }
        if (idx === 0) {
          return { ...img, x: 50, y: 50, scale: n <= 5 ? 36 : 31, rotate: 0, borderWidth: 6, borderColor: '#ffffff', shadow: 'deep' as ShadowStyle }
        }
        const ringCount = n - 1
        const angle = ((idx - 1) / ringCount) * Math.PI * 2 - Math.PI / 2
        const rx = ringCount <= 4 ? 30 : 34
        const ry = ringCount <= 4 ? 29 : 33
        const x = 50 + Math.cos(angle) * rx
        const y = 50 + Math.sin(angle) * ry
        const scale = ringCount <= 4 ? 26 : ringCount <= 6 ? 23 : 20
        return { ...img, x: Math.round(x), y: Math.round(y), scale, rotate: 0, borderWidth: 4, borderColor: '#ffffff', shadow: 'soft' as ShadowStyle }
      })
      setImages(arranged)
      notify('จัดเรียงแบบ "โฟกัสกลาง ล้อมวง (Orbit)" แล้ว')
      return
    }

    if (preset === 'polaroid') {
      setLayoutStyle('rounded')
      const cols = n === 1 ? 1 : n <= 4 ? 2 : 3
      const rows = Math.ceil(n / cols)
      const tiltPattern = [-6, 5, -4, 7, -5, 4, -7, 6]
      const arranged = images.map((img, idx) => {
        const r = Math.floor(idx / cols)
        const c = idx % cols
        const itemsInRow = r === rows - 1 ? n - r * cols : cols
        const padX = 12
        const padY = 12
        const stepX = itemsInRow === 1 ? 0 : (100 - padX * 2) / itemsInRow
        const stepY = rows === 1 ? 0 : (100 - padY * 2) / rows
        const jitterX = (idx % 2 === 0 ? -1 : 1) * 2
        const jitterY = (idx % 3 === 0 ? -1 : 1) * 2
        const x = Math.max(16, Math.min(84, (itemsInRow === 1 ? 50 : padX + stepX * (c + 0.5)) + jitterX))
        const y = Math.max(18, Math.min(82, (rows === 1 ? 50 : padY + stepY * (r + 0.5)) + jitterY))
        const scale = cols === 1 ? 52 : cols === 2 ? 36 : 29
        const rotate = tiltPattern[idx % tiltPattern.length]
        return {
          ...img,
          x: Math.round(x),
          y: Math.round(y),
          scale,
          rotate,
          borderWidth: 8,
          borderColor: '#ffffff',
          borderRadius: 6,
          shadow: 'deep' as ShadowStyle,
        }
      })
      setImages(arranged)
      notify('จัดเรียงแบบ "โพลารอยด์ (Polaroid)" พร้อมเอียงรูปเบาๆ แล้ว')
      return
    }

    if (preset === 'filmstrip') {
      setLayoutStyle('rounded')
      const arranged = images.map((img, idx) => {
        const t = n === 1 ? 0.5 : idx / (n - 1)
        const x = n === 1 ? 50 : 14 + t * 72
        const y = n === 1 ? 50 : 34 + t * 32
        const scale = n <= 3 ? 38 : n <= 5 ? 30 : 24
        return {
          ...img,
          x: Math.round(x),
          y: Math.round(y),
          scale,
          rotate: -5,
          borderWidth: 5,
          borderColor: '#ffffff',
          borderRadius: 4,
          shadow: 'deep' as ShadowStyle,
        }
      })
      setImages(arranged)
      notify('จัดเรียงแบบ "ฟิล์มสตริป (Filmstrip)" แล้ว')
      return
    }

    if (preset === 'fan') {
      setLayoutStyle('rounded')
      const mid = (n - 1) / 2
      const arranged = images.map((img, idx) => {
        const offset = idx - mid
        const norm = mid === 0 ? 0 : offset / mid
        const x = 50 + norm * 32
        const y = 52 + Math.abs(norm) * 10
        const rotate = norm * 16
        const scale = n <= 3 ? 38 : n <= 5 ? 32 : 27
        return {
          ...img,
          x: Math.round(x),
          y: Math.round(y),
          scale,
          rotate: Math.round(rotate),
          borderWidth: 6,
          borderColor: '#ffffff',
          borderRadius: 10,
          shadow: 'deep' as ShadowStyle,
        }
      })
      setImages(arranged)
      notify('จัดเรียงแบบ "พัดคลี่ (Fan)" แล้ว')
      return
    }

    if (preset === 'leftHero') {
      setLayoutStyle('rounded')
      const subCount = Math.max(1, n - 1)
      const arranged = images.map((img, idx) => {
        if (n === 1) {
          return { ...img, x: 50, y: 50, scale: 68, rotate: 0, borderWidth: 4, borderColor: '#ffffff', borderRadius: 14, shadow: 'soft' as ShadowStyle }
        }
        if (idx === 0) {
          return { ...img, x: 33, y: 50, scale: 54, rotate: 0, borderWidth: 4, borderColor: '#ffffff', borderRadius: 14, shadow: 'soft' as ShadowStyle }
        }
        const subIdx = idx - 1
        const stepY = subCount === 1 ? 0 : 72 / subCount
        const y = subCount === 1 ? 50 : 14 + stepY * (subIdx + 0.5)
        const scale = subCount <= 2 ? 31 : subCount === 3 ? 27 : 22
        return {
          ...img,
          x: 78,
          y: Math.round(y),
          scale,
          rotate: 0,
          borderWidth: 4,
          borderColor: '#ffffff',
          borderRadius: 10,
          shadow: 'soft' as ShadowStyle,
        }
      })
      setImages(arranged)
      notify('จัดเรียงแบบ "เด่นซ้าย (Left Hero)" แล้ว')
      return
    }

    if (preset === 'honeycomb') {
      setLayoutStyle('hexagon')
      const cols = n <= 2 ? n : 3
      const rows = Math.ceil(n / cols)
      const scale = n <= 2 ? 40 : n <= 5 ? 30 : 26
      const arranged = images.map((img, idx) => {
        const r = Math.floor(idx / cols)
        const c = idx % cols
        const isOddRow = r % 2 === 1
        const baseStepX = 28
        const startX = 50 - ((cols - 1) * baseStepX) / 2
        const x = Math.max(16, Math.min(84, startX + c * baseStepX + (isOddRow ? 14 : 0)))
        const stepY = rows === 1 ? 0 : 54 / Math.max(1, rows - 1)
        const y = rows === 1 ? 50 : 23 + r * stepY
        return {
          ...img,
          x: Math.round(x),
          y: Math.round(y),
          scale,
          rotate: 0,
          borderWidth: 4,
          borderColor: '#ffffff',
          shadow: 'soft' as ShadowStyle,
        }
      })
      setImages(arranged)
      notify('จัดเรียงแบบ "รังผึ้งชิด (Honeycomb)" แล้ว')
      return
    }

    handleAutoArrange()
  }

  function handleAutoArrange() {
    if (images.length === 0) return
    const n = images.length
    const cols = n === 1 ? 1 : n <= 4 ? 2 : n <= 9 ? 3 : 4
    const rows = Math.ceil(n / cols)

    const scale =
      cols === 1 ? 54 :
      cols === 2 ? (rows === 1 ? 40 : 31) :
      cols === 3 ? (rows <= 2 ? 26 : 21) : 18

    const padX = 6
    const padY = 6
    const usableW = 100 - padX * 2
    const usableH = 100 - padY * 2

    const arranged = images.map((img, idx) => {
      const r = Math.floor(idx / cols)
      const c = idx % cols
      const itemsInRow = r === rows - 1 ? n - r * cols : cols

      const colStep = itemsInRow === 1 ? 0 : usableW / itemsInRow
      const x = itemsInRow === 1 ? 50 : padX + colStep * (c + 0.5)

      const rowStep = rows === 1 ? 0 : usableH / rows
      const y = rows === 1 ? 50 : padY + rowStep * (r + 0.5)

      return {
        ...img,
        x: Math.round(x),
        y: Math.round(y),
        scale,
        rotate: 0,
      }
    })

    setImages(arranged)
    notify(`จัดเรียงรูปภาพ ${n} รูปให้ขนาดเท่ากันและสมมาตรแล้ว`)
  }

  function handleSmartArrangeKeepSize() {
    if (images.length === 0) return
    const container = galleryRef.current
    const cw = container?.clientWidth || 754
    const ch = container?.clientHeight || 470
    const isHex = layoutStyle === 'hexagon'
    const aspect = isHex ? 1.12 : 4 / 3

    const sorted = images
      .map((im, idx) => normalizeImage(im, idx))
      .sort((a, b) => b.scale - a.scale)

    const placed: Array<{ id: string; x: number; y: number; wPx: number; hPx: number }> = []
    const gap = 14

    const results = sorted.map(img => {
      const wPx = (img.scale / 100) * cw
      const hPx = wPx / aspect
      const minX = wPx / 2 + 8
      const maxX = Math.max(minX, cw - wPx / 2 - 8)
      const minY = hPx / 2 + 8
      const maxY = Math.max(minY, ch - hPx / 2 - 8)

      let bestX = cw / 2
      let bestY = ch / 2
      let bestScore = Infinity

      const stepX = Math.max(18, Math.round((maxX - minX) / 14))
      const stepY = Math.max(18, Math.round((maxY - minY) / 10))

      for (let py = minY; py <= maxY; py += stepY) {
        for (let px = minX; px <= maxX; px += stepX) {
          let overlapPenalty = 0
          for (const p of placed) {
            const dx = Math.abs(px - p.x)
            const dy = Math.abs(py - p.y)
            const reqX = (wPx + p.wPx) / 2 + gap
            const reqY = (hPx + p.hPx) / 2 + gap
            if (dx < reqX && dy < reqY) {
              overlapPenalty += (reqX - dx) * (reqY - dy) * 10
            }
          }
          const distCenter = Math.hypot(px - cw / 2, py - ch / 2) * 0.15
          const score = overlapPenalty + distCenter
          if (score < bestScore) {
            bestScore = score
            bestX = px
            bestY = py
          }
        }
      }

      placed.push({ id: img.id, x: bestX, y: bestY, wPx, hPx })
      return {
        ...img,
        x: Math.round((bestX / cw) * 100),
        y: Math.round((bestY / ch) * 100),
      }
    })

    const map = new Map(results.map(r => [r.id, r]))
    setImages(prev => prev.map(im => map.get(im.id) ?? im))
    notify('จัดวางอัตโนมัติโดยคงขนาดเดิมและไม่ให้ทับซ้อนกันแล้ว')
  }

  function handleImagePointerDown(e: ReactMouseEvent, img: Required<UploadedImage>) {
    if (e.button !== 0 || moveElementsMode) return
    e.preventDefault()
    dragStateRef.current = {
      id: img.id,
      startX: e.clientX,
      startY: e.clientY,
      origX: img.x,
      origY: img.y,
      moved: false,
    }
    setDraggingId(img.id)

    const onMouseMove = (moveEvent: MouseEvent) => {
      const ds = dragStateRef.current
      const container = galleryRef.current
      if (!ds || !container) return
      const dx = moveEvent.clientX - ds.startX
      const dy = moveEvent.clientY - ds.startY
      if (Math.hypot(dx, dy) > 4) ds.moved = true

      const rect = container.getBoundingClientRect()
      const nextX = Math.max(8, Math.min(92, ds.origX + (dx / rect.width) * 100))
      const nextY = Math.max(8, Math.min(92, ds.origY + (dy / rect.height) * 100))

      setImages(prev =>
        prev.map(item =>
          item.id === ds.id
            ? { ...item, x: Math.round(nextX), y: Math.round(nextY) }
            : item
        )
      )
    }

    const onMouseUp = (upEvent: MouseEvent) => {
      const ds = dragStateRef.current
      dragStateRef.current = null
      setDraggingId(null)
      window.removeEventListener('mousemove', onMouseMove)
      window.removeEventListener('mouseup', onMouseUp)
      if (ds && !ds.moved) {
        openImageEditor(ds.id, upEvent.shiftKey || upEvent.ctrlKey || upEvent.metaKey)
      }
    }

    window.addEventListener('mousemove', onMouseMove)
    window.addEventListener('mouseup', onMouseUp)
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
        // skip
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
    setSelectedImgIds([])
    setImgSnapshots([])
    setLayoutOffsets({})
    setStickers([])
    setSelectedStickerId(null)
    setTextSettings(DEFAULT_TEXT_SETTINGS)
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
    const mergedTextSettings = { ...DEFAULT_TEXT_SETTINGS, ...(item.text_settings || {}) }
    setTextSettings({
      titleSize: mergedTextSettings.titleSize,
      subtitleSize: mergedTextSettings.subtitleSize,
      detailsSize: mergedTextSettings.detailsSize,
      mottoSize: mergedTextSettings.mottoSize,
    })
    setLayoutOffsets(mergedTextSettings.offsets || {})
    setStickers(Array.isArray(mergedTextSettings.stickers) ? mergedTextSettings.stickers : [])
    setCustomColors(mergedTextSettings.customColors || DEFAULT_CUSTOM_COLORS)
    setSelectedStickerId(null)
    const loadedImages = Array.isArray(item.images) ? item.images.map((im, i) => normalizeImage(im, i)) : []
    setImages(loadedImages)
    setSelectedImgIds([])
    setImgSnapshots([])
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
      text_settings: {
        ...textSettings,
        offsets: layoutOffsets,
        stickers,
        customColors,
      },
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

  function getShadowFilter(shadow: ShadowStyle, isSelected: boolean): string | undefined {
    const parts: string[] = []
    if (shadow === 'soft') parts.push('drop-shadow(0px 4px 8px rgba(15,23,42,0.22))')
    if (shadow === 'deep') parts.push('drop-shadow(0px 10px 18px rgba(15,23,42,0.38))')
    if (isSelected) parts.push('drop-shadow(0px 0px 4px rgba(250,204,21,0.95))')
    return parts.length > 0 ? parts.join(' ') : undefined
  }

  function renderGallery() {
    if (images.length === 0) {
      return (
        <div
          style={{
            border: `2px dashed ${theme.accent}`,
            backgroundColor: theme.softBg,
            borderRadius: '14px',
            padding: '80px 20px',
            textAlign: 'center',
            color: theme.accent,
            height: '100%',
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            justifyContent: 'center',
            boxSizing: 'border-box',
          }}
        >
          <ImagePlus size={40} style={{ marginBottom: '10px', opacity: 0.7 }} />
          <div style={{ fontWeight: 'bold', fontSize: '15px' }}>ยังไม่ได้แนบรูปภาพกิจกรรม</div>
          <div style={{ fontSize: '12.5px', opacity: 0.85, marginTop: '4px' }}>
            อัปโหลดรูปภาพทางด้านซ้าย แล้วเลือกเทมเพลตจัดเรียงอัตโนมัติ หรือคลิกซ้ายค้างเพื่อลากวางอิสระ
          </div>
        </div>
      )
    }

    const isHex = layoutStyle === 'hexagon'
    const hexClip = 'polygon(25% 2%, 75% 2%, 98% 50%, 75% 98%, 25% 98%, 2% 50%)'

    return (
      <div
        ref={galleryRef}
        style={{
          position: 'relative',
          width: '100%',
          height: '100%',
          minHeight: '470px',
          userSelect: 'none',
        }}
      >
        {images.map((rawImg, idx) => {
          const img = normalizeImage(rawImg, idx)
          const isSelected = selectedImgIds.includes(img.id)
          const isDragging = draggingId === img.id
          const frameColor = isSelected ? '#facc15' : img.borderColor
          const framePad = isSelected ? Math.max(3, img.borderWidth) : img.borderWidth

          return (
            <div
              key={img.id}
              onMouseDown={e => handleImagePointerDown(e, img)}
              title="คลิกซ้ายค้างไว้เพื่อลากย้ายตำแหน่ง | คลิกเพื่อปรับแต่ง (Shift/Ctrl เลือกหลายรูป)"
              style={{
                position: 'absolute',
                left: `${img.x}%`,
                top: `${img.y}%`,
                width: `${img.scale}%`,
                aspectRatio: isHex ? '1.12 / 1' : '4 / 3',
                transform: `translate(-50%, -50%) rotate(${img.rotate}deg)`,
                filter: getShadowFilter(img.shadow, isSelected),
                cursor: moveElementsMode ? 'default' : isDragging ? 'grabbing' : 'grab',
                zIndex: isDragging ? 50 : isSelected ? 20 : idx + 1,
              }}
            >
              <div
                style={{
                  width: '100%',
                  height: '100%',
                  clipPath: isHex ? hexClip : undefined,
                  borderRadius: isHex ? undefined : `${img.borderRadius}px`,
                  overflow: 'hidden',
                  backgroundColor: framePad > 0 ? frameColor : 'transparent',
                  padding: `${framePad}px`,
                  boxSizing: 'border-box',
                }}
              >
                <img
                  src={img.url}
                  alt={img.name}
                  draggable={false}
                  style={{
                    width: '100%',
                    height: '100%',
                    objectFit: 'cover',
                    display: 'block',
                    pointerEvents: 'none',
                    clipPath: isHex ? hexClip : undefined,
                    borderRadius: isHex ? undefined : `${Math.max(0, img.borderRadius - framePad)}px`,
                    filter: `brightness(${img.brightness}%) contrast(${img.contrast}%) saturate(${img.saturate}%)`,
                  }}
                />
              </div>
            </div>
          )
        })}
      </div>
    )
  }

  const activeElemScale = selectedElementKey ? (layoutOffsets[selectedElementKey]?.scale ?? 1) : 1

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
          <p className="text-gray-600">ลากวางและปรับขนาดรูปภาพ/โลโก้/องค์ประกอบได้อิสระ เทมเพลต 9 แบบ ปรับโทนสีเองได้ ไอคอนหน้ายิ้ม (PDPA) โหลด PNG ขนาด A4</p>
        </div>
        <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
          <button
            type="button"
            onClick={() => {
              setMoveElementsMode(v => !v)
              setSelectedImgIds([])
              setSelectedStickerId(null)
            }}
            className="btn"
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: '6px',
              backgroundColor: moveElementsMode ? '#0284c7' : '#f1f5f9',
              border: moveElementsMode ? '1px solid #0284c7' : '1px solid #cbd5e1',
              color: moveElementsMode ? '#ffffff' : '#0f172a',
              fontWeight: 'bold',
            }}
          >
            <Move size={17} /> {moveElementsMode ? 'กำลังขยับ/ปรับขนาด (กดเพื่อเสร็จ)' : 'ขยับองค์ประกอบ'}
          </button>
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

      {moveElementsMode && (
        <div
          className="no-print"
          style={{
            backgroundColor: '#e0f2fe',
            border: '1px solid #38bdf8',
            color: '#0c4a6e',
            padding: '12px 16px',
            borderRadius: '10px',
            fontSize: '13.5px',
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            gap: '14px',
            flexWrap: 'wrap',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: '12px', flexWrap: 'wrap' }}>
            <span>
              <strong>โหมดขยับ & ปรับขนาด:</strong> คลิกเลือกกรอบเส้นประเพื่อลากย้าย
            </span>
            {selectedElementKey && (
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px', backgroundColor: '#ffffff', padding: '5px 12px', borderRadius: '8px', border: '1px solid #7dd3fc' }}>
                <span style={{ fontSize: '12.5px', fontWeight: 'bold', color: '#0369a1' }}>
                  ขนาด "{MOVABLE_LABELS[selectedElementKey]}": {Math.round(activeElemScale * 100)}%
                </span>
                <input
                  type="range"
                  min={50}
                  max={180}
                  value={Math.round(activeElemScale * 100)}
                  onChange={e => updateElementScale(selectedElementKey, Number(e.target.value) / 100)}
                  style={{ width: '130px', cursor: 'pointer' }}
                />
                <button
                  type="button"
                  onClick={() => updateElementScale(selectedElementKey, 1)}
                  style={{ fontSize: '11px', padding: '2px 7px', borderRadius: '5px', border: '1px solid #cbd5e1', backgroundColor: '#f8fafc', cursor: 'pointer' }}
                >
                  100%
                </button>
              </div>
            )}
          </div>
          <button
            type="button"
            onClick={() => { setLayoutOffsets({}); notify('รีเซ็ตตำแหน่งและขนาดองค์ประกอบทั้งหมดกลับค่าเริ่มต้นแล้ว') }}
            style={{ padding: '6px 12px', borderRadius: '6px', border: '1px solid #0284c7', backgroundColor: '#fff', color: '#0284c7', fontSize: '12px', fontWeight: 'bold', cursor: 'pointer', display: 'flex', alignItems: 'center', gap: '4px' }}
          >
            <RotateCcw size={13} /> รีเซ็ตทั้งหมด
          </button>
        </div>
      )}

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
      <div style={{ display: 'grid', gridTemplateColumns: 'minmax(330px, 390px) 1fr', gap: '20px', alignItems: 'start', overflowX: 'auto' }}>
        {/* ซ้าย: ฟอร์มแก้ไข */}
        <div className="no-print" style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
          {/* เนื้อหาและดีไซน์ */}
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
                <button
                  type="button"
                  onClick={() => setSelectedThemeId('custom')}
                  style={{
                    gridColumn: 'span 2',
                    padding: '7px 8px',
                    borderRadius: '8px',
                    border: selectedThemeId === 'custom' ? `2px solid ${customColors.primary}` : '1px solid #cbd5e1',
                    backgroundColor: selectedThemeId === 'custom' ? `${customColors.primary}1a` : '#fff',
                    cursor: 'pointer',
                    fontSize: '12px',
                    fontWeight: 'bold',
                    color: selectedThemeId === 'custom' ? customColors.primary : '#334155',
                  }}
                >
                  🎨 กำหนดโทนสีเอง (Custom)
                </button>
              </div>

              {selectedThemeId === 'custom' && (
                <div
                  style={{
                    display: 'grid',
                    gridTemplateColumns: '1fr 1fr',
                    gap: '8px',
                    marginTop: '8px',
                    padding: '10px',
                    backgroundColor: '#f8fafc',
                    borderRadius: '8px',
                    border: '1px solid #e2e8f0',
                    fontSize: '11.5px',
                  }}
                >
                  <label style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', cursor: 'pointer' }}>
                    สีหลัก
                    <input
                      type="color"
                      value={customColors.primary}
                      onChange={e => setCustomColors(c => ({ ...c, primary: e.target.value }))}
                      style={{ width: '28px', height: '24px', border: 'none', padding: 0, background: 'none', cursor: 'pointer' }}
                    />
                  </label>
                  <label style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', cursor: 'pointer' }}>
                    สีรอง (ไล่เฉด)
                    <input
                      type="color"
                      value={customColors.secondary}
                      onChange={e => setCustomColors(c => ({ ...c, secondary: e.target.value }))}
                      style={{ width: '28px', height: '24px', border: 'none', padding: 0, background: 'none', cursor: 'pointer' }}
                    />
                  </label>
                  <label style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', cursor: 'pointer' }}>
                    พื้นแบนเนอร์
                    <input
                      type="color"
                      value={customColors.bannerBg}
                      onChange={e => setCustomColors(c => ({ ...c, bannerBg: e.target.value }))}
                      style={{ width: '28px', height: '24px', border: 'none', padding: 0, background: 'none', cursor: 'pointer' }}
                    />
                  </label>
                  <label style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', cursor: 'pointer' }}>
                    ป้ายคติพจน์
                    <input
                      type="color"
                      value={customColors.mottoBg}
                      onChange={e => setCustomColors(c => ({ ...c, mottoBg: e.target.value }))}
                      style={{ width: '28px', height: '24px', border: 'none', padding: 0, background: 'none', cursor: 'pointer' }}
                    />
                  </label>
                </div>
              )}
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

            <input type="text" value={badgeText} onChange={e => setBadgeText(e.target.value)} placeholder="ป้ายกำกับ (เช่น ประชาสัมพันธ์)" style={{ width: '100%', padding: '8px 10px', borderRadius: '8px', border: '1px solid #cbd5e1', fontSize: '13px', boxSizing: 'border-box' }} />
            <input type="text" value={title} onChange={e => setTitle(e.target.value)} placeholder="หัวข้อเรื่องกิจกรรม *" style={{ width: '100%', padding: '8px 10px', borderRadius: '8px', border: '1px solid #cbd5e1', fontSize: '13px', boxSizing: 'border-box' }} />
            <input type="text" value={subtitle} onChange={e => setSubtitle(e.target.value)} placeholder="คำโปรยรอง" style={{ width: '100%', padding: '8px 10px', borderRadius: '8px', border: '1px solid #cbd5e1', fontSize: '13px', boxSizing: 'border-box' }} />
            <input type="text" value={eventDate} onChange={e => setEventDate(e.target.value)} placeholder="วันที่จัดกิจกรรม" style={{ width: '100%', padding: '8px 10px', borderRadius: '8px', border: '1px solid #cbd5e1', fontSize: '13px', boxSizing: 'border-box' }} />
            <textarea rows={4} value={details} onChange={e => setDetails(e.target.value)} placeholder="รายละเอียดกิจกรรม" style={{ width: '100%', padding: '8px 10px', borderRadius: '8px', border: '1px solid #cbd5e1', fontSize: '13px', boxSizing: 'border-box', resize: 'vertical', lineHeight: 1.5 }} />
            <input type="text" value={motto} onChange={e => setMotto(e.target.value)} placeholder="คติพจน์" style={{ width: '100%', padding: '8px 10px', borderRadius: '8px', border: '1px solid #cbd5e1', fontSize: '13px', boxSizing: 'border-box' }} />
            <input type="text" value={footerNote} onChange={e => setFooterNote(e.target.value)} placeholder="ข้อมูลติดต่อส่วนท้าย" style={{ width: '100%', padding: '8px 10px', borderRadius: '8px', border: '1px solid #cbd5e1', fontSize: '12.5px', boxSizing: 'border-box' }} />
          </div>

          {/* ไอคอน / สติกเกอร์ตกแต่ง */}
          <div style={{ backgroundColor: '#fff', border: '1px solid #cbd5e1', borderRadius: '14px', padding: '18px', display: 'flex', flexDirection: 'column', gap: '10px' }}>
            <h2 style={{ fontSize: '15px', fontWeight: 'bold', margin: 0, display: 'flex', alignItems: 'center', gap: '8px' }}>
              <Sticker size={17} color={theme.accent} /> ไอคอน / สติกเกอร์ตกแต่ง ({stickers.length})
            </h2>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: '6px' }}>
              {STICKER_PRESETS.map(s => (
                <button
                  key={s.label}
                  type="button"
                  onClick={() => addSticker(s.emoji, s.label)}
                  style={{
                    padding: '6px 4px',
                    borderRadius: '8px',
                    border: '1px solid #cbd5e1',
                    backgroundColor: '#f8fafc',
                    cursor: 'pointer',
                    display: 'flex',
                    flexDirection: 'column',
                    alignItems: 'center',
                    gap: '2px',
                    fontSize: '10.5px',
                  }}
                >
                  <span style={{ fontSize: '20px', lineHeight: 1.2 }}>{s.emoji}</span>
                  <span>{s.label}</span>
                </button>
              ))}
            </div>
            {stickers.length > 0 && (
              <div style={{ fontSize: '11.5px', color: '#64748b' }}>
                * คลิกที่ไอคอนบนกระดาษ A4 เพื่อลากย้าย ปรับขนาด หมุน หรือลบ
              </div>
            )}
          </div>

          {/* รูปภาพกิจกรรม */}
          <div style={{ backgroundColor: '#fff', border: '1px solid #cbd5e1', borderRadius: '14px', padding: '18px', display: 'flex', flexDirection: 'column', gap: '10px' }}>
            <h2 style={{ fontSize: '15px', fontWeight: 'bold', margin: 0, display: 'flex', alignItems: 'center', gap: '8px' }}>
              <SlidersHorizontal size={17} color={theme.accent} /> รูปภาพกิจกรรม ({images.length} รูป)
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
              <ImagePlus size={18} /> เพิ่มรูปภาพกิจกรรม (เลือกได้หลายรูป)
              <input type="file" accept="image/*" multiple onChange={handleActivityImagesUpload} style={{ display: 'none' }} />
            </label>

            {images.length > 0 && (
              <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                <button
                  type="button"
                  onClick={handleSmartArrangeKeepSize}
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    gap: '6px',
                    padding: '9px 10px',
                    borderRadius: '8px',
                    border: 'none',
                    backgroundColor: theme.accent,
                    color: '#ffffff',
                    fontSize: '12.5px',
                    fontWeight: 'bold',
                    cursor: 'pointer',
                  }}
                >
                  <Wand2 size={15} /> จัดวางอัตโนมัติ (คงขนาดเดิม / ไม่ซ้อนทับ)
                </button>

                <div style={{ backgroundColor: '#f8fafc', border: '1px solid #e2e8f0', borderRadius: '10px', padding: '10px', display: 'flex', flexDirection: 'column', gap: '6px' }}>
                  <div style={{ fontSize: '11.5px', fontWeight: 'bold', color: '#334155' }}>
                    เลือกเทมเพลตจัดเรียงอัตโนมัติ (ปรับทรง & ขนาดให้ทันที):
                  </div>
                  <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '6px' }}>
                    {([
                      { id: 'magazine', label: 'นิตยสาร', Icon: Newspaper },
                      { id: 'leftHero', label: 'เด่นซ้าย', Icon: Columns2 },
                      { id: 'spiral', label: 'วนก้นหอย', Icon: Disc3 },
                      { id: 'orbit', label: 'โฟกัสกลาง', Icon: Orbit },
                      { id: 'polaroid', label: 'โพลารอยด์', Icon: Images },
                      { id: 'fan', label: 'พัดคลี่', Icon: GalleryHorizontal },
                      { id: 'filmstrip', label: 'ฟิล์มสตริป', Icon: Film },
                      { id: 'honeycomb', label: 'รังผึ้งชิด', Icon: Hexagon },
                    ] as const).map(({ id, label, Icon }) => (
                      <button
                        key={id}
                        type="button"
                        onClick={() => applyLayoutPreset(id)}
                        style={{
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'center',
                          gap: '5px',
                          padding: '7px 6px',
                          borderRadius: '7px',
                          border: `1px solid ${theme.accent}`,
                          backgroundColor: '#ffffff',
                          color: theme.accent,
                          fontSize: '12px',
                          fontWeight: 'bold',
                          cursor: 'pointer',
                        }}
                      >
                        <Icon size={14} /> {label}
                      </button>
                    ))}
                  </div>
                  <button
                    type="button"
                    onClick={() => applyLayoutPreset('grid')}
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      gap: '5px',
                      padding: '7px 6px',
                      borderRadius: '7px',
                      border: `1px solid ${theme.accent}`,
                      backgroundColor: theme.softBg,
                      color: theme.accent,
                      fontSize: '12px',
                      fontWeight: 'bold',
                      cursor: 'pointer',
                    }}
                  >
                    <Grid3X3 size={14} /> สมมาตร (ขนาดเท่ากัน & เว้นช่องไฟเป๊ะ)
                  </button>
                </div>

                {images.length > 1 && (
                  <button
                    type="button"
                    onClick={handleSelectAllImages}
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      gap: '6px',
                      padding: '7px 10px',
                      borderRadius: '8px',
                      border: `1px solid ${theme.accent}`,
                      backgroundColor: '#ffffff',
                      color: theme.accent,
                      fontSize: '12px',
                      fontWeight: 'bold',
                      cursor: 'pointer',
                    }}
                  >
                    <CheckSquare size={14} /> เลือกทั้งหมด ({images.length} รูป) เพื่อปรับพร้อมกัน
                  </button>
                )}
              </div>
            )}

            {images.map((rawImg, idx) => {
              const isSelected = selectedImgIds.includes(rawImg.id)
              return (
                <div
                  key={rawImg.id}
                  style={{
                    border: isSelected ? `2px solid ${theme.accent}` : '1px solid #e2e8f0',
                    backgroundColor: isSelected ? theme.softBg : '#f8fafc',
                    borderRadius: '10px',
                    padding: '8px 10px',
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                    gap: '8px',
                    fontSize: '12px',
                  }}
                >
                  <div style={{ display: 'flex', alignItems: 'center', gap: '8px', minWidth: 0 }}>
                    <input
                      type="checkbox"
                      checked={isSelected}
                      onChange={() => openImageEditor(rawImg.id, true)}
                      title="ติ๊กเพื่อเลือกปรับแต่งพร้อมกันหลายรูป"
                      style={{ cursor: 'pointer', width: '15px', height: '15px', flexShrink: 0 }}
                    />
                    <img src={rawImg.url} alt="" style={{ width: '34px', height: '34px', borderRadius: '6px', objectFit: 'cover', flexShrink: 0 }} />
                    <strong style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                      #{idx + 1}: {rawImg.name}
                    </strong>
                  </div>
                  <div style={{ display: 'flex', gap: '4px', flexShrink: 0 }}>
                    <button
                      type="button"
                      onClick={() => openImageEditor(rawImg.id, false)}
                      style={{ background: isSelected ? theme.accent : '#fff', color: isSelected ? '#fff' : theme.accent, border: `1px solid ${theme.accent}`, borderRadius: '6px', padding: '4px 8px', cursor: 'pointer', fontSize: '11.5px', fontWeight: 'bold' }}
                    >
                      ปรับแต่ง
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setImages(prev => prev.filter(i => i.id !== rawImg.id))
                        setSelectedImgIds(prev => prev.filter(id => id !== rawImg.id))
                        setImgSnapshots(prev => prev.filter(s => s.id !== rawImg.id))
                      }}
                      style={{ background: '#fef2f2', color: '#dc2626', border: '1px solid #fecaca', borderRadius: '6px', padding: '4px 6px', cursor: 'pointer' }}
                    >
                      <Trash2 size={13} />
                    </button>
                  </div>
                </div>
              )
            })}
          </div>

          {/* ปรับขนาดตัวอักษร */}
          <div style={{ backgroundColor: '#fff', border: '1px solid #cbd5e1', borderRadius: '14px', padding: '18px', display: 'flex', flexDirection: 'column', gap: '10px' }}>
            <h2 style={{ fontSize: '15px', fontWeight: 'bold', margin: 0, display: 'flex', alignItems: 'center', gap: '8px' }}>
              <Type size={17} color={theme.accent} /> ปรับขนาดตัวอักษร
            </h2>
            <label style={{ fontSize: '12px' }}>
              หัวข้อหลัก: <strong>{textSettings.titleSize}px</strong>
              <input type="range" min={18} max={42} value={textSettings.titleSize} onChange={e => setTextSettings(s => ({ ...s, titleSize: Number(e.target.value) }))} style={{ width: '100%' }} />
            </label>
            <label style={{ fontSize: '12px' }}>
              คำโปรยรอง: <strong>{textSettings.subtitleSize}px</strong>
              <input type="range" min={12} max={28} value={textSettings.subtitleSize} onChange={e => setTextSettings(s => ({ ...s, subtitleSize: Number(e.target.value) }))} style={{ width: '100%' }} />
            </label>
            <label style={{ fontSize: '12px' }}>
              รายละเอียดกิจกรรม: <strong>{textSettings.detailsSize}px</strong>
              <input type="range" min={11} max={22} step={0.5} value={textSettings.detailsSize} onChange={e => setTextSettings(s => ({ ...s, detailsSize: Number(e.target.value) }))} style={{ width: '100%' }} />
            </label>
            <label style={{ fontSize: '12px' }}>
              คติพจน์: <strong>{textSettings.mottoSize}px</strong>
              <input type="range" min={12} max={24} value={textSettings.mottoSize} onChange={e => setTextSettings(s => ({ ...s, mottoSize: Number(e.target.value) }))} style={{ width: '100%' }} />
            </label>
          </div>

          {/* โลโก้และผู้บังคับบัญชา */}
          <div style={{ backgroundColor: '#fff', border: '1px solid #cbd5e1', borderRadius: '14px', padding: '18px', display: 'flex', flexDirection: 'column', gap: '12px' }}>
            <h2 style={{ fontSize: '15px', fontWeight: 'bold', margin: 0, display: 'flex', alignItems: 'center', gap: '8px' }}>
              <UserCog size={17} color={theme.accent} /> โลโก้และผู้บังคับบัญชา (เปลี่ยนได้)
            </h2>

            {savedList.length > 0 && (
              <button
                type="button"
                onClick={() => handleLoadExecFromHistory(savedList[0])}
                style={{ padding: '8px 10px', borderRadius: '8px', border: `1px solid ${theme.accent}`, backgroundColor: theme.softBg, color: theme.accent, fontSize: '12.5px', fontWeight: 'bold', cursor: 'pointer' }}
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
              <input type="text" value={exec1Name} onChange={e => { setExec1Name(e.target.value); cacheExecDefaults({ exec1Name: e.target.value }) }} placeholder="ชื่อ-สกุล" style={{ width: '100%', padding: '7px 9px', borderRadius: '6px', border: '1px solid #cbd5e1', fontSize: '12.5px', boxSizing: 'border-box' }} />
              <input type="text" value={exec1Title} onChange={e => { setExec1Title(e.target.value); cacheExecDefaults({ exec1Title: e.target.value }) }} placeholder="ตำแหน่ง" style={{ width: '100%', padding: '7px 9px', borderRadius: '6px', border: '1px solid #cbd5e1', fontSize: '12.5px', boxSizing: 'border-box' }} />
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
              <input type="text" value={exec2Name} onChange={e => { setExec2Name(e.target.value); cacheExecDefaults({ exec2Name: e.target.value }) }} placeholder="ชื่อ-สกุล" style={{ width: '100%', padding: '7px 9px', borderRadius: '6px', border: '1px solid #cbd5e1', fontSize: '12.5px', boxSizing: 'border-box' }} />
              <textarea rows={2} value={exec2Title} onChange={e => { setExec2Title(e.target.value); cacheExecDefaults({ exec2Title: e.target.value }) }} placeholder="ตำแหน่ง" style={{ width: '100%', padding: '7px 9px', borderRadius: '6px', border: '1px solid #cbd5e1', fontSize: '12.5px', boxSizing: 'border-box', resize: 'vertical' }} />
            </div>
          </div>

          {/* ภาพพื้นหลังหลายไฟล์ */}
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
              <div key={layer.id} style={{ border: '1px solid #e2e8f0', borderRadius: '10px', padding: '10px', backgroundColor: '#f8fafc', display: 'flex', flexDirection: 'column', gap: '6px', fontSize: '12px' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <strong style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', maxWidth: '220px' }}>
                    พื้นหลัง #{idx + 1}: {layer.name}
                  </strong>
                  <button type="button" onClick={() => setBgLayers(prev => prev.filter(l => l.id !== layer.id))} style={{ background: '#fef2f2', color: '#dc2626', border: '1px solid #fecaca', borderRadius: '6px', padding: '3px 7px', cursor: 'pointer' }}>
                    <Trash2 size={13} />
                  </button>
                </div>
                <label>แนวนอน (X): {layer.x}%<input type="range" min={0} max={100} value={layer.x} onChange={e => updateBgLayer(layer.id, { x: Number(e.target.value) })} style={{ width: '100%' }} /></label>
                <label>แนวตั้ง (Y): {layer.y}%<input type="range" min={0} max={100} value={layer.y} onChange={e => updateBgLayer(layer.id, { y: Number(e.target.value) })} style={{ width: '100%' }} /></label>
                <label>ขนาด: {layer.scale}%<input type="range" min={20} max={220} value={layer.scale} onChange={e => updateBgLayer(layer.id, { scale: Number(e.target.value) })} style={{ width: '100%' }} /></label>
                <label>ความชัด (Opacity): {Math.round(layer.opacity * 100)}%<input type="range" min={5} max={100} value={Math.round(layer.opacity * 100)} onChange={e => updateBgLayer(layer.id, { opacity: Number(e.target.value) / 100 })} style={{ width: '100%' }} /></label>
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
            width: '794px',
            minHeight: '1123px',
            aspectRatio: '210 / 297',
            margin: '0 auto',
            position: 'relative',
          }}
        >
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

          {/* สติกเกอร์ตกแต่งบนกระดาษ A4 */}
          {stickers.map(stk => {
            const isSel = selectedStickerId === stk.id
            return (
              <div
                key={stk.id}
                onMouseDown={e => handleStickerPointerDown(e, stk)}
                title="คลิกซ้ายค้างเพื่อลากวาง | คลิกเพื่อปรับขนาดหรือลบ"
                style={{
                  position: 'absolute',
                  left: `${stk.x}%`,
                  top: `${stk.y}%`,
                  transform: `translate(-50%, -50%) rotate(${stk.rotate}deg)`,
                  fontSize: `${stk.size}px`,
                  lineHeight: 1,
                  cursor: 'grab',
                  userSelect: 'none',
                  zIndex: isSel ? 90 : 80,
                  outline: isSel ? '2px dashed #facc15' : undefined,
                  borderRadius: '8px',
                  padding: '2px',
                  filter: 'drop-shadow(0 2px 4px rgba(0,0,0,0.18))',
                }}
              >
                {stk.emoji}
              </div>
            )
          })}

          <div style={{ position: 'relative', zIndex: 1, display: 'flex', flexDirection: 'column', flex: 1 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'stretch', background: theme.headerBg, color: '#fff', padding: '14px 20px', gap: '12px' }}>
              <div
                onMouseDown={e => handleElementPointerDown(e, 'logo')}
                style={{
                  width: '88px',
                  height: '88px',
                  borderRadius: '50%',
                  backgroundColor: '#ffffff',
                  padding: '4px',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  flexShrink: 0,
                  boxShadow: '0 4px 10px rgba(0,0,0,0.2)',
                  ...getMovableStyle('logo'),
                }}
              >
                {logoUrl ? (
                  <img src={logoUrl} alt="logo" style={{ width: '100%', height: '100%', objectFit: 'contain', borderRadius: '50%', pointerEvents: 'none' }} />
                ) : (
                  <div style={{ fontSize: '10px', textAlign: 'center', color: '#0369a1', fontWeight: 'bold', lineHeight: 1.2 }}>
                    กระทรวง<br />สาธารณสุข
                  </div>
                )}
              </div>

              <div
                onMouseDown={e => handleElementPointerDown(e, 'headerText')}
                style={{
                  flex: 1,
                  display: 'flex',
                  flexDirection: 'column',
                  justifyContent: 'center',
                  textAlign: 'center',
                  ...getMovableStyle('headerText'),
                }}
              >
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

              <div
                onMouseDown={e => handleElementPointerDown(e, 'exec1')}
                style={{
                  width: '132px',
                  backgroundColor: '#ffffff',
                  color: '#0f172a',
                  borderRadius: '12px',
                  padding: '6px',
                  textAlign: 'center',
                  flexShrink: 0,
                  boxShadow: '0 4px 10px rgba(0,0,0,0.18)',
                  display: 'flex',
                  flexDirection: 'column',
                  alignItems: 'center',
                  justifyContent: 'center',
                  ...getMovableStyle('exec1'),
                }}
              >
                <div style={{ width: '66px', height: '74px', borderRadius: '8px', overflow: 'hidden', backgroundColor: '#e2e8f0', marginBottom: '4px' }}>
                  {exec1Photo ? <img src={exec1Photo} alt="exec1" style={{ width: '100%', height: '100%', objectFit: 'cover', objectPosition: 'top', pointerEvents: 'none' }} /> : null}
                </div>
                <div style={{ fontSize: '10.5px', fontWeight: '800', lineHeight: 1.2 }}>{exec1Name}</div>
                <div style={{ fontSize: '9px', color: '#334155', lineHeight: 1.2 }}>{exec1Title}</div>
              </div>
            </div>

            <div style={{ backgroundColor: 'rgba(248,250,252,0.85)', padding: '8px 20px', display: 'flex', justifyContent: 'center' }}>
              <div
                onMouseDown={e => handleElementPointerDown(e, 'ribbon')}
                style={{
                  background: theme.ribbonBg,
                  color: '#ffffff',
                  padding: '6px 34px',
                  borderRadius: '999px',
                  fontSize: '20px',
                  fontWeight: '800',
                  boxShadow: '0 4px 10px rgba(0,0,0,0.15)',
                  letterSpacing: '0.5px',
                  ...getMovableStyle('ribbon'),
                }}
              >
                โรงพยาบาลส่งเสริมสุขภาพตำบลคอโค
              </div>
            </div>

            <div style={{ display: 'flex', alignItems: 'center', gap: '14px', padding: '6px 20px 10px 20px' }}>
              <div
                onMouseDown={e => handleElementPointerDown(e, 'banner')}
                style={{
                  flex: 1,
                  background: theme.bannerBg,
                  color: '#ffffff',
                  padding: '18px 24px',
                  borderRadius: '14px',
                  boxShadow: '0 6px 14px rgba(15,23,42,0.2)',
                  ...getMovableStyle('banner'),
                }}
              >
                <div style={{ fontSize: `${textSettings.titleSize}px`, fontWeight: '900', color: '#fb923c', textShadow: '0 2px 4px rgba(0,0,0,0.4)', lineHeight: 1.2 }}>
                  {title || 'หัวข้อกิจกรรมประชาสัมพันธ์'}
                </div>
                {subtitle && (
                  <div style={{ fontSize: `${textSettings.subtitleSize}px`, fontWeight: '700', color: '#fde047', marginTop: '4px' }}>
                    {subtitle}
                  </div>
                )}
              </div>

              <div
                onMouseDown={e => handleElementPointerDown(e, 'exec2')}
                style={{
                  width: '132px',
                  backgroundColor: '#ffffff',
                  color: '#0f172a',
                  border: `2px solid ${theme.softBg}`,
                  borderRadius: '12px',
                  padding: '6px',
                  textAlign: 'center',
                  flexShrink: 0,
                  boxShadow: '0 4px 10px rgba(0,0,0,0.08)',
                  display: 'flex',
                  flexDirection: 'column',
                  alignItems: 'center',
                  ...getMovableStyle('exec2'),
                }}
              >
                <div style={{ width: '66px', height: '74px', borderRadius: '8px', overflow: 'hidden', backgroundColor: '#e2e8f0', marginBottom: '4px' }}>
                  {exec2Photo ? <img src={exec2Photo} alt="exec2" style={{ width: '100%', height: '100%', objectFit: 'cover', objectPosition: 'top', pointerEvents: 'none' }} /> : null}
                </div>
                <div style={{ fontSize: '10.5px', fontWeight: '800', lineHeight: 1.2 }}>{exec2Name}</div>
                <div style={{ fontSize: '9px', color: '#334155', lineHeight: 1.2, whiteSpace: 'pre-line' }}>{exec2Title}</div>
              </div>
            </div>

            <div style={{ padding: '6px 20px', flex: 1 }}>
              {renderGallery()}
            </div>

            <div style={{ padding: '12px 24px 8px 24px', display: 'flex', flexDirection: 'column', gap: '8px' }}>
              <div
                onMouseDown={e => handleElementPointerDown(e, 'details')}
                style={{
                  backgroundColor: 'rgba(241,245,249,0.92)',
                  borderLeft: `6px solid ${theme.accent}`,
                  borderRadius: '0 14px 14px 0',
                  padding: '14px 18px',
                  fontSize: `${textSettings.detailsSize}px`,
                  lineHeight: 1.65,
                  color: '#0f172a',
                  ...getMovableStyle('details'),
                }}
              >
                {eventDate && <div style={{ fontWeight: '800', fontSize: `${textSettings.detailsSize + 1}px`, marginBottom: '4px', color: theme.accent }}>{eventDate}</div>}
                <div style={{ whiteSpace: 'pre-wrap' }}>{details}</div>
              </div>

              {motto && (
                <div style={{ display: 'flex', justifyContent: 'center' }}>
                  <span
                    onMouseDown={e => handleElementPointerDown(e, 'motto')}
                    style={{
                      backgroundColor: theme.mottoBg,
                      color: theme.mottoText,
                      padding: '4px 26px',
                      borderRadius: '999px',
                      fontSize: `${textSettings.mottoSize}px`,
                      fontWeight: '800',
                      boxShadow: '0 2px 6px rgba(0,0,0,0.12)',
                      ...getMovableStyle('motto'),
                    }}
                  >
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

      {/* ป๊อปอัปปรับแต่งสติกเกอร์ที่เลือก */}
      {selectedStickerId && (() => {
        const stk = stickers.find(s => s.id === selectedStickerId)
        if (!stk) return null
        return (
          <div
            className="no-print"
            style={{
              position: 'fixed',
              right: '24px',
              bottom: '24px',
              width: '280px',
              backgroundColor: '#ffffff',
              border: `2px solid ${theme.accent}`,
              borderRadius: '14px',
              padding: '14px',
              boxShadow: '0 14px 36px rgba(15,23,42,0.28)',
              zIndex: 1000,
              display: 'flex',
              flexDirection: 'column',
              gap: '9px',
              fontSize: '12.5px',
            }}
          >
            <strong style={{ color: theme.accent }}>ปรับแต่งไอคอน {stk.emoji} {stk.label}</strong>
            <label>ขนาด: <strong>{stk.size}px</strong>
              <input type="range" min={20} max={140} value={stk.size} onChange={e => updateSelectedSticker({ size: Number(e.target.value) })} style={{ width: '100%' }} />
            </label>
            <label>มุมเอียง: <strong>{stk.rotate}°</strong>
              <input type="range" min={-180} max={180} value={stk.rotate} onChange={e => updateSelectedSticker({ rotate: Number(e.target.value) })} style={{ width: '100%' }} />
            </label>
            <div style={{ display: 'flex', gap: '6px', marginTop: '4px' }}>
              <button
                type="button"
                onClick={() => {
                  setStickers(prev => prev.filter(s => s.id !== stk.id))
                  setSelectedStickerId(null)
                }}
                style={{ flex: 1, padding: '7px', borderRadius: '8px', border: '1px solid #fecaca', backgroundColor: '#fef2f2', color: '#dc2626', fontSize: '12px', fontWeight: 'bold', cursor: 'pointer' }}
              >
                ลบไอคอน
              </button>
              <button
                type="button"
                onClick={() => setSelectedStickerId(null)}
                style={{ flex: 1, padding: '7px', borderRadius: '8px', border: 'none', backgroundColor: '#059669', color: '#fff', fontSize: '12px', fontWeight: 'bold', cursor: 'pointer' }}
              >
                เสร็จสิ้น
              </button>
            </div>
          </div>
        )
      })()}

      {/* ป๊อปอัปปรับแต่งรูปภาพที่เลือก */}
      {selectedImgIds.length > 0 && (() => {
        const firstIdx = images.findIndex(i => i.id === selectedImgIds[0])
        if (firstIdx === -1) return null
        const sample = normalizeImage(images[firstIdx], firstIdx)
        const isMulti = selectedImgIds.length > 1
        const presetColors = [
          { label: 'ขาว', value: '#ffffff' },
          { label: 'ธีม', value: theme.accent },
          { label: 'ทอง', value: '#facc15' },
          { label: 'เข้ม', value: '#1e293b' },
        ]
        return (
          <div
            className="no-print"
            style={{
              position: 'fixed',
              right: '24px',
              bottom: '24px',
              width: '325px',
              maxHeight: '85vh',
              overflowY: 'auto',
              backgroundColor: '#ffffff',
              border: `2px solid ${theme.accent}`,
              borderRadius: '14px',
              padding: '14px',
              boxShadow: '0 14px 36px rgba(15,23,42,0.28)',
              zIndex: 1000,
              display: 'flex',
              flexDirection: 'column',
              gap: '9px',
              fontSize: '12.5px',
            }}
          >
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <strong style={{ color: theme.accent }}>
                {isMulti
                  ? `ปรับแต่งพร้อมกัน (${selectedImgIds.length} รูป)`
                  : `ปรับแต่งรูปที่ #${firstIdx + 1}`}
              </strong>
              <button
                type="button"
                onClick={() => updateSelectedImages({ brightness: 100, contrast: 100, saturate: 100, rotate: 0 })}
                style={{ fontSize: '11px', padding: '3px 7px', borderRadius: '6px', border: '1px solid #cbd5e1', background: '#f8fafc', cursor: 'pointer', display: 'flex', alignItems: 'center', gap: '4px' }}
              >
                <RotateCcw size={12} /> รีเซ็ตสี/มุม
              </button>
            </div>

            {!isMulti && (
              <>
                <label>แนวนอน (X): {sample.x}%
                  <input type="range" min={0} max={100} value={sample.x} onChange={e => updateSelectedImages({ x: Number(e.target.value) })} style={{ width: '100%' }} />
                </label>
                <label>แนวตั้ง (Y): {sample.y}%
                  <input type="range" min={0} max={100} value={sample.y} onChange={e => updateSelectedImages({ y: Number(e.target.value) })} style={{ width: '100%' }} />
                </label>
              </>
            )}

            <label>ขนาด{isMulti ? ' (ทุกรูปที่เลือก)' : ''}: {sample.scale}%
              <input type="range" min={15} max={100} value={sample.scale} onChange={e => updateSelectedImages({ scale: Number(e.target.value) })} style={{ width: '100%' }} />
            </label>

            <label>มุมเอียง (Rotate): <strong>{sample.rotate}°</strong>
              <input type="range" min={-45} max={45} value={sample.rotate} onChange={e => updateSelectedImages({ rotate: Number(e.target.value) })} style={{ width: '100%' }} />
            </label>

            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: '6px' }}>
              <label style={{ fontSize: '11px' }}>แสง {sample.brightness}%
                <input type="range" min={50} max={160} value={sample.brightness} onChange={e => updateSelectedImages({ brightness: Number(e.target.value) })} style={{ width: '100%' }} />
              </label>
              <label style={{ fontSize: '11px' }}>คมชัด {sample.contrast}%
                <input type="range" min={50} max={160} value={sample.contrast} onChange={e => updateSelectedImages({ contrast: Number(e.target.value) })} style={{ width: '100%' }} />
              </label>
              <label style={{ fontSize: '11px' }}>สีสด {sample.saturate}%
                <input type="range" min={0} max={200} value={sample.saturate} onChange={e => updateSelectedImages({ saturate: Number(e.target.value) })} style={{ width: '100%' }} />
              </label>
            </div>

            <div style={{ borderTop: '1px solid #e2e8f0', paddingTop: '8px', display: 'flex', flexDirection: 'column', gap: '8px' }}>
              <label>ความหนาขอบ: <strong>{sample.borderWidth}px</strong>
                <input type="range" min={0} max={10} value={sample.borderWidth} onChange={e => updateSelectedImages({ borderWidth: Number(e.target.value) })} style={{ width: '100%' }} />
              </label>

              {layoutStyle === 'rounded' ? (
                <label>ความโค้งมนขอบภาพ: <strong>{sample.borderRadius}px</strong>
                  <input type="range" min={0} max={80} value={sample.borderRadius} onChange={e => updateSelectedImages({ borderRadius: Number(e.target.value) })} style={{ width: '100%' }} />
                </label>
              ) : (
                <div style={{ fontSize: '11px', color: '#64748b' }}>
                  * สลับเป็นโหมด "กรอบโค้งมน" เพื่อปรับความโค้งมนของขอบภาพได้
                </div>
              )}

              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '6px' }}>
                <span style={{ fontSize: '11.5px', fontWeight: '600', color: '#334155' }}>สีขอบ:</span>
                <div style={{ display: 'flex', alignItems: 'center', gap: '5px' }}>
                  {presetColors.map(c => (
                    <button
                      key={c.value}
                      type="button"
                      title={c.label}
                      onClick={() => updateSelectedImages({ borderColor: c.value })}
                      style={{
                        width: '22px',
                        height: '22px',
                        borderRadius: '50%',
                        backgroundColor: c.value,
                        border: sample.borderColor.toLowerCase() === c.value.toLowerCase()
                          ? '2px solid #0284c7'
                          : '1px solid #94a3b8',
                        cursor: 'pointer',
                        padding: 0,
                      }}
                    />
                  ))}
                  <input
                    type="color"
                    value={sample.borderColor}
                    onChange={e => updateSelectedImages({ borderColor: e.target.value })}
                    title="เลือกสีขอบอิสระ"
                    style={{ width: '24px', height: '24px', border: 'none', padding: 0, cursor: 'pointer', background: 'none' }}
                  />
                </div>
              </div>

              <div style={{ display: 'flex', flexDirection: 'column', gap: '4px' }}>
                <span style={{ fontSize: '11.5px', fontWeight: '600', color: '#334155' }}>เงา:</span>
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: '5px' }}>
                  {([
                    { id: 'none', label: 'ไม่มีเงา' },
                    { id: 'soft', label: 'เงานุ่ม' },
                    { id: 'deep', label: 'เงานูน' },
                  ] as const).map(opt => (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => updateSelectedImages({ shadow: opt.id })}
                      style={{
                        padding: '5px 4px',
                        borderRadius: '6px',
                        fontSize: '11.5px',
                        fontWeight: sample.shadow === opt.id ? 'bold' : 'normal',
                        border: sample.shadow === opt.id ? `2px solid ${theme.accent}` : '1px solid #cbd5e1',
                        backgroundColor: sample.shadow === opt.id ? theme.softBg : '#f8fafc',
                        color: sample.shadow === opt.id ? theme.accent : '#334155',
                        cursor: 'pointer',
                      }}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
              </div>

              {!isMulti && (
                <div style={{ display: 'flex', flexDirection: 'column', gap: '4px' }}>
                  <span style={{ fontSize: '11.5px', fontWeight: '600', color: '#334155' }}>
                    ลำดับชั้น (Layer): <strong>#{firstIdx + 1} / {images.length}</strong>
                  </span>
                  <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: '4px' }}>
                    <button
                      type="button"
                      onClick={() => moveImageLayer('back')}
                      disabled={firstIdx === 0}
                      title="ลงหลังสุด"
                      style={{
                        padding: '5px 2px',
                        borderRadius: '6px',
                        border: '1px solid #cbd5e1',
                        backgroundColor: firstIdx === 0 ? '#f1f5f9' : '#fff',
                        color: firstIdx === 0 ? '#94a3b8' : '#334155',
                        cursor: firstIdx === 0 ? 'not-allowed' : 'pointer',
                        display: 'flex',
                        flexDirection: 'column',
                        alignItems: 'center',
                        fontSize: '10px',
                        gap: '2px',
                      }}
                    >
                      <ArrowDownToLine size={13} /> หลังสุด
                    </button>
                    <button
                      type="button"
                      onClick={() => moveImageLayer('backward')}
                      disabled={firstIdx === 0}
                      title="ลง 1 ชั้น"
                      style={{
                        padding: '5px 2px',
                        borderRadius: '6px',
                        border: '1px solid #cbd5e1',
                        backgroundColor: firstIdx === 0 ? '#f1f5f9' : '#fff',
                        color: firstIdx === 0 ? '#94a3b8' : '#334155',
                        cursor: firstIdx === 0 ? 'not-allowed' : 'pointer',
                        display: 'flex',
                        flexDirection: 'column',
                        alignItems: 'center',
                        fontSize: '10px',
                        gap: '2px',
                      }}
                    >
                      <ArrowDown size={13} /> ลง 1
                    </button>
                    <button
                      type="button"
                      onClick={() => moveImageLayer('forward')}
                      disabled={firstIdx === images.length - 1}
                      title="ขึ้น 1 ชั้น"
                      style={{
                        padding: '5px 2px',
                        borderRadius: '6px',
                        border: '1px solid #cbd5e1',
                        backgroundColor: firstIdx === images.length - 1 ? '#f1f5f9' : '#fff',
                        color: firstIdx === images.length - 1 ? '#94a3b8' : '#334155',
                        cursor: firstIdx === images.length - 1 ? 'not-allowed' : 'pointer',
                        display: 'flex',
                        flexDirection: 'column',
                        alignItems: 'center',
                        fontSize: '10px',
                        gap: '2px',
                      }}
                    >
                      <ArrowUp size={13} /> ขึ้น 1
                    </button>
                    <button
                      type="button"
                      onClick={() => moveImageLayer('front')}
                      disabled={firstIdx === images.length - 1}
                      title="ขึ้นหน้าสุด"
                      style={{
                        padding: '5px 2px',
                        borderRadius: '6px',
                        border: '1px solid #cbd5e1',
                        backgroundColor: firstIdx === images.length - 1 ? '#f1f5f9' : '#fff',
                        color: firstIdx === images.length - 1 ? '#94a3b8' : '#334155',
                        cursor: firstIdx === images.length - 1 ? 'not-allowed' : 'pointer',
                        display: 'flex',
                        flexDirection: 'column',
                        alignItems: 'center',
                        fontSize: '10px',
                        gap: '2px',
                      }}
                    >
                      <ArrowUpToLine size={13} /> หน้าสุด
                    </button>
                  </div>
                </div>
              )}
            </div>

            {isMulti && (
              <div style={{ fontSize: '11px', color: '#64748b' }}>
                * เมื่อปรับขนาด มุมเอียง แสง สี ขอบ โค้งมน หรือเงา จะเปลี่ยนพร้อมกันทั้ง {selectedImgIds.length} รูปทันที
              </div>
            )}

            <div style={{ display: 'flex', gap: '6px', marginTop: '4px' }}>
              <button
                type="button"
                onClick={() => {
                  setImages(prev => prev.filter(i => !selectedImgIds.includes(i.id)))
                  setImgSnapshots([])
                  setSelectedImgIds([])
                }}
                style={{ padding: '7px 9px', borderRadius: '8px', border: '1px solid #fecaca', backgroundColor: '#fef2f2', color: '#dc2626', fontSize: '12px', fontWeight: 'bold', cursor: 'pointer' }}
              >
                {isMulti ? `ลบ (${selectedImgIds.length})` : 'ลบรูป'}
              </button>
              <button
                type="button"
                onClick={handleCancelImageEdit}
                style={{ flex: 1, padding: '7px 9px', borderRadius: '8px', border: '1px solid #cbd5e1', backgroundColor: '#f1f5f9', color: '#334155', fontSize: '12px', fontWeight: 'bold', cursor: 'pointer' }}
              >
                ยกเลิก
              </button>
              <button
                type="button"
                onClick={() => {
                  setImgSnapshots([])
                  setSelectedImgIds([])
                  notify('บันทึกค่าการปรับแต่งรูปภาพเรียบร้อยแล้ว')
                }}
                style={{ flex: 1.2, padding: '7px 9px', borderRadius: '8px', border: 'none', backgroundColor: '#059669', color: '#ffffff', fontSize: '12.5px', fontWeight: 'bold', cursor: 'pointer' }}
              >
                บันทึกและปิด
              </button>
            </div>
          </div>
        )
      })()}
    </div>
  )
}