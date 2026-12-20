import { useRef, useState } from 'react'
import {
  ArrowUp,
  Cpu,
  FileText,
  FlaskConical,
  Layers,
  Loader2,
  ShieldCheck,
  Sparkles,
  Trash2,
  UploadCloud,
  Zap,
} from 'lucide-react'
import type { CategoryOption, ComponentCategory, SampleGroup } from '../engine/types'

interface UploadZoneProps {
  categories: CategoryOption[]
  samples: SampleGroup[]
  selectedCategory: ComponentCategory
  onCategoryChange: (cat: ComponentCategory) => void
  onStartCompare: (files: File[]) => void
  onLoadSample: (groupId: string) => void
  loading: boolean
  loadingMessage: string
  error: string
}

export function UploadZone({
  categories,
  samples,
  selectedCategory,
  onCategoryChange,
  onStartCompare,
  onLoadSample,
  loading,
  loadingMessage,
  error,
}: UploadZoneProps) {
  const [files, setFiles] = useState<File[]>([])
  const [dragging, setDragging] = useState(false)
  const inputRef = useRef<HTMLInputElement>(null)

  const addFiles = (incoming: FileList | File[]) => {
    const pdfs = Array.from(incoming).filter((f) => f.name.toLowerCase().endsWith('.pdf'))
    if (!pdfs.length) return
    setFiles((prev) => {
      const seen = new Set(prev.map((p) => `${p.name}_${p.size}`))
      const merged = [...prev]
      for (const f of pdfs) {
        const key = `${f.name}_${f.size}`
        if (!seen.has(key)) {
          merged.push(f)
          seen.add(key)
        }
      }
      return merged
    })
  }

  const moveToTop = (idx: number) => {
    if (idx <= 0) return
    setFiles((prev) => {
      const copy = [...prev]
      const [item] = copy.splice(idx, 1)
      copy.unshift(item)
      return copy
    })
  }

  const removeFile = (idx: number) => setFiles((prev) => prev.filter((_, i) => i !== idx))

  const categoryIcons: Record<string, string> = {
    mosfet: 'MOS',
    gate_driver: 'DRV',
    capacitor: 'CAP',
    opamp: 'OPA',
  }

  return (
    <div className="mx-auto max-w-5xl px-5 py-10">
      <div className="mb-8 text-center">
        <div className="mb-3 inline-flex items-center gap-1.5 rounded-full border border-indigo-200 bg-indigo-50 px-3 py-1 text-xs font-semibold text-indigo-700">
          <Zap className="h-3.5 w-3.5" />
          MOS管 · 驱动芯片 · 运放 · 比较器 · 电解电容 · 电阻
        </div>
        <h2 className="text-3xl font-bold tracking-tight text-slate-900">
          拖入两份或多份规格书，浏览器内一键生成对比
        </h2>
        <p className="mx-auto mt-2 max-w-2xl text-sm text-slate-600">
          所有 PDF 解析、曲线裁剪与 Excel/HTML 导出均通过 <span className="font-mono font-semibold text-slate-800">pdf.js</span> 在本地浏览器完成，文件不会上传至任何服务器。
        </p>
      </div>

      <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
        <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
          <div>
            <div className="mb-2 flex items-center gap-1.5 text-xs font-semibold text-slate-600">
              <Layers className="h-3.5 w-3.5" />
              选择器件类型（默认自动识别）
            </div>
            <div className="flex flex-wrap gap-2">
              {categories.map((cat) => {
                const active = selectedCategory === cat.value
                return (
                  <button
                    key={cat.value}
                    type="button"
                    onClick={() => onCategoryChange(cat.value)}
                    className={`rounded-lg border px-3 py-1.5 text-xs font-medium transition ${
                      active
                        ? 'border-indigo-600 bg-indigo-600 text-white shadow-sm'
                        : 'border-slate-200 bg-slate-50 text-slate-700 hover:border-slate-300 hover:bg-slate-100'
                    }`}
                  >
                    {cat.label}
                  </button>
                )
              })}
            </div>
          </div>

          <div className="inline-flex items-center gap-1.5 rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-1.5 text-[11px] font-medium text-emerald-700">
            <ShieldCheck className="h-3.5 w-3.5" />
            零服务器上传 · NDA 规格书可用
          </div>
        </div>

        <div
          onDragOver={(e) => {
            e.preventDefault()
            setDragging(true)
          }}
          onDragLeave={() => setDragging(false)}
          onDrop={(e) => {
            e.preventDefault()
            setDragging(false)
            addFiles(e.dataTransfer.files)
          }}
          onClick={() => inputRef.current?.click()}
          className={`flex cursor-pointer flex-col items-center justify-center rounded-xl border-2 border-dashed px-6 py-12 text-center transition ${
            dragging
              ? 'border-indigo-500 bg-indigo-50/70'
              : 'border-slate-300 bg-slate-50/60 hover:border-indigo-400 hover:bg-indigo-50/30'
          }`}
        >
          <div
            className={`mb-3 flex h-12 w-12 items-center justify-center rounded-full ${
              dragging ? 'bg-indigo-600 text-white' : 'bg-white text-indigo-600 shadow-sm ring-1 ring-slate-200'
            }`}
          >
            <UploadCloud className="h-6 w-6" />
          </div>
          <p className="text-sm font-semibold text-slate-800">
            将 PDF 规格书拖拽到此处，或点击选择文件
          </p>
          <p className="mt-1 text-xs text-slate-500">
            支持同时拖入 2 份、3 份或更多 PDF（列表第 1 份默认作为基准器件）
          </p>
          <input
            ref={inputRef}
            type="file"
            accept=".pdf,application/pdf"
            multiple
            className="hidden"
            onChange={(e) => {
              if (e.target.files) addFiles(e.target.files)
              e.target.value = ''
            }}
          />
        </div>

        {files.length > 0 && (
          <div className="mt-5 space-y-2">
            <div className="flex items-center justify-between text-xs font-medium text-slate-600">
              <span>已队列 {files.length} 份规格书</span>
              <button onClick={() => setFiles([])} className="text-slate-400 transition hover:text-rose-600">
                清空列表
              </button>
            </div>
            {files.map((f, idx) => (
              <div
                key={`${f.name}_${f.size}_${idx}`}
                className="flex items-center justify-between rounded-lg border border-slate-200 bg-white px-3.5 py-2.5"
              >
                <div className="flex min-w-0 items-center gap-3">
                  <FileText className="h-4 w-4 shrink-0 text-indigo-500" />
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <span className="truncate text-sm font-medium text-slate-800">{f.name}</span>
                      {idx === 0 && (
                        <span className="shrink-0 rounded bg-indigo-100 px-1.5 py-0.5 text-[10px] font-semibold text-indigo-700">
                          基准
                        </span>
                      )}
                    </div>
                    <p className="text-[11px] text-slate-400">{(f.size / 1024).toFixed(1)} KB</p>
                  </div>
                </div>
                <div className="flex items-center gap-1.5">
                  {idx > 0 && (
                    <button
                      onClick={() => moveToTop(idx)}
                      className="rounded border border-slate-200 px-2 py-1 text-[11px] text-slate-600 hover:bg-slate-50"
                    >
                      <ArrowUp className="inline h-3 w-3" /> 设为基准
                    </button>
                  )}
                  <button
                    onClick={() => removeFile(idx)}
                    className="rounded p-1 text-slate-400 hover:bg-rose-50 hover:text-rose-600"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}

        {error && (
          <div className="mt-4 rounded-lg border border-rose-200 bg-rose-50 px-4 py-2.5 text-xs text-rose-700">
            {error}
          </div>
        )}

        <div className="mt-6 flex items-center justify-center">
          <button
            type="button"
            disabled={files.length < 2 || loading}
            onClick={() => onStartCompare(files)}
            className="inline-flex min-w-[260px] items-center justify-center gap-2 rounded-xl bg-indigo-600 px-6 py-3 text-sm font-semibold text-white shadow-md shadow-indigo-200 transition hover:bg-indigo-700 disabled:cursor-not-allowed disabled:bg-slate-300 disabled:shadow-none"
          >
            {loading ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" />
                {loadingMessage || '正在浏览器内解析规格书...'}
              </>
            ) : (
              <>
                <Sparkles className="h-4 w-4" />
                一键生成对比数据 {files.length >= 2 ? `(${files.length} 份)` : '(需至少 2 份)'}
              </>
            )}
          </button>
        </div>
      </div>

      <div className="mt-10">
        <div className="mb-3 flex items-center gap-2 text-sm font-bold text-slate-800">
          <FlaskConical className="h-4 w-4 text-indigo-600" />
          快速体验：内置示例规格书组（点击后在浏览器本地实时解析）
        </div>
        <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
          {samples.map((s) => (
            <button
              key={s.group_id}
              type="button"
              disabled={loading}
              onClick={() => onLoadSample(s.group_id)}
              className="group flex flex-col items-start rounded-xl border border-slate-200 bg-white p-4 text-left shadow-sm transition hover:border-indigo-300 hover:shadow-md disabled:opacity-50"
            >
              <div className="mb-1.5 flex w-full items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <span className="inline-flex h-6 items-center rounded bg-slate-900 px-1.5 font-mono text-[10px] font-bold text-white">
                    {categoryIcons[s.category] || 'IC'}
                  </span>
                  <span className="text-sm font-semibold text-slate-900 group-hover:text-indigo-700">
                    {s.title}
                  </span>
                </div>
                <Cpu className="h-4 w-4 shrink-0 text-slate-300 transition group-hover:text-indigo-500" />
              </div>
              <p className="text-xs leading-relaxed text-slate-500">{s.description}</p>
              <div className="mt-2.5 flex flex-wrap gap-1.5">
                {s.files.map((fn) => (
                  <span key={fn} className="rounded bg-slate-100 px-1.5 py-0.5 font-mono text-[10px] text-slate-600">
                    {fn.replace('_Sample.pdf', '')}
                  </span>
                ))}
              </div>
            </button>
          ))}
        </div>
      </div>
    </div>
  )
}
