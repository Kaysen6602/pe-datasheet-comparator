import { useEffect, useMemo, useRef, useState } from 'react'
import {
  Columns2,
  Crop,
  ExternalLink,
  Layers,
  Maximize2,
  Move,
  Palette,
  RotateCcw,
  SplitSquareHorizontal,
  X,
} from 'lucide-react'
import type { ComparisonResult, ExtractedChart } from '../engine/types'
import { DEVICE_ACCENTS } from '../engine/types'

interface ChartStudioProps {
  result: ComparisonResult
  onOpenSourcePage: (docId: string, page: number, startCrop?: boolean) => void
}

type FlatChartItem = {
  chart: ExtractedChart
  partNumber: string
  manufacturer: string
  docIdx: number
}

export function ChartStudio({ result, onOpenSourcePage }: ChartStudioProps) {
  const [mode, setMode] = useState<'side_by_side' | 'overlay' | 'wipe'>('side_by_side')
  const [zoomChart, setZoomChart] = useState<FlatChartItem | null>(null)

  const allCharts = useMemo<FlatChartItem[]>(() => {
    const out: FlatChartItem[] = []
    result.documents.forEach((doc, idx) => {
      doc.charts.forEach((ch) => {
        out.push({ chart: ch, partNumber: doc.part_number, manufacturer: doc.manufacturer, docIdx: idx })
      })
    })
    return out
  }, [result.documents])

  const [layerAId, setLayerAId] = useState<string>('')
  const [layerBId, setLayerBId] = useState<string>('')
  const [dualTint, setDualTint] = useState(true)
  const [opacity, setOpacity] = useState(0.75)
  const [scaleX, setScaleX] = useState(1.0)
  const [scaleY, setScaleY] = useState(1.0)
  const [lockAspect, setLockAspect] = useState(true)
  const [offsetX, setOffsetX] = useState(0)
  const [offsetY, setOffsetY] = useState(0)
  const [wipePos, setWipePos] = useState(50)

  const dragRef = useRef<{ active: boolean; startX: number; startY: number; origX: number; origY: number }>({
    active: false, startX: 0, startY: 0, origX: 0, origY: 0,
  })

  useEffect(() => {
    if (allCharts.length === 0) return
    if (!allCharts.some((c) => c.chart.chart_id === layerAId)) {
      const firstGroup = result.chart_groups[0]
      if (firstGroup) {
        const picked: string[] = []
        for (const d of result.documents) {
          const cs = firstGroup.charts_by_doc[d.doc_id] || []
          if (cs[0]) picked.push(cs[0].chart_id)
        }
        setLayerAId(picked[0] || allCharts[0].chart.chart_id)
        setLayerBId(picked[1] || allCharts[1]?.chart.chart_id || allCharts[0].chart.chart_id)
        return
      }
      setLayerAId(allCharts[0].chart.chart_id)
      setLayerBId(allCharts[1]?.chart.chart_id || allCharts[0].chart.chart_id)
    }
  }, [allCharts, layerAId, result.chart_groups, result.documents])

  const layerA = allCharts.find((c) => c.chart.chart_id === layerAId)
  const layerB = allCharts.find((c) => c.chart.chart_id === layerBId)

  const resetTransform = () => {
    setOpacity(0.75)
    setScaleX(1.0)
    setScaleY(1.0)
    setOffsetX(0)
    setOffsetY(0)
    setWipePos(50)
  }

  const jumpToOverlay = (cA: ExtractedChart, cB: ExtractedChart, targetMode: 'overlay' | 'wipe' = 'overlay') => {
    setLayerAId(cA.chart_id)
    setLayerBId(cB.chart_id)
    resetTransform()
    setMode(targetMode)
  }

  const filterA = dualTint ? 'grayscale(1) contrast(1.4) brightness(1.02) sepia(1) hue-rotate(155deg) saturate(4)' : 'none'
  const filterB = dualTint ? 'grayscale(1) contrast(1.4) brightness(1.02) sepia(1) hue-rotate(320deg) saturate(4)' : 'none'

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white px-4 py-2.5 shadow-sm">
        <div className="inline-flex rounded-lg border border-slate-200 bg-slate-50 p-0.5 text-xs">
          <button onClick={() => setMode('side_by_side')} className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 font-medium transition ${mode === 'side_by_side' ? 'bg-white text-indigo-700 shadow-sm' : 'text-slate-600 hover:text-slate-900'}`}>
            <Columns2 className="h-3.5 w-3.5" />
            并排对比
          </button>
          <button onClick={() => setMode('overlay')} className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 font-medium transition ${mode === 'overlay' ? 'bg-white text-indigo-700 shadow-sm' : 'text-slate-600 hover:text-slate-900'}`}>
            <Layers className="h-3.5 w-3.5" />
            叠图校准
          </button>
          <button onClick={() => setMode('wipe')} className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 font-medium transition ${mode === 'wipe' ? 'bg-white text-indigo-700 shadow-sm' : 'text-slate-600 hover:text-slate-900'}`}>
            <SplitSquareHorizontal className="h-3.5 w-3.5" />
            卷帘拉幕
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-2 text-xs">
          <span className="text-slate-500">手动补图:</span>
          {result.documents.map((doc, idx) => {
            const acc = DEVICE_ACCENTS[idx % DEVICE_ACCENTS.length]
            return (
              <button
                key={doc.doc_id}
                onClick={() => onOpenSourcePage(doc.doc_id, Math.min(2, doc.page_count), true)}
                className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1 font-mono text-[11px] font-medium text-slate-700 transition hover:bg-slate-50"
                style={{ borderLeftWidth: 3, borderLeftColor: acc.hex }}
              >
                <Crop className="h-3 w-3 text-slate-500" />
                {doc.part_number}
              </button>
            )
          })}
        </div>
      </div>

      {mode === 'side_by_side' && (
        <div className="space-y-5">
          {result.chart_groups.length === 0 && (
            <div className="rounded-xl border border-slate-200 bg-white p-10 text-center text-sm text-slate-500">
              尚未检测到自动对齐的曲线组，请点击上方“手动补图”从原 PDF 框选曲线图。
            </div>
          )}

          {result.chart_groups.map((grp) => {
            const pairChoices: ExtractedChart[] = []
            result.documents.forEach((d) => {
              const first = (grp.charts_by_doc[d.doc_id] || [])[0]
              if (first) pairChoices.push(first)
            })
            return (
              <div key={grp.group_id} className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 bg-slate-50 px-4 py-2.5">
                  <span className="text-sm font-bold text-slate-900">{grp.group_title}</span>
                  {pairChoices.length >= 2 && (
                    <div className="flex items-center gap-2">
                      <button onClick={() => jumpToOverlay(pairChoices[0], pairChoices[1], 'overlay')} className="inline-flex items-center gap-1 rounded-lg bg-indigo-50 px-2.5 py-1 text-[11px] font-semibold text-indigo-700 hover:bg-indigo-100">
                        <Layers className="h-3 w-3" />
                        叠图对比前两项
                      </button>
                      <button onClick={() => jumpToOverlay(pairChoices[0], pairChoices[1], 'wipe')} className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-[11px] font-medium text-slate-700 hover:bg-slate-50">
                        <SplitSquareHorizontal className="h-3 w-3" />
                        卷帘对比
                      </button>
                    </div>
                  )}
                </div>

                <div className="grid gap-4 p-4" style={{ gridTemplateColumns: `repeat(${Math.min(3, Math.max(2, result.documents.length))}, minmax(0, 1fr))` }}>
                  {result.documents.map((doc, idx) => {
                    const acc = DEVICE_ACCENTS[idx % DEVICE_ACCENTS.length]
                    const charts = grp.charts_by_doc[doc.doc_id] || []
                    if (!charts.length) {
                      return (
                        <div key={doc.doc_id} className="flex min-h-[180px] flex-col items-center justify-center gap-2 rounded-lg border border-dashed border-slate-200 bg-slate-50/70 p-4 text-center">
                          <span className="font-mono text-xs font-bold text-slate-600">{doc.part_number}</span>
                          <span className="text-xs text-slate-400">未自动匹配到该曲线</span>
                          <button onClick={() => onOpenSourcePage(doc.doc_id, Math.min(2, doc.page_count), true)} className="inline-flex items-center gap-1 rounded border border-slate-300 bg-white px-2.5 py-1 text-[11px] text-slate-600 hover:bg-slate-100">
                            <Crop className="h-3 w-3" /> 手动框选
                          </button>
                        </div>
                      )
                    }
                    const ch = charts[0]
                    return (
                      <div key={doc.doc_id} className="flex flex-col rounded-lg border border-slate-200 bg-white p-2.5" style={{ borderTopWidth: 3, borderTopColor: acc.hex }}>
                        <div className="mb-2 flex items-center justify-between gap-2 text-xs">
                          <span className="font-mono font-bold text-slate-900">{doc.part_number}</span>
                          <div className="flex items-center gap-1">
                            {ch.is_manual && <span className="rounded bg-violet-100 px-1 py-0.5 text-[10px] font-medium text-violet-700">手动截取</span>}
                            <button onClick={() => onOpenSourcePage(doc.doc_id, ch.page)} className="inline-flex items-center gap-0.5 rounded px-1 py-0.5 font-mono text-[10px] text-slate-500 hover:bg-indigo-50 hover:text-indigo-600">
                              P.{ch.page}
                              <ExternalLink className="h-2.5 w-2.5" />
                            </button>
                            <button onClick={() => setZoomChart({ chart: ch, partNumber: doc.part_number, manufacturer: doc.manufacturer, docIdx: idx })} className="rounded p-0.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700">
                              <Maximize2 className="h-3.5 w-3.5" />
                            </button>
                          </div>
                        </div>
                        <button type="button" onClick={() => setZoomChart({ chart: ch, partNumber: doc.part_number, manufacturer: doc.manufacturer, docIdx: idx })} className="overflow-hidden rounded border border-slate-100 bg-white">
                          <img src={ch.imageDataUrl} alt={ch.caption} className="h-auto w-full object-contain" />
                        </button>
                        <div className="mt-2 text-[11px] leading-snug text-slate-600">{ch.caption}</div>
                      </div>
                    )
                  })}
                </div>
              </div>
            )
          })}

          {Object.values(result.unmatched_charts).some((list) => list.length > 0) && (
            <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
              <h3 className="mb-3 text-xs font-bold text-slate-700">其他已提取图表（未自动分组）</h3>
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
                {result.documents.flatMap((doc, idx) =>
                  (result.unmatched_charts[doc.doc_id] || []).map((ch) => (
                    <div key={ch.chart_id} className="rounded-lg border border-slate-200 p-2.5">
                      <div className="mb-1 flex justify-between text-[11px]">
                        <b className="font-mono">{doc.part_number}</b>
                        <span className="text-slate-400">P.{ch.page}</span>
                      </div>
                      <img src={ch.imageDataUrl} alt={ch.caption} className="h-auto w-full cursor-pointer rounded border border-slate-100" onClick={() => setZoomChart({ chart: ch, partNumber: doc.part_number, manufacturer: doc.manufacturer, docIdx: idx })} />
                      <div className="mt-1.5 text-[11px] text-slate-600">{ch.caption}</div>
                    </div>
                  ))
                )}
              </div>
            </div>
          )}
        </div>
      )}

      {(mode === 'overlay' || mode === 'wipe') && (
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-[1fr_320px]">
          <div className="flex flex-col overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
            <div className="flex items-center justify-between border-b border-slate-200 bg-slate-50 px-4 py-2 text-xs">
              <div className="flex items-center gap-3">
                {layerA && (
                  <span className="inline-flex items-center gap-1.5">
                    <span className="h-2.5 w-2.5 rounded-full" style={{ backgroundColor: dualTint ? '#0891b2' : DEVICE_ACCENTS[layerA.docIdx % DEVICE_ACCENTS.length].hex }} />
                    <b className="font-mono">A: {layerA.partNumber}</b>
                    <span className="text-slate-500">{layerA.chart.figure_number}</span>
                  </span>
                )}
                <span className="text-slate-300">vs</span>
                {layerB && (
                  <span className="inline-flex items-center gap-1.5">
                    <span className="h-2.5 w-2.5 rounded-full" style={{ backgroundColor: dualTint ? '#e11d48' : DEVICE_ACCENTS[layerB.docIdx % DEVICE_ACCENTS.length].hex }} />
                    <b className="font-mono">B: {layerB.partNumber}</b>
                    <span className="text-slate-500">{layerB.chart.figure_number}</span>
                  </span>
                )}
              </div>
              {mode === 'overlay' && (
                <span className="inline-flex items-center gap-1 text-[11px] text-slate-400">
                  <Move className="h-3 w-3" />
                  可直接拖拽画面微调 Layer B
                </span>
              )}
            </div>

            {layerA && layerB ? (
              <div
                className={`relative flex min-h-[460px] select-none items-center justify-center overflow-hidden bg-white p-6 ${mode === 'overlay' ? 'cursor-move' : ''}`}
                onMouseDown={(e) => {
                  if (mode !== 'overlay') return
                  dragRef.current = { active: true, startX: e.clientX, startY: e.clientY, origX: offsetX, origY: offsetY }
                }}
                onMouseMove={(e) => {
                  if (!dragRef.current.active || mode !== 'overlay') return
                  setOffsetX(Math.round(dragRef.current.origX + (e.clientX - dragRef.current.startX)))
                  setOffsetY(Math.round(dragRef.current.origY + (e.clientY - dragRef.current.startY)))
                }}
                onMouseUp={() => { dragRef.current.active = false }}
                onMouseLeave={() => { dragRef.current.active = false }}
              >
                <div className="relative w-full max-w-[740px]">
                  <img src={layerA.chart.imageDataUrl} alt={layerA.chart.caption} draggable={false} className="block h-auto w-full bg-white" style={{ filter: mode === 'overlay' ? filterA : 'none' }} />
                  {mode === 'overlay' ? (
                    <img
                      src={layerB.chart.imageDataUrl}
                      alt={layerB.chart.caption}
                      draggable={false}
                      className="pointer-events-none absolute inset-0 h-full w-full object-contain"
                      style={{
                        opacity,
                        filter: filterB,
                        mixBlendMode: 'multiply',
                        transform: `translate(${offsetX}px, ${offsetY}px) scale(${scaleX}, ${scaleY})`,
                        transformOrigin: 'center center',
                      }}
                    />
                  ) : (
                    <>
                      <div className="pointer-events-none absolute inset-0 overflow-hidden bg-white" style={{ clipPath: `inset(0 0 0 ${wipePos}%)` }}>
                        <img src={layerB.chart.imageDataUrl} alt={layerB.chart.caption} draggable={false} className="h-full w-full object-contain" />
                      </div>
                      <div className="pointer-events-none absolute bottom-0 top-0 w-0.5 bg-indigo-600 shadow" style={{ left: `${wipePos}%` }}>
                        <div className="absolute left-1/2 top-1/2 flex h-7 w-7 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full border border-indigo-600 bg-white text-[10px] font-bold text-indigo-700 shadow">
                          ⇔
                        </div>
                      </div>
                    </>
                  )}
                </div>
              </div>
            ) : (
              <div className="flex h-[360px] items-center justify-center text-sm text-slate-400">
                请先在右侧选择需要比对的两张曲线图
              </div>
            )}
          </div>

          <div className="space-y-4 rounded-xl border border-slate-200 bg-white p-4 text-xs shadow-sm">
            <div>
              <label className="mb-1 block font-bold text-slate-700">Layer A（底图）</label>
              <select value={layerAId} onChange={(e) => setLayerAId(e.target.value)} className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-2 text-xs">
                {allCharts.map((item) => (
                  <option key={item.chart.chart_id} value={item.chart.chart_id}>
                    [{item.partNumber}] {item.chart.caption}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="mb-1 block font-bold text-slate-700">Layer B（叠层）</label>
              <select value={layerBId} onChange={(e) => setLayerBId(e.target.value)} className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-2 text-xs">
                {allCharts.map((item) => (
                  <option key={item.chart.chart_id} value={item.chart.chart_id}>
                    [{item.partNumber}] {item.chart.caption}
                  </option>
                ))}
              </select>
            </div>

            {mode === 'overlay' ? (
              <>
                <label className="flex cursor-pointer items-center justify-between rounded-lg border border-slate-200 bg-slate-50 px-3 py-2">
                  <span className="inline-flex items-center gap-1.5 font-semibold text-slate-700">
                    <Palette className="h-3.5 w-3.5 text-indigo-600" />
                    双色去白底（青 vs 玫红）
                  </span>
                  <input type="checkbox" checked={dualTint} onChange={(e) => setDualTint(e.target.checked)} className="h-4 w-4 accent-indigo-600" />
                </label>
                <div className="space-y-3 border-t border-slate-100 pt-3">
                  <div>
                    <div className="mb-1 flex justify-between">
                      <span className="text-slate-600">Layer B 透明度</span>
                      <span className="font-mono font-semibold">{Math.round(opacity * 100)}%</span>
                    </div>
                    <input type="range" min={0.1} max={1} step={0.02} value={opacity} onChange={(e) => setOpacity(Number(e.target.value))} className="w-full" />
                  </div>
                  <label className="flex cursor-pointer items-center gap-2 text-[11px] text-slate-600">
                    <input type="checkbox" checked={lockAspect} onChange={(e) => setLockAspect(e.target.checked)} className="accent-indigo-600" />
                    锁定 X/Y 等比缩放
                  </label>
                  <div>
                    <div className="mb-1 flex justify-between">
                      <span className="text-slate-600">缩放 X</span>
                      <span className="font-mono font-semibold">{scaleX.toFixed(2)}×</span>
                    </div>
                    <input type="range" min={0.5} max={1.6} step={0.01} value={scaleX} onChange={(e) => { const v = Number(e.target.value); setScaleX(v); if (lockAspect) setScaleY(v) }} className="w-full" />
                  </div>
                  {!lockAspect && (
                    <div>
                      <div className="mb-1 flex justify-between">
                        <span className="text-slate-600">缩放 Y</span>
                        <span className="font-mono font-semibold">{scaleY.toFixed(2)}×</span>
                      </div>
                      <input type="range" min={0.5} max={1.6} step={0.01} value={scaleY} onChange={(e) => setScaleY(Number(e.target.value))} className="w-full" />
                    </div>
                  )}
                  <div>
                    <div className="mb-1 flex justify-between">
                      <span className="text-slate-600">水平偏移 X</span>
                      <span className="font-mono font-semibold">{offsetX} px</span>
                    </div>
                    <input type="range" min={-200} max={200} step={1} value={offsetX} onChange={(e) => setOffsetX(Number(e.target.value))} className="w-full" />
                  </div>
                  <div>
                    <div className="mb-1 flex justify-between">
                      <span className="text-slate-600">垂直偏移 Y</span>
                      <span className="font-mono font-semibold">{offsetY} px</span>
                    </div>
                    <input type="range" min={-200} max={200} step={1} value={offsetY} onChange={(e) => setOffsetY(Number(e.target.value))} className="w-full" />
                  </div>
                </div>
              </>
            ) : (
              <div className="space-y-3 border-t border-slate-100 pt-3">
                <div>
                  <div className="mb-1 flex justify-between">
                    <span className="text-slate-600">卷帘分割位置</span>
                    <span className="font-mono font-semibold">{wipePos}%</span>
                  </div>
                  <input type="range" min={0} max={100} step={1} value={wipePos} onChange={(e) => setWipePos(Number(e.target.value))} className="w-full" />
                </div>
              </div>
            )}

            <button type="button" onClick={resetTransform} className="flex w-full items-center justify-center gap-1.5 rounded-lg border border-slate-200 bg-slate-50 py-2 font-medium text-slate-700 hover:bg-slate-100">
              <RotateCcw className="h-3.5 w-3.5" />
              重置对齐参数
            </button>
          </div>
        </div>
      )}

      {zoomChart && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/70 p-6 backdrop-blur-sm" onClick={() => setZoomChart(null)}>
          <div className="max-h-[90vh] w-full max-w-4xl overflow-auto rounded-2xl bg-white p-5 shadow-2xl" onClick={(e) => e.stopPropagation()}>
            <div className="mb-3 flex items-center justify-between border-b border-slate-200 pb-2.5">
              <div>
                <div className="font-mono text-sm font-bold text-slate-900">
                  {zoomChart.partNumber} · {zoomChart.chart.figure_number} (P.{zoomChart.chart.page})
                </div>
                <div className="text-xs text-slate-500">{zoomChart.chart.caption}</div>
              </div>
              <button onClick={() => setZoomChart(null)} className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-800">
                <X className="h-5 w-5" />
              </button>
            </div>
            <img src={zoomChart.chart.imageDataUrl} alt={zoomChart.chart.caption} className="mx-auto h-auto max-h-[72vh] w-auto object-contain" />
          </div>
        </div>
      )}
    </div>
  )
}
