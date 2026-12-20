import {
  CATEGORY_LABELS,
  type AlignedChartGroup,
  type AlignedRow,
  type BetterDirection,
  type ComparisonResult,
  type ComponentCategory,
  type ExtractedChart,
  type ManualLinkParams,
  type ParsedDatasheet,
  type RawParameter,
} from './types'
import {
  CURVE_TAXONOMY,
  computeDerivedMetrics,
  extractConditionKV,
  getCanonicalDef,
  normalizeParameterComputeLayer,
} from './ontology'

function normStr(s: string): string {
  return (s || '').toLowerCase().replace(/[^a-z0-9\u4e00-\u9fa5]+/g, '')
}

function detectConditionMismatch(cells: Record<string, RawParameter | null>): { mismatch: boolean; note: string } {
  const kvs: Array<Record<string, string>> = []
  for (const p of Object.values(cells)) {
    if (p?.raw_conditions) {
      const kv = extractConditionKV(p.raw_conditions)
      if (Object.keys(kv).length > 0) kvs.push(kv)
    }
  }
  if (kvs.length < 2) return { mismatch: false, note: '' }
  const allKeys = new Set<string>()
  kvs.forEach((kv) => Object.keys(kv).forEach((k) => allKeys.add(k)))
  const diffs: string[] = []
  for (const k of Array.from(allKeys).sort()) {
    const vals = new Set(kvs.map((kv) => kv[k]).filter(Boolean))
    if (vals.size > 1) {
      diffs.push(`${k}: ${Array.from(vals).sort().join(' vs ')}`)
    }
  }
  return diffs.length ? { mismatch: true, note: diffs.join('; ') } : { mismatch: false, note: '' }
}

export function evaluateRowMetrics(
  row: AlignedRow,
  baseDocId: string,
  directionOverride?: BetterDirection,
): AlignedRow {
  if (directionOverride !== undefined) row.better_direction = directionOverride

  const normUnits = new Set<string>()
  const rawUnits = new Set<string>()
  const vals: Record<string, number> = {}

  for (const [docId, p] of Object.entries(row.cells)) {
    if (!p) continue
    const ru = (p.raw_unit || '').trim()
    if (ru && !['-', '—', '–'].includes(ru)) rawUnits.add(ru)
    if (p.norm_unit) normUnits.add(p.norm_unit.trim())
    if (p.compare_value_si !== null) vals[docId] = p.compare_value_si
  }

  row.unit_mismatch = rawUnits.size > 1

  const cond = detectConditionMismatch(row.cells)
  row.condition_mismatch = cond.mismatch
  row.condition_diff_note = cond.note

  row.best_doc_ids = []
  row.deltas_vs_base = {}
  row.has_difference = cond.mismatch
  row.diff_summary = ''

  const entries = Object.entries(vals)
  if (entries.length >= 2 && normUnits.size <= 1) {
    const nums = entries.map(([, v]) => v)
    const vmin = Math.min(...nums)
    const vmax = Math.max(...nums)
    const scale = Math.max(Math.abs(vmin), Math.abs(vmax), 1e-30)

    if (Math.abs(vmax - vmin) > 1e-9 * scale) {
      row.has_difference = true
      if (row.better_direction === 'lower') {
        row.best_doc_ids = entries.filter(([, v]) => Math.abs(v - vmin) <= 1e-7 * scale).map(([id]) => id)
      } else if (row.better_direction === 'higher') {
        row.best_doc_ids = entries.filter(([, v]) => Math.abs(v - vmax) <= 1e-7 * scale).map(([id]) => id)
      }
    }

    const baseVal = vals[baseDocId]
    if (baseVal !== undefined && Math.abs(baseVal) > 1e-15) {
      for (const [id, v] of entries) {
        if (id === baseDocId) {
          row.deltas_vs_base[id] = '基准'
        } else {
          const pct = ((v - baseVal) / Math.abs(baseVal)) * 100
          row.deltas_vs_base[id] = Math.abs(pct) < 0.05 ? '持平' : `${pct >= 0 ? '+' : ''}${pct.toFixed(1)}%`
        }
      }
      const nonZero = Object.entries(row.deltas_vs_base)
        .filter(([id, txt]) => id !== baseDocId && txt !== '持平')
        .map(([, txt]) => txt)
      if (nonZero.length) {
        row.diff_summary = `相对基准: ${nonZero.join(', ')}`
      }
    } else if (row.has_difference) {
      row.diff_summary = '数值存在差异'
    }
  } else if (entries.length === 1) {
    row.diff_summary = '仅部分器件提供'
  }

  if (cond.mismatch) {
    row.diff_summary = row.diff_summary ? `${row.diff_summary} · 条件不同` : `测试条件不同 (${cond.note})`
  }
  return row
}

function alignCharts(docs: ParsedDatasheet[]): {
  groups: AlignedChartGroup[]
  unmatched: Record<string, ExtractedChart[]>
} {
  const orderMap = new Map<string, number>()
  const labelMap = new Map<string, string>()
  CURVE_TAXONOMY.forEach((item, idx) => {
    orderMap.set(item.key, idx)
    labelMap.set(item.key, item.label)
  })

  const byCat = new Map<string, Record<string, ExtractedChart[]>>()
  const unmatched: Record<string, ExtractedChart[]> = {}
  docs.forEach((d) => (unmatched[d.doc_id] = []))

  for (const d of docs) {
    for (const ch of d.charts) {
      if (ch.curve_category && ch.curve_category !== 'other') {
        if (!byCat.has(ch.curve_category)) byCat.set(ch.curve_category, {})
        const rec = byCat.get(ch.curve_category)!
        if (!rec[d.doc_id]) rec[d.doc_id] = []
        rec[d.doc_id].push(ch)
      } else {
        unmatched[d.doc_id].push(ch)
      }
    }
  }

  const groups: AlignedChartGroup[] = []
  const sortedCats = Array.from(byCat.keys()).sort((a, b) => (orderMap.get(a) ?? 999) - (orderMap.get(b) ?? 999))
  for (const cat of sortedCats) {
    const rec = byCat.get(cat)!
    const fullMap: Record<string, ExtractedChart[]> = {}
    let present = 0
    for (const d of docs) {
      const list = rec[d.doc_id] || []
      fullMap[d.doc_id] = list
      if (list.length) present += 1
    }
    if (present >= 2) {
      groups.push({
        group_id: `cg_${cat}`,
        curve_category: cat,
        group_title: labelMap.get(cat) || cat,
        charts_by_doc: fullMap,
        is_ai_aligned: false,
      })
    } else {
      for (const [docId, chs] of Object.entries(fullMap)) {
        if (chs.length) unmatched[docId].push(...chs)
      }
    }
  }
  return { groups, unmatched }
}

export function buildComparison(
  docs: ParsedDatasheet[],
  baseDocId?: string,
  categoryOverride?: ComponentCategory,
  directionOverrides: Record<string, BetterDirection> = {},
  manualLinks: ManualLinkParams[] = [],
): ComparisonResult {
  if (!docs.length) throw new Error('至少需要 1 份规格书。')

  let category: ComponentCategory = 'other'
  if (categoryOverride && categoryOverride !== 'auto') {
    category = categoryOverride
  } else {
    const counts = new Map<ComponentCategory, number>()
    for (const d of docs) {
      if (d.category !== 'other') {
        counts.set(d.category, (counts.get(d.category) || 0) + 1)
      }
    }
    let bestCount = 0
    for (const [cat, cnt] of counts.entries()) {
      if (cnt > bestCount) {
        bestCount = cnt
        category = cat
      }
    }
  }

  // Re-normalize compute layer for chosen category (raw_* fields untouched)
  for (const d of docs) {
    d.category = category
    d.category_label = CATEGORY_LABELS[category] || '其他器件'
    for (const p of d.parameters) normalizeParameterComputeLayer(p, category)
  }

  const effectiveBaseId = baseDocId && docs.some((d) => d.doc_id === baseDocId) ? baseDocId : docs[0].doc_id
  const docsById = new Map(docs.map((d) => [d.doc_id, d]))
  const baseDoc = docsById.get(effectiveBaseId)!

  const usedParamIds = new Set<string>()
  const alignedRows: AlignedRow[] = []

  // 1. Manual links
  for (const link of manualLinks) {
    const cells: Record<string, RawParameter | null> = {}
    docs.forEach((d) => (cells[d.doc_id] = null))
    let firstP: RawParameter | null = null
    for (const [dId, pid] of Object.entries(link.param_ids_by_doc)) {
      const doc = docsById.get(dId)
      if (!doc) continue
      const hit = doc.parameters.find((p) => p.param_id === pid && !usedParamIds.has(pid))
      if (hit) {
        cells[dId] = hit
        usedParamIds.add(pid)
        if (!firstP) firstP = hit
      }
    }
    const present = Object.values(cells).filter(Boolean).length
    if (present >= 2 && firstP) {
      const anchor = cells[effectiveBaseId] || firstP
      const rowId = `manual_${Object.values(link.param_ids_by_doc).join('_').slice(0, 24)}`
      const row: AlignedRow = {
        row_id: rowId,
        section_label: link.section_label || anchor.section || '手动对齐项',
        canonical_key: anchor.canonical_key,
        base_raw_name: link.row_name || anchor.raw_name,
        base_raw_symbol: anchor.raw_symbol,
        condition_signature: '',
        better_direction: directionOverrides[rowId] || 'neutral',
        cells,
        has_difference: false,
        condition_mismatch: false,
        condition_diff_note: '',
        unit_mismatch: false,
        best_doc_ids: [],
        deltas_vs_base: {},
        diff_summary: '',
        is_ai_aligned: false,
        is_manual_aligned: true,
        match_confidence: 1.0,
      }
      alignedRows.push(evaluateRowMetrics(row, effectiveBaseId))
    }
  }

  // 2. Canonical key + condition signature buckets
  const canonBuckets = new Map<string, { ckey: string; csig: string; byDoc: Record<string, RawParameter[]> }>()
  for (const d of docs) {
    for (const p of d.parameters) {
      if (usedParamIds.has(p.param_id) || !p.canonical_key) continue
      const bKey = `${p.canonical_key}__${p.condition_signature}`
      if (!canonBuckets.has(bKey)) {
        canonBuckets.set(bKey, { ckey: p.canonical_key, csig: p.condition_signature, byDoc: {} })
      }
      const bucket = canonBuckets.get(bKey)!
      if (!bucket.byDoc[d.doc_id]) bucket.byDoc[d.doc_id] = []
      bucket.byDoc[d.doc_id].push(p)
    }
  }

  const baseOrder = new Map<string, number>()
  baseDoc.parameters.forEach((p, idx) => {
    if (p.canonical_key) {
      const bKey = `${p.canonical_key}__${p.condition_signature}`
      if (!baseOrder.has(bKey)) baseOrder.set(bKey, idx)
    }
  })

  const sortedBuckets = Array.from(canonBuckets.entries()).sort(([ka], [kb]) => {
    const oa = baseOrder.has(ka) ? baseOrder.get(ka)! : 99999
    const ob = baseOrder.has(kb) ? baseOrder.get(kb)! : 99999
    if (oa !== ob) return oa - ob
    return ka.localeCompare(kb)
  })

  for (const [, bucket] of sortedBuckets) {
    const presentDocs = Object.values(bucket.byDoc).filter((list) => list.length > 0).length
    if (presentDocs < 2) continue

    const cells: Record<string, RawParameter | null> = {}
    for (const d of docs) {
      const list = bucket.byDoc[d.doc_id]
      if (list && list.length > 0) {
        cells[d.doc_id] = list[0]
        usedParamIds.add(list[0].param_id)
      } else {
        cells[d.doc_id] = null
      }
    }

    const cdef = getCanonicalDef(category, bucket.ckey)
    const anchor = cells[effectiveBaseId] || Object.values(cells).find(Boolean)!
    const rowId = `row_${bucket.ckey}_${bucket.csig || 'std'}`
    const row: AlignedRow = {
      row_id: rowId,
      section_label: anchor.section || cdef?.section || 'Electrical Characteristics',
      canonical_key: bucket.ckey,
      base_raw_name: anchor.raw_name,
      base_raw_symbol: anchor.raw_symbol,
      condition_signature: bucket.csig,
      better_direction: directionOverrides[rowId] || cdef?.better || 'neutral',
      cells,
      has_difference: false,
      condition_mismatch: false,
      condition_diff_note: '',
      unit_mismatch: false,
      best_doc_ids: [],
      deltas_vs_base: {},
      diff_summary: '',
      is_ai_aligned: false,
      is_manual_aligned: false,
      match_confidence: 1.0,
    }
    alignedRows.push(evaluateRowMetrics(row, effectiveBaseId))
  }

  // 3. Fuzzy fallback matching by normalized symbol/name
  const fuzzyBuckets = new Map<string, Record<string, RawParameter>>()
  for (const d of docs) {
    for (const p of d.parameters) {
      if (usedParamIds.has(p.param_id)) continue
      const ns = normStr(p.raw_symbol)
      const fkey = ns.length >= 3 ? ns : normStr(p.raw_name)
      if (!fkey) continue
      if (!fuzzyBuckets.has(fkey)) fuzzyBuckets.set(fkey, {})
      const rec = fuzzyBuckets.get(fkey)!
      if (!rec[d.doc_id]) rec[d.doc_id] = p
    }
  }
  for (const [fkey, rec] of fuzzyBuckets.entries()) {
    if (Object.keys(rec).length < 2) continue
    const cells: Record<string, RawParameter | null> = {}
    docs.forEach((d) => {
      const p = rec[d.doc_id] || null
      cells[d.doc_id] = p
      if (p) usedParamIds.add(p.param_id)
    })
    const anchor = cells[effectiveBaseId] || Object.values(cells).find(Boolean)!
    const rowId = `fzy_${fkey.slice(0, 24)}`
    const row: AlignedRow = {
      row_id: rowId,
      section_label: anchor.section || 'Electrical Characteristics',
      canonical_key: null,
      base_raw_name: anchor.raw_name,
      base_raw_symbol: anchor.raw_symbol,
      condition_signature: '',
      better_direction: directionOverrides[rowId] || 'neutral',
      cells,
      has_difference: false,
      condition_mismatch: false,
      condition_diff_note: '',
      unit_mismatch: false,
      best_doc_ids: [],
      deltas_vs_base: {},
      diff_summary: '',
      is_ai_aligned: false,
      is_manual_aligned: false,
      match_confidence: 0.82,
    }
    alignedRows.push(evaluateRowMetrics(row, effectiveBaseId))
  }

  // 4. Unmatched parameters
  const unmatchedByDoc: Record<string, RawParameter[]> = {}
  for (const d of docs) {
    unmatchedByDoc[d.doc_id] = d.parameters.filter((p) => !usedParamIds.has(p.param_id))
  }

  // 5. Charts & derived FOMs
  const { groups: chartGroups, unmatched: unmatchedCharts } = alignCharts(docs)
  const derivedMetrics = computeDerivedMetrics(docs, category)

  return {
    session_id: 'browser_local',
    category,
    category_label: CATEGORY_LABELS[category] || '其他器件',
    base_doc_id: effectiveBaseId,
    documents: docs,
    aligned_rows: alignedRows,
    unmatched_by_doc: unmatchedByDoc,
    chart_groups: chartGroups,
    unmatched_charts: unmatchedCharts,
    derived_metrics: derivedMetrics,
    stats: {
      doc_count: docs.length,
      aligned_count: alignedRows.length,
      diff_count: alignedRows.filter((r) => r.has_difference).length,
      condition_diff_count: alignedRows.filter((r) => r.condition_mismatch).length,
      unit_diff_count: alignedRows.filter((r) => r.unit_mismatch).length,
      unmatched_count: Object.values(unmatchedByDoc).reduce((s, l) => s + l.length, 0),
      chart_group_count: chartGroups.length,
      total_chart_count: docs.reduce((s, d) => s + d.charts.length, 0),
    },
    ai_enabled: false,
    ai_model: '',
    ai_insights: '',
    ai_warning: '',
  }
}
