import { Cpu, Download, FileSpreadsheet, Globe, RotateCcw, ShieldCheck, Sparkles, SlidersHorizontal } from 'lucide-react'
import type { AIConfig, ComparisonResult } from '../engine/types'
import { downloadExcel, downloadHtml } from '../engine/exporter'

interface HeaderProps {
  aiConfig: AIConfig
  result: ComparisonResult | null
  onOpenAI: () => void
  onReset: () => void
}

export function Header({ aiConfig, result, onOpenAI, onReset }: HeaderProps) {
  return (
    <header className="sticky top-0 z-30 border-b border-slate-200 bg-white/95 backdrop-blur">
      <div className="mx-auto flex max-w-[1600px] items-center justify-between gap-4 px-5 py-3">
        <div className="flex items-center gap-3">
          <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-indigo-600 text-white shadow-sm">
            <Cpu className="h-5 w-5" />
          </div>
          <div>
            <h1 className="text-base font-bold tracking-tight text-slate-900">
              电力电子器件规格书对比工具
            </h1>
            <p className="text-xs text-slate-500">
              纯浏览器版 · 无需后端 · 可直接发布到 GitHub Pages
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            onClick={onOpenAI}
            className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-medium transition ${
              aiConfig.enabled
                ? 'border-indigo-200 bg-indigo-50 text-indigo-700 hover:bg-indigo-100'
                : 'border-emerald-200 bg-emerald-50 text-emerald-700 hover:bg-emerald-100'
            }`}
            title="点击配置解析引擎与隐私模式"
          >
            {aiConfig.enabled ? (
              <>
                <Sparkles className="h-3.5 w-3.5" />
                AI 增强 ({aiConfig.model || aiConfig.provider})
              </>
            ) : (
              <>
                <ShieldCheck className="h-3.5 w-3.5" />
                纯浏览器版 · 数据不出本机
              </>
            )}
            <SlidersHorizontal className="ml-0.5 h-3 w-3 opacity-70" />
          </button>

          {result && (
            <>
              <button
                onClick={() => downloadExcel(result)}
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 shadow-sm transition hover:bg-slate-50"
              >
                <FileSpreadsheet className="h-3.5 w-3.5 text-emerald-600" />
                导出 Excel
              </button>
              <button
                onClick={() => downloadHtml(result)}
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 shadow-sm transition hover:bg-slate-50"
              >
                <Globe className="h-3.5 w-3.5 text-indigo-600" />
                导出离线 HTML
                <Download className="h-3 w-3 opacity-60" />
              </button>
              <button
                onClick={onReset}
                className="inline-flex items-center gap-1.5 rounded-lg bg-slate-900 px-3 py-1.5 text-xs font-medium text-white shadow-sm transition hover:bg-slate-800"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                新建对比
              </button>
            </>
          )}
        </div>
      </div>
    </header>
  )
}
