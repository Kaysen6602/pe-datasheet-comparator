import { useState } from 'react'
import { BarChart3, LineChart, Loader2 } from 'lucide-react'
import { enhanceComparison } from './engine/aiAdapter'
import { buildComparison } from './engine/comparator'
import { cropManualChartInBrowser, parseDatasheetInBrowser } from './engine/pdfParser'
import {
  CATEGORY_OPTIONS,
  DEFAULT_AI_CONFIG,
  SAMPLE_GROUPS,
  type AIConfig,
  type BetterDirection,
  type ComparisonResult,
  type ComponentCategory,
  type ManualLinkParams,
  type ParsedDatasheet,
} from './engine/types'
import { AISettingsModal } from './components/AISettingsModal'
import { ChartStudio } from './components/ChartStudio'
import { DeviceOverviewBar } from './components/DeviceOverviewBar'
import { Header } from './components/Header'
import { ParameterTable } from './components/ParameterTable'
import { SourcePageModal } from './components/SourcePageModal'
import { UploadZone } from './components/UploadZone'

const AI_STORAGE_KEY = 'pe_comparator_web_ai_v1'

export default function App() {
  const [selectedCategory, setSelectedCategory] = useState<ComponentCategory>('auto')
  const [aiConfig, setAiConfig] = useState<AIConfig>(() => {
    try {
      const saved = localStorage.getItem(AI_STORAGE_KEY)
      return saved ? { ...DEFAULT_AI_CONFIG, ...JSON.parse(saved) } : DEFAULT_AI_CONFIG
    } catch {
      return DEFAULT_AI_CONFIG
    }
  })

  const [docs, setDocs] = useState<ParsedDatasheet[]>([])
  const [baseDocId, setBaseDocId] = useState<string>('')
  const [directionOverrides, setDirectionOverrides] = useState<Record<string, BetterDirection>>({})
  const [manualLinks, setManualLinks] = useState<ManualLinkParams[]>([])
  const [result, setResult] = useState<ComparisonResult | null>(null)

  const [activeTab, setActiveTab] = useState<'params' | 'charts'>('params')
  const [loading, setLoading] = useState(false)
  const [loadingMessage, setLoadingMessage] = useState('')
  const [error, setError] = useState('')

  const [aiModalOpen, setAiModalOpen] = useState(false)
  const [sourceModal, setSourceModal] = useState<{
    docId: string
    page: number
    cropMode: boolean
  } | null>(null)

  const handleSaveAI = (cfg: AIConfig) => {
    setAiConfig(cfg)
    try {
      localStorage.setItem(AI_STORAGE_KEY, JSON.stringify(cfg))
    } catch {
      // ignore storage errors
    }
  }

  const runBuild = async (
    nextDocs: ParsedDatasheet[],
    nextBaseId: string,
    nextCat: ComponentCategory,
    nextDirs: Record<string, BetterDirection>,
    nextLinks: ManualLinkParams[],
    runAI = false,
  ) => {
    let cmp = buildComparison(nextDocs, nextBaseId, nextCat, nextDirs, nextLinks)
    if (runAI && aiConfig.enabled) {
      setLoadingMessage('正在执行可选 AI 语义增强...')
      cmp = await enhanceComparison(nextDocs, cmp, aiConfig)
    }
    setDocs(nextDocs)
    setBaseDocId(cmp.base_doc_id)
    setDirectionOverrides(nextDirs)
    setManualLinks(nextLinks)
    setResult(cmp)
  }

  const handleCompareFiles = async (files: File[]) => {
    setError('')
    setLoading(true)
    try {
      const parsed: ParsedDatasheet[] = []
      for (let i = 0; i < files.length; i++) {
        setLoadingMessage(`正在浏览器内解析 (${i + 1}/${files.length}): ${files[i].name}`)
        const buf = await files[i].arrayBuffer()
        const doc = await parseDatasheetInBrowser(new Uint8Array(buf), files[i].name, selectedCategory)
        parsed.push(doc)
      }
      await runBuild(parsed, parsed[0].doc_id, selectedCategory, {}, [], true)
      setActiveTab('params')
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e))
    } finally {
      setLoading(false)
      setLoadingMessage('')
    }
  }

  const handleLoadSample = async (groupId: string) => {
    const grp = SAMPLE_GROUPS.find((g) => g.group_id === groupId)
    if (!grp) return
    setError('')
    setLoading(true)
    try {
      const parsed: ParsedDatasheet[] = []
      for (let i = 0; i < grp.files.length; i++) {
        const fname = grp.files[i]
        setLoadingMessage(`正在本地解析示例 (${i + 1}/${grp.files.length}): ${fname}`)
        const resp = await fetch(`./samples/${encodeURIComponent(fname)}`)
        if (!resp.ok) throw new Error(`加载示例失败: ${fname} (HTTP ${resp.status})`)
        const buf = await resp.arrayBuffer()
        const doc = await parseDatasheetInBrowser(new Uint8Array(buf), fname, grp.category)
        parsed.push(doc)
      }
      await runBuild(parsed, parsed[0].doc_id, grp.category, {}, [], true)
      setActiveTab('params')
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e))
    } finally {
      setLoading(false)
      setLoadingMessage('')
    }
  }

  const handleSetBaseline = async (docId: string) => {
    if (!result) return
    await runBuild(docs, docId, result.category, directionOverrides, manualLinks, false)
  }

  const handleToggleDirection = async (rowId: string, nextDir: BetterDirection) => {
    if (!result) return
    const nextDirs = { ...directionOverrides, [rowId]: nextDir }
    await runBuild(docs, baseDocId, result.category, nextDirs, manualLinks, false)
  }

  const handleManualLink = async (paramIdsByDoc: Record<string, string>) => {
    if (!result) return
    const nextLinks = [...manualLinks, { param_ids_by_doc: paramIdsByDoc }]
    await runBuild(docs, baseDocId, result.category, directionOverrides, nextLinks, false)
  }

  const handleAddFiles = async (files: File[]) => {
    if (!result) return
    setError('')
    setLoading(true)
    try {
      const added: ParsedDatasheet[] = []
      for (let i = 0; i < files.length; i++) {
        setLoadingMessage(`正在追加解析 (${i + 1}/${files.length}): ${files[i].name}`)
        const buf = await files[i].arrayBuffer()
        added.push(await parseDatasheetInBrowser(new Uint8Array(buf), files[i].name, result.category))
      }
      const nextDocs = [...docs, ...added]
      await runBuild(nextDocs, baseDocId, result.category, directionOverrides, manualLinks, false)
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e))
    } finally {
      setLoading(false)
      setLoadingMessage('')
    }
  }

  const handleSaveCrop = async (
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
  ) => {
    if (!result) return
    const target = docs.find((d) => d.doc_id === docId)
    if (!target) return
    const chart = await cropManualChartInBrowser(
      target.pdfBytes,
      docId,
      payload.page,
      [payload.x0, payload.y0, payload.x1, payload.y1],
      payload.caption,
      payload.curve_category,
    )
    const nextDocs = docs.map((d) =>
      d.doc_id === docId ? { ...d, charts: [...d.charts, chart] } : d
    )
    await runBuild(nextDocs, baseDocId, result.category, directionOverrides, manualLinks, false)
    setActiveTab('charts')
  }

  const sourceDoc =
    result && sourceModal
      ? result.documents.find((d) => d.doc_id === sourceModal.docId) || null
      : null

  return (
    <div className="min-h-screen bg-slate-50">
      <Header
        aiConfig={aiConfig}
        result={result}
        onOpenAI={() => setAiModalOpen(true)}
        onReset={() => {
          setDocs([])
          setResult(null)
          setDirectionOverrides({})
          setManualLinks([])
          setError('')
        }}
      />

      {!result ? (
        <UploadZone
          categories={CATEGORY_OPTIONS}
          samples={SAMPLE_GROUPS}
          selectedCategory={selectedCategory}
          onCategoryChange={setSelectedCategory}
          onStartCompare={handleCompareFiles}
          onLoadSample={handleLoadSample}
          loading={loading}
          loadingMessage={loadingMessage}
          error={error}
        />
      ) : (
        <main className="mx-auto max-w-[1600px] space-y-4 px-5 py-5">
          {loading && (
            <div className="fixed bottom-5 right-5 z-40 inline-flex items-center gap-2 rounded-full bg-slate-900 px-4 py-2 text-xs font-medium text-white shadow-lg">
              <Loader2 className="h-3.5 w-3.5 animate-spin text-indigo-300" />
              {loadingMessage || '处理中...'}
            </div>
          )}

          {error && (
            <div className="rounded-lg border border-rose-200 bg-rose-50 px-4 py-2.5 text-xs text-rose-700">
              {error}
            </div>
          )}

          <DeviceOverviewBar
            result={result}
            onSetBaseline={handleSetBaseline}
            onAddFiles={handleAddFiles}
            onOpenSourcePage={(docId, page) => setSourceModal({ docId, page, cropMode: false })}
          />

          <div className="flex items-center justify-between border-b border-slate-200">
            <div className="flex gap-1">
              <button
                onClick={() => setActiveTab('params')}
                className={`inline-flex items-center gap-2 border-b-2 px-4 py-2.5 text-sm font-semibold transition ${
                  activeTab === 'params'
                    ? 'border-indigo-600 text-indigo-700'
                    : 'border-transparent text-slate-500 hover:text-slate-800'
                }`}
              >
                <BarChart3 className="h-4 w-4" />
                参数矩阵对比（原格式）
                <span className="rounded-full bg-slate-100 px-2 py-0.5 font-mono text-[11px] text-slate-600">
                  {result.stats.aligned_count ?? 0}
                </span>
              </button>
              <button
                onClick={() => setActiveTab('charts')}
                className={`inline-flex items-center gap-2 border-b-2 px-4 py-2.5 text-sm font-semibold transition ${
                  activeTab === 'charts'
                    ? 'border-indigo-600 text-indigo-700'
                    : 'border-transparent text-slate-500 hover:text-slate-800'
                }`}
              >
                <LineChart className="h-4 w-4" />
                特性曲线对比与叠图
                <span className="rounded-full bg-slate-100 px-2 py-0.5 font-mono text-[11px] text-slate-600">
                  {result.stats.total_chart_count ?? 0}
                </span>
              </button>
            </div>
          </div>

          {activeTab === 'params' ? (
            <ParameterTable
              result={result}
              onToggleDirection={handleToggleDirection}
              onOpenSourcePage={(docId, page) => setSourceModal({ docId, page, cropMode: false })}
              onManualLink={handleManualLink}
            />
          ) : (
            <ChartStudio
              result={result}
              onOpenSourcePage={(docId, page, startCrop = false) => setSourceModal({ docId, page, cropMode: startCrop })}
            />
          )}
        </main>
      )}

      <AISettingsModal
        open={aiModalOpen}
        config={aiConfig}
        onSave={handleSaveAI}
        onClose={() => setAiModalOpen(false)}
      />

      <SourcePageModal
        doc={sourceDoc}
        initialPage={sourceModal?.page ?? 1}
        initialCropMode={sourceModal?.cropMode ?? false}
        onClose={() => setSourceModal(null)}
        onSaveCrop={handleSaveCrop}
      />
    </div>
  )
}
