import { useEffect, useRef, useState } from 'react'
import { ChevronLeft, ChevronRight, Crop, Loader2, X } from 'lucide-react'
import { renderPageToCanvas } from '../engine/pdfParser'
import type { ParsedDatasheet } from '../engine/types'

interface SourcePageModalProps {
  doc: ParsedDatasheet | null
  initialPage: number
  initialCropMode?: boolean
  onClose: () => void
  onSaveCrop: (
    docId: string,
    payload: {
      page: number
      x0: number
      y0: number
      x1: number
      y1: number
      caption: string
      curve_category: string
    }
  ) => Promise<void>
}

const CURVE_OPTIONS = [
  { value: '', label: '自动根据图题分类' },
  { value: 'output_char', label: '输出特性曲线 (ID vs VDS)' },
  { value: 'rdson_vs_tj', label: '导通电阻 vs 结温' },
  { value: 'gate_charge', label: '栅电荷特性曲线 (Qg)' },
  { value: 'soa', label: '安全工作区 (SOA)' },
  { value: 'cap_vs_vds', label: '结电容 vs 电压' },
  { value: 'delay_vs_temp', label: '传输延迟 vs 温度' },
  { value: 'impedance_vs_freq', label: '阻抗/ESR vs 频率' },
  { value: 'ripple_mult', label: '纹波电流频率系数' },
  { value: 'aol_vs_freq', label: '开环增益 vs 频率' },
  { value: 'noise_vs_freq', label: '噪声密度 vs 频率' },
]

type NormRect = { x0: number; y0: number; x1: number; y1: number }

export function SourcePageModal({
  doc,
  initialPage,
  initialCropMode = false,
  onClose,
  onSaveCrop,
}: SourcePageModalProps) {
  const [page, setPage] = useState(initialPage)
  const [cropMode, setCropMode] = useState(initialCropMode)
  const [rect, setRect] = useState<NormRect | null>(null)
  const [caption, setCaption] = useState('')
  const [curveCat, setCurveCat] = useState('')
  const [saving, setSaving] = useState(false)
  const [rendering, setRendering] = useState(false)
  const [drawing, setDrawing] = useState(false)
  const [startPt, setStartPt] = useState<{ x: number; y: number } | null>(null)
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const wrapRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    setPage(initialPage)
    setCropMode(initialCropMode)
    setRect(null)
    setCaption('')
    setCurveCat('')
  }, [doc, initialPage, initialCropMode])

  useEffect(() => {
    if (!doc || !canvasRef.current) return
    let cancelled = false
    setRendering(true)
    renderPageToCanvas(doc.pdfBytes, page, canvasRef.current, 1.65)
      .catch(() => {})
      .finally(() => {
        if (!cancelled) setRendering(false)
      })
    return () => {
      cancelled = true
    }
  }, [doc, page])

  if (!doc) return null

  const getNormPoint = (clientX: number, clientY: number) => {
    const el = wrapRef.current
    if (!el) return { x: 0, y: 0 }
    const b = el.getBoundingClientRect()
    return {
      x: Math.max(0, Math.min(1, (clientX - b.left) / Math.max(b.width, 1))),
      y: Math.max(0, Math.min(1, (clientY - b.top) / Math.max(b.height, 1))),
    }
  }

  const handleSave = async () => {
    if (!rect) return
    setSaving(true)
    try {
      await onSaveCrop(doc.doc_id, {
        page,
        x0: rect.x0,
        y0: rect.y0,
        x1: rect.x1,
        y1: rect.y1,
        caption: caption.trim() || `手动截取 P.${page}`,
        curve_category: curveCat,
      })
      onClose()
    } finally {
      setSaving(false)
    }
  }

  const boxStyle = rect
    ? {
        left: `${Math.min(rect.x0, rect.x1) * 100}%`,
        top: `${Math.min(rect.y0, rect.y1) * 100}%`,
        width: `${Math.abs(rect.x1 - rect.x0) * 100}%`,
        height: `${Math.abs(rect.y1 - rect.y0) * 100}%`,
      }
    : undefined

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/65 p-4 backdrop-blur-sm">
      <div className="flex max-h-[92vh] w-full max-w-5xl flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 px-5 py-3">
          <div>
            <div className="font-mono text-sm font-bold text-slate-900">
              {doc.part_number} · 原规格书溯源（本地 pdf.js 渲染）
            </div>
            <div className="text-[11px] text-slate-500">
              {doc.filename}（共 {doc.page_count} 页）
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => {
                setCropMode((v) => !v)
                setRect(null)
              }}
              className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-semibold transition ${
                cropMode ? 'border-indigo-600 bg-indigo-600 text-white' : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
              }`}
            >
              <Crop className="h-3.5 w-3.5" />
              {cropMode ? '框选模式已开启（拖拽画框）' : '手动框选补充图表'}
            </button>

            <div className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-slate-50 px-1 py-0.5 text-xs">
              <button disabled={page <= 1} onClick={() => { setPage((p) => Math.max(1, p - 1)); setRect(null) }} className="rounded p-1 hover:bg-white disabled:opacity-30">
                <ChevronLeft className="h-4 w-4" />
              </button>
              <span className="px-2 font-mono font-semibold">{page} / {doc.page_count}</span>
              <button disabled={page >= doc.page_count} onClick={() => { setPage((p) => Math.min(doc.page_count, p + 1)); setRect(null) }} className="rounded p-1 hover:bg-white disabled:opacity-30">
                <ChevronRight className="h-4 w-4" />
              </button>
            </div>

            <button onClick={onClose} className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700">
              <X className="h-5 w-5" />
            </button>
          </div>
        </div>

        <div className="flex flex-1 overflow-auto bg-slate-100 p-4">
          <div className="relative mx-auto">
            {rendering && (
              <div className="absolute inset-0 z-10 flex items-center justify-center rounded bg-white/70">
                <Loader2 className="h-6 w-6 animate-spin text-indigo-600" />
              </div>
            )}
            <div
              ref={wrapRef}
              onMouseDown={(e) => {
                if (!cropMode) return
                e.preventDefault()
                const pt = getNormPoint(e.clientX, e.clientY)
                setDrawing(true)
                setStartPt(pt)
                setRect({ x0: pt.x, y0: pt.y, x1: pt.x, y1: pt.y })
              }}
              onMouseMove={(e) => {
                if (!drawing || !startPt) return
                const pt = getNormPoint(e.clientX, e.clientY)
                setRect({ x0: startPt.x, y0: startPt.y, x1: pt.x, y1: pt.y })
              }}
              onMouseUp={() => setDrawing(false)}
              onMouseLeave={() => setDrawing(false)}
              className={`relative inline-block overflow-hidden rounded border border-slate-300 bg-white shadow-md select-none ${cropMode ? 'cursor-crosshair' : ''}`}
            >
              <canvas ref={canvasRef} className="block max-h-[68vh] w-auto" />
              {rect && boxStyle && (
                <div className="pointer-events-none absolute border-2 border-indigo-600 bg-indigo-500/15" style={boxStyle} />
              )}
            </div>
          </div>
        </div>

        {cropMode && (
          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-200 bg-white px-5 py-3 text-xs">
            <div className="flex flex-1 flex-wrap items-center gap-2">
              <input
                type="text"
                value={caption}
                onChange={(e) => setCaption(e.target.value)}
                placeholder="输入原图图题（如 Fig. 5 Transient thermal impedance）"
                className="min-w-[240px] flex-1 rounded-lg border border-slate-300 px-3 py-1.5 text-xs focus:border-indigo-500 focus:outline-none"
              />
              <select value={curveCat} onChange={(e) => setCurveCat(e.target.value)} className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs">
                {CURVE_OPTIONS.map((o) => (
                  <option key={o.value} value={o.value}>{o.label}</option>
                ))}
              </select>
            </div>
            <button
              type="button"
              disabled={!rect || saving || Math.abs((rect?.x1 ?? 0) - (rect?.x0 ?? 0)) < 0.02}
              onClick={handleSave}
              className="inline-flex items-center gap-1.5 rounded-lg bg-indigo-600 px-4 py-1.5 font-semibold text-white hover:bg-indigo-700 disabled:bg-slate-300"
            >
              {saving && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
              裁剪并加入对比图表
            </button>
          </div>
        )}
      </div>
    </div>
  )
}
