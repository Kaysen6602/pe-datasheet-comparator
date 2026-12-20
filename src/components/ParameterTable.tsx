import { Fragment, useMemo, useState } from 'react'
import {
  AlertTriangle,
  ArrowDown,
  ArrowLeftRight,
  ArrowUp,
  ChevronDown,
  ChevronRight,
  ExternalLink,
  Link2,
  Minus,
  Search,
  Sparkles,
} from 'lucide-react'
import type { AlignedRow, BetterDirection, ComparisonResult, RawParameter } from '../engine/types'
import { DEVICE_ACCENTS } from '../engine/types'

interface ParameterTableProps {
  result: ComparisonResult
  onToggleDirection: (rowId: string, nextDir: BetterDirection) => void
  onOpenSourcePage: (docId: string, page: number) => void
  onManualLink: (paramIdsByDoc: Record<string, string>) => void
}

function nextDirection(cur: BetterDirection): BetterDirection {
  if (cur === 'lower') return 'higher'
  if (cur === 'higher') return 'neutral'
  return 'lower'
}

function isEmptyVal(v: string): boolean {
  const s = (v || '').trim()
  return !s || s === '-' || s === '—' || s === '–'
}

export function ParameterTable({
  result,
  onToggleDirection,
  onOpenSourcePage,
  onManualLink,
}: ParameterTableProps) {
  const [search, setSearch] = useState('')
  const [onlyDiff, setOnlyDiff] = useState(false)
  const [onlyCondDiff, setOnlyCondDiff] = useState(false)
  const [compact, setCompact] = useState(false)
  const [collapsedSections, setCollapsedSections] = useState<Set<string>>(new Set())
  const [showUnmatched, setShowUnmatched] = useState(false)
  const [manualSelection, setManualSelection] = useState<Record<string, string>>({})

  const grouped = useMemo(() => {
    const q = search.trim().toLowerCase()
    const filtered = result.aligned_rows.filter((r) => {
      if (onlyDiff && !r.has_difference) return false
      if (onlyCondDiff && !r.condition_mismatch) return false
      if (!q) return true
      if (r.base_raw_name.toLowerCase().includes(q)) return true
      if (r.base_raw_symbol.toLowerCase().includes(q)) return true
      if (r.section_label.toLowerCase().includes(q)) return true
      return Object.values(r.cells).some(
        (c) =>
          c &&
          (c.raw_name.toLowerCase().includes(q) ||
            c.raw_conditions.toLowerCase().includes(q) ||
            c.raw_symbol.toLowerCase().includes(q))
      )
    })

    const map = new Map<string, AlignedRow[]>()
    for (const r of filtered) {
      const sec = r.section_label || 'Electrical Characteristics'
      const list = map.get(sec) || []
      list.push(r)
      map.set(sec, list)
    }
    return Array.from(map.entries())
  }, [result.aligned_rows, search, onlyDiff, onlyCondDiff])

  const allSectionNames = grouped.map(([s]) => s)

  const toggleSection = (sec: string) => {
    setCollapsedSections((prev) => {
      const next = new Set(prev)
      if (next.has(sec)) next.delete(sec)
      else next.add(sec)
      return next
    })
  }

  const toggleAllSections = () => {
    if (collapsedSections.size >= allSectionNames.length) setCollapsedSections(new Set())
    else setCollapsedSections(new Set(allSectionNames))
  }

  const selectedCount = Object.values(manualSelection).filter(Boolean).length
  const unmatchedEntries = result.documents.map((d) => ({
    doc: d,
    params: result.unmatched_by_doc[d.doc_id] || [],
  }))
  const totalUnmatched = unmatchedEntries.reduce((s, e) => s + e.params.length, 0)

  const renderDirButton = (row: AlignedRow) => {
    const dir = row.better_direction
    const label = dir === 'lower' ? '越低越好' : dir === 'higher' ? '越高越好' : '中性'
    const cls =
      dir === 'lower'
        ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
        : dir === 'higher'
        ? 'bg-blue-50 text-blue-700 border-blue-200'
        : 'bg-slate-50 text-slate-500 border-slate-200'
    return (
      <button
        type="button"
        onClick={() => onToggleDirection(row.row_id, nextDirection(dir))}
        title={`点击切换优劣方向（当前：${label}）`}
        className={`inline-flex items-center gap-0.5 rounded border px-1.5 py-0.5 text-[10px] font-medium transition hover:opacity-80 ${cls}`}
      >
        {dir === 'lower' && <ArrowDown className="h-2.5 w-2.5" />}
        {dir === 'higher' && <ArrowUp className="h-2.5 w-2.5" />}
        {dir === 'neutral' && <Minus className="h-2.5 w-2.5" />}
        {label}
      </button>
    )
  }

  const renderCell = (row: AlignedRow, docId: string, p: RawParameter | null | undefined) => {
    if (!p) {
      return (
        <td key={docId} className="border-b border-l border-slate-200 px-3 py-2.5 text-center text-xs text-slate-300">
          —
        </td>
      )
    }
    const isBest = row.best_doc_ids.includes(docId)
    const nameDiff = p.raw_name.trim().toLowerCase() !== row.base_raw_name.trim().toLowerCase()
    const symDiff = p.raw_symbol && row.base_raw_symbol && p.raw_symbol.trim().toLowerCase() !== row.base_raw_symbol.trim().toLowerCase()
    const delta = row.deltas_vs_base[docId]

    return (
      <td key={docId} className={`border-b border-l border-slate-200 px-3 py-2.5 align-top transition ${isBest ? 'bg-emerald-50/70' : 'bg-white'}`}>
        {!compact && (nameDiff || symDiff) && (
          <div className="mb-1 flex flex-wrap items-center gap-1 text-[10px] text-slate-500">
            <span className="rounded bg-slate-100 px-1 py-0.5 font-medium text-slate-600">原标题</span>
            <span className="leading-tight">
              {p.raw_name}
              {symDiff ? ` (${p.raw_symbol})` : ''}
            </span>
          </div>
        )}

        <div className="flex flex-wrap items-baseline justify-between gap-1.5">
          {compact ? (
            <span className={`font-mono text-xs tabular-nums ${isBest ? 'font-bold text-emerald-800' : 'font-semibold text-slate-900'}`}>
              {p.display_primary}
            </span>
          ) : (
            <div className="flex flex-wrap items-baseline gap-x-2.5 gap-y-0.5 font-mono text-xs tabular-nums">
              {!isEmptyVal(p.raw_min) && (
                <span className="text-slate-600">
                  <span className="font-sans text-[10px] text-slate-400">Min </span>
                  {p.raw_min}
                </span>
              )}
              {!isEmptyVal(p.raw_typ) && (
                <span className={isBest ? 'font-bold text-emerald-800' : 'font-bold text-slate-900'}>
                  <span className="font-sans text-[10px] font-normal text-slate-400">Typ </span>
                  {p.raw_typ}
                </span>
              )}
              {!isEmptyVal(p.raw_max) && (
                <span className={isEmptyVal(p.raw_typ) && isBest ? 'font-bold text-emerald-800' : 'text-slate-700'}>
                  <span className="font-sans text-[10px] text-slate-400">Max </span>
                  {p.raw_max}
                </span>
              )}
              {!isEmptyVal(p.raw_unit) && (
                <span className="rounded bg-slate-100 px-1 py-0.5 text-[11px] font-semibold text-slate-700">
                  {p.raw_unit}
                </span>
              )}
            </div>
          )}

          {delta && delta !== '基准' && (
            <span className={`shrink-0 rounded px-1.5 py-0.5 font-mono text-[10px] font-semibold tabular-nums ${isBest ? 'bg-emerald-200/70 text-emerald-900' : 'bg-slate-100 text-slate-600'}`}>
              {delta}
            </span>
          )}
        </div>

        {!compact && (
          <div className="mt-1 flex items-end justify-between gap-2">
            <div className="text-[11px] leading-tight text-slate-500">
              {!isEmptyVal(p.raw_conditions) ? p.raw_conditions : ''}
            </div>
            <button
              type="button"
              onClick={() => onOpenSourcePage(docId, p.page)}
              className="inline-flex shrink-0 items-center gap-0.5 rounded px-1 py-0.5 font-mono text-[10px] text-slate-400 transition hover:bg-indigo-50 hover:text-indigo-600"
              title="点击查看原规格书对应页面"
            >
              P.{p.page}
              <ExternalLink className="h-2.5 w-2.5" />
            </button>
          </div>
        )}
      </td>
    )
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white px-4 py-2.5 shadow-sm">
        <div className="flex flex-wrap items-center gap-3">
          <div className="relative">
            <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="搜索参数标题 / 符号 / 条件..."
              className="w-56 rounded-lg border border-slate-200 bg-slate-50 py-1.5 pl-8 pr-3 text-xs focus:border-indigo-500 focus:bg-white focus:outline-none"
            />
          </div>
          <label className="flex cursor-pointer items-center gap-1.5 text-xs font-medium text-slate-700">
            <input type="checkbox" checked={onlyDiff} onChange={(e) => setOnlyDiff(e.target.checked)} className="h-3.5 w-3.5 accent-indigo-600" />
            仅看差异项
          </label>
          <label className="flex cursor-pointer items-center gap-1.5 text-xs font-medium text-amber-700">
            <input type="checkbox" checked={onlyCondDiff} onChange={(e) => setOnlyCondDiff(e.target.checked)} className="h-3.5 w-3.5 accent-amber-600" />
            仅看条件不同
          </label>
        </div>

        <div className="flex items-center gap-2">
          <div className="inline-flex rounded-lg border border-slate-200 bg-slate-50 p-0.5 text-[11px]">
            <button onClick={() => setCompact(false)} className={`rounded-md px-2.5 py-1 font-medium transition ${!compact ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-500 hover:text-slate-700'}`}>
              完整原格式
            </button>
            <button onClick={() => setCompact(true)} className={`rounded-md px-2.5 py-1 font-medium transition ${compact ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-500 hover:text-slate-700'}`}>
              紧凑数值
            </button>
          </div>
          <button onClick={toggleAllSections} className="rounded-lg border border-slate-200 px-2.5 py-1 text-[11px] font-medium text-slate-600 hover:bg-slate-50">
            {collapsedSections.size >= allSectionNames.length ? '展开全部' : '折叠全部'}
          </button>
        </div>
      </div>

      <div className="overflow-x-auto rounded-xl border border-slate-200 bg-white shadow-sm">
        <table className="w-full min-w-[920px] border-collapse text-left">
          <thead>
            <tr className="bg-slate-100/90 text-xs text-slate-700">
              <th className="sticky left-0 z-10 w-[250px] border-b border-slate-200 bg-slate-100 px-3 py-3 font-bold">
                原始参数标题（基准）
              </th>
              <th className="w-[95px] border-b border-l border-slate-200 px-2.5 py-3 text-center font-bold">符号</th>
              <th className="w-[155px] border-b border-l border-slate-200 px-2.5 py-3 font-bold">优劣 / 差异提示</th>
              {result.documents.map((doc, idx) => {
                const acc = DEVICE_ACCENTS[idx % DEVICE_ACCENTS.length]
                return (
                  <th key={doc.doc_id} className="min-w-[230px] border-b border-l border-slate-200 bg-white px-3 py-2.5" style={{ borderTopWidth: 3, borderTopColor: acc.hex }}>
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-mono text-xs font-bold text-slate-900">{doc.part_number}</span>
                      {doc.doc_id === result.base_doc_id && (
                        <span className="rounded bg-indigo-100 px-1.5 py-0.5 text-[10px] font-semibold text-indigo-700">基准</span>
                      )}
                    </div>
                    <div className="text-[10.5px] font-normal text-slate-500">{doc.manufacturer}</div>
                  </th>
                )
              })}
            </tr>
          </thead>
          <tbody>
            {grouped.length === 0 ? (
              <tr>
                <td colSpan={3 + result.documents.length} className="px-4 py-10 text-center text-sm text-slate-400">
                  当前筛选条件下无匹配参数
                </td>
              </tr>
            ) : (
              grouped.map(([section, rows]) => {
                const isCollapsed = collapsedSections.has(section)
                return (
                  <Fragment key={`sec_${section}`}>
                    <tr onClick={() => toggleSection(section)} className="cursor-pointer bg-slate-100/70 transition hover:bg-slate-200/60">
                      <td colSpan={3 + result.documents.length} className="border-b border-slate-200 px-3 py-1.5 text-xs font-bold text-slate-800">
                        <div className="flex items-center gap-1.5">
                          {isCollapsed ? <ChevronRight className="h-3.5 w-3.5 text-slate-500" /> : <ChevronDown className="h-3.5 w-3.5 text-slate-500" />}
                          <span>{section}</span>
                          <span className="rounded-full bg-white px-1.5 py-0.5 font-mono text-[10px] font-medium text-slate-500">{rows.length}</span>
                        </div>
                      </td>
                    </tr>
                    {!isCollapsed &&
                      rows.map((row) => (
                        <tr key={row.row_id} className="hover:bg-slate-50/40">
                          <td className="sticky left-0 z-10 border-b border-slate-200 bg-white px-3 py-2.5 align-top">
                            <div className="text-xs font-semibold text-slate-900">{row.base_raw_name}</div>
                            <div className="mt-1 flex flex-wrap gap-1">
                              {row.condition_mismatch && (
                                <span className="inline-flex items-center gap-0.5 rounded bg-amber-100 px-1.5 py-0.5 text-[10px] font-semibold text-amber-800" title={row.condition_diff_note}>
                                  <AlertTriangle className="h-2.5 w-2.5" />
                                  条件不同
                                </span>
                              )}
                              {row.unit_mismatch && (
                                <span className="inline-flex items-center gap-0.5 rounded bg-sky-100 px-1.5 py-0.5 text-[10px] font-semibold text-sky-800">
                                  <ArrowLeftRight className="h-2.5 w-2.5" />
                                  单位已换算对比
                                </span>
                              )}
                              {row.is_ai_aligned && (
                                <span className="inline-flex items-center gap-0.5 rounded bg-indigo-100 px-1.5 py-0.5 text-[10px] font-semibold text-indigo-700">
                                  <Sparkles className="h-2.5 w-2.5" />
                                  AI对齐
                                </span>
                              )}
                              {row.is_manual_aligned && (
                                <span className="inline-flex items-center gap-0.5 rounded bg-violet-100 px-1.5 py-0.5 text-[10px] font-semibold text-violet-700">
                                  <Link2 className="h-2.5 w-2.5" />
                                  手动对齐
                                </span>
                              )}
                            </div>
                          </td>
                          <td className="border-b border-l border-slate-200 px-2 py-2.5 text-center align-top font-mono text-xs text-slate-700">
                            {row.base_raw_symbol || '-'}
                          </td>
                          <td className="border-b border-l border-slate-200 px-2.5 py-2.5 align-top">
                            <div className="mb-1">{renderDirButton(row)}</div>
                            <div className="text-[10.5px] leading-snug text-slate-500">
                              {row.condition_mismatch ? (
                                <span className="text-amber-700">{row.condition_diff_note}</span>
                              ) : row.has_difference ? (
                                row.diff_summary
                              ) : (
                                '一致'
                              )}
                            </div>
                          </td>
                          {result.documents.map((doc) => renderCell(row, doc.doc_id, row.cells[doc.doc_id]))}
                        </tr>
                      ))}
                  </Fragment>
                )
              })
            )}
          </tbody>
        </table>
      </div>

      {totalUnmatched > 0 && (
        <div className="rounded-xl border border-slate-200 bg-white shadow-sm">
          <button
            type="button"
            onClick={() => setShowUnmatched((v) => !v)}
            className="flex w-full items-center justify-between px-4 py-3 text-left text-xs font-bold text-slate-800 hover:bg-slate-50"
          >
            <div className="flex items-center gap-2">
              {showUnmatched ? <ChevronDown className="h-4 w-4 text-slate-500" /> : <ChevronRight className="h-4 w-4 text-slate-500" />}
              <span>独有 / 未对齐参数（支持手动勾选合并为同一对比行）</span>
              <span className="rounded-full bg-slate-100 px-2 py-0.5 font-mono text-[10px] text-slate-600">共 {totalUnmatched} 项</span>
            </div>
            {selectedCount >= 2 && (
              <span
                onClick={(e) => {
                  e.stopPropagation()
                  onManualLink(manualSelection)
                  setManualSelection({})
                }}
                className="inline-flex items-center gap-1 rounded-lg bg-indigo-600 px-3 py-1 text-[11px] font-semibold text-white hover:bg-indigo-700"
              >
                <Link2 className="h-3 w-3" />
                将已选 {selectedCount} 项合并对齐
              </span>
            )}
          </button>

          {showUnmatched && (
            <div className="grid grid-cols-1 gap-3 border-t border-slate-200 p-4 md:grid-cols-2 lg:grid-cols-3">
              {unmatchedEntries.map(({ doc, params }, idx) => {
                const acc = DEVICE_ACCENTS[idx % DEVICE_ACCENTS.length]
                return (
                  <div key={doc.doc_id} className="rounded-lg border border-slate-200 bg-slate-50/60 p-3" style={{ borderTopWidth: 3, borderTopColor: acc.hex }}>
                    <div className="mb-2 flex items-center justify-between text-xs font-bold text-slate-800">
                      <span className="font-mono">{doc.part_number}</span>
                      <span className="text-[11px] font-normal text-slate-500">{params.length} 项</span>
                    </div>
                    {params.length === 0 ? (
                      <p className="text-[11px] text-slate-400">全部参数已对齐</p>
                    ) : (
                      <div className="space-y-1.5">
                        {params.map((p) => {
                          const checked = manualSelection[doc.doc_id] === p.param_id
                          return (
                            <label
                              key={p.param_id}
                              className={`flex cursor-pointer items-start gap-2 rounded border px-2.5 py-1.5 text-[11px] transition ${
                                checked ? 'border-indigo-400 bg-indigo-50' : 'border-slate-200 bg-white hover:border-slate-300'
                              }`}
                            >
                              <input
                                type="radio"
                                name={`manual_${doc.doc_id}`}
                                checked={checked}
                                onChange={() => setManualSelection((prev) => ({ ...prev, [doc.doc_id]: p.param_id }))}
                                className="mt-0.5 accent-indigo-600"
                              />
                              <div className="min-w-0 flex-1">
                                <div className="font-semibold text-slate-800">
                                  {p.raw_name}{' '}
                                  {p.raw_symbol && <span className="font-mono font-normal text-slate-500">({p.raw_symbol})</span>}
                                </div>
                                <div className="font-mono text-slate-600">
                                  {p.display_primary}
                                  {p.raw_conditions ? ` · ${p.raw_conditions}` : ''}
                                </div>
                              </div>
                            </label>
                          )
                        })}
                      </div>
                    )}
                  </div>
                )
              })}
            </div>
          )}
        </div>
      )}
    </div>
  )
}
