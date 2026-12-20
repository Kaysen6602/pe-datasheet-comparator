import { useRef } from 'react'
import { AlertTriangle, Award, CheckCircle2, Plus, Sparkles, Star } from 'lucide-react'
import type { ComparisonResult } from '../engine/types'
import { DEVICE_ACCENTS } from '../engine/types'

interface DeviceOverviewBarProps {
  result: ComparisonResult
  onSetBaseline: (docId: string) => void
  onAddFiles: (files: File[]) => void
  onOpenSourcePage: (docId: string, page: number) => void
}

export function DeviceOverviewBar({
  result,
  onSetBaseline,
  onAddFiles,
  onOpenSourcePage,
}: DeviceOverviewBarProps) {
  const addInputRef = useRef<HTMLInputElement>(null)

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4 xl:grid-cols-5">
        {result.documents.map((doc, idx) => {
          const acc = DEVICE_ACCENTS[idx % DEVICE_ACCENTS.length]
          const isBase = doc.doc_id === result.base_doc_id
          return (
            <div
              key={doc.doc_id}
              className="relative flex flex-col justify-between rounded-xl border border-slate-200 bg-white p-3.5 shadow-sm"
              style={{ borderTopWidth: 3, borderTopColor: acc.hex }}
            >
              <div>
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <div className="truncate font-mono text-sm font-bold text-slate-900">{doc.part_number}</div>
                    <div className="truncate text-xs text-slate-500">{doc.manufacturer}</div>
                  </div>
                  <span className={`shrink-0 rounded-full px-2 py-0.5 text-[10px] font-semibold ${acc.badge}`}>
                    {doc.category_label}
                  </span>
                </div>
                <div className="mt-2 flex flex-wrap gap-1.5 text-[11px] text-slate-600">
                  {doc.package && <span className="rounded bg-slate-100 px-1.5 py-0.5 font-mono">{doc.package}</span>}
                  <span className="rounded bg-slate-100 px-1.5 py-0.5">参数 {doc.parameters.length}</span>
                  <span className="rounded bg-slate-100 px-1.5 py-0.5">图表 {doc.charts.length}</span>
                </div>
              </div>

              <div className="mt-3 flex items-center justify-between border-t border-slate-100 pt-2">
                <button
                  onClick={() => onOpenSourcePage(doc.doc_id, 1)}
                  className="text-[11px] font-medium text-slate-500 hover:text-indigo-600"
                >
                  查看原 PDF ({doc.page_count}页)
                </button>
                {isBase ? (
                  <span className="inline-flex items-center gap-1 rounded bg-indigo-50 px-1.5 py-0.5 text-[10px] font-semibold text-indigo-700">
                    <Star className="h-3 w-3 fill-indigo-600" />
                    当前基准
                  </span>
                ) : (
                  <button
                    onClick={() => onSetBaseline(doc.doc_id)}
                    className="text-[11px] font-medium text-indigo-600 hover:underline"
                  >
                    设为基准
                  </button>
                )}
              </div>
            </div>
          )
        })}

        <button
          onClick={() => addInputRef.current?.click()}
          className="flex min-h-[120px] flex-col items-center justify-center gap-1.5 rounded-xl border-2 border-dashed border-slate-200 bg-slate-50/70 p-4 text-xs font-medium text-slate-500 transition hover:border-indigo-400 hover:bg-indigo-50/40 hover:text-indigo-600"
        >
          <Plus className="h-5 w-5" />
          追加 PDF 规格书对比
          <input
            ref={addInputRef}
            type="file"
            accept=".pdf,application/pdf"
            multiple
            className="hidden"
            onChange={(e) => {
              if (e.target.files?.length) onAddFiles(Array.from(e.target.files))
              e.target.value = ''
            }}
          />
        </button>
      </div>

      <div className="flex flex-wrap items-stretch gap-3">
        <div className="flex flex-wrap items-center gap-4 rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-xs shadow-sm">
          <div>
            <span className="text-slate-500">已对齐项</span>{' '}
            <span className="font-mono font-bold text-slate-900">{result.stats.aligned_count ?? 0}</span>
          </div>
          <div>
            <span className="text-slate-500">存在差异</span>{' '}
            <span className="font-mono font-bold text-indigo-600">{result.stats.diff_count ?? 0}</span>
          </div>
          <div>
            <span className="text-slate-500">条件不同</span>{' '}
            <span className="font-mono font-bold text-amber-600">{result.stats.condition_diff_count ?? 0}</span>
          </div>
          <div>
            <span className="text-slate-500">单位归一化</span>{' '}
            <span className="font-mono font-bold text-sky-600">{result.stats.unit_diff_count ?? 0}</span>
          </div>
          <div>
            <span className="text-slate-500">已对齐曲线组</span>{' '}
            <span className="font-mono font-bold text-teal-600">{result.stats.chart_group_count ?? 0}</span>
          </div>
        </div>

        {result.derived_metrics.map((m) => (
          <div
            key={m.metric_id}
            className="flex min-w-[260px] flex-1 flex-col justify-center rounded-xl border border-emerald-200/80 bg-gradient-to-br from-emerald-50/60 to-white px-4 py-2.5 shadow-sm"
          >
            <div className="mb-1 flex items-center justify-between gap-2">
              <span className="inline-flex items-center gap-1 text-xs font-bold text-slate-800">
                <Award className="h-3.5 w-3.5 text-emerald-600" />
                {m.name}
              </span>
              <span className="font-mono text-[10px] text-slate-500">{m.formula}</span>
            </div>
            <div className="flex flex-wrap gap-2">
              {result.documents.map((d) => {
                const isBest = m.best_doc_ids.includes(d.doc_id)
                return (
                  <span
                    key={d.doc_id}
                    className={`inline-flex items-center gap-1 rounded px-1.5 py-0.5 font-mono text-[11px] tabular-nums ${
                      isBest ? 'bg-emerald-100 font-bold text-emerald-800' : 'bg-white text-slate-700 ring-1 ring-slate-200'
                    }`}
                  >
                    <span className="font-sans text-[10px] text-slate-500">{d.part_number}:</span>
                    {m.formatted_by_doc[d.doc_id] || '-'}
                  </span>
                )
              })}
            </div>
          </div>
        ))}
      </div>

      {result.ai_insights && (
        <div className="rounded-xl border border-indigo-200 bg-indigo-50/70 px-4 py-3 text-xs text-slate-800">
          <div className="mb-1 flex items-center gap-1.5 font-bold text-indigo-800">
            <Sparkles className="h-3.5 w-3.5" />
            AI 选型权衡总结
            <span className="ml-1 font-mono text-[10px] font-normal text-indigo-600">({result.ai_model})</span>
          </div>
          <p className="whitespace-pre-line leading-relaxed">{result.ai_insights}</p>
        </div>
      )}

      {result.ai_warning && (
        <div className="flex items-center gap-2 rounded-lg border border-amber-200 bg-amber-50 px-3.5 py-2 text-xs text-amber-800">
          <AlertTriangle className="h-4 w-4 shrink-0" />
          <span>{result.ai_warning}</span>
        </div>
      )}

      {result.documents.some((d) => d.warnings.length > 0) && (
        <div className="flex flex-wrap gap-2">
          {result.documents.flatMap((d) =>
            d.warnings.map((w, i) => (
              <div
                key={`${d.doc_id}_w${i}`}
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-slate-50 px-3 py-1 text-[11px] text-slate-600"
              >
                <CheckCircle2 className="h-3.5 w-3.5 text-amber-500" />
                <b>{d.part_number}:</b> {w}
              </div>
            ))
          )}
        </div>
      )}
    </div>
  )
}
