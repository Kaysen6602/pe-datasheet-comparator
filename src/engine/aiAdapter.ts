import type { AIConfig, AlignedRow, ComparisonResult, ParsedDatasheet } from './types'
import { evaluateRowMetrics } from './comparator'

function extractJsonBlock(text: string): Record<string, unknown> {
  let clean = (text || '').trim()
  const fence = clean.match(/```(?:json)?\s*([\s\S]*?)\s*```/)
  if (fence) {
    clean = fence[1]
  } else {
    const start = clean.indexOf('{')
    const end = clean.lastIndexOf('}')
    if (start !== -1 && end > start) clean = clean.slice(start, end + 1)
  }
  return JSON.parse(clean)
}

async function callLLM(prompt: string, cfg: AIConfig): Promise<string> {
  const controller = new AbortController()
  const timer = setTimeout(() => controller.abort(), (cfg.timeout_seconds || 45) * 1000)

  try {
    if (cfg.provider === 'openai_compatible') {
      const base = cfg.base_url.replace(/\/+$/, '')
      const url = base.endsWith('/chat/completions') ? base : `${base}/chat/completions`
      const headers: Record<string, string> = { 'Content-Type': 'application/json' }
      if (cfg.api_key) headers.Authorization = `Bearer ${cfg.api_key}`
      const resp = await fetch(url, {
        method: 'POST',
        headers,
        signal: controller.signal,
        body: JSON.stringify({
          model: cfg.model,
          messages: [
            { role: 'system', content: 'You are a senior power electronics engineer. Reply ONLY with valid JSON.' },
            { role: 'user', content: prompt },
          ],
          temperature: 0.1,
        }),
      })
      if (!resp.ok) throw new Error(`HTTP ${resp.status}: ${await resp.text()}`)
      const data = await resp.json()
      return data.choices[0].message.content
    }

    if (cfg.provider === 'gemini') {
      const base = (cfg.base_url || 'https://generativelanguage.googleapis.com').replace(/\/+$/, '')
      const model = cfg.model || 'gemini-2.0-flash'
      const url = `${base}/v1beta/models/${model}:generateContent?key=${encodeURIComponent(cfg.api_key)}`
      const resp = await fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        signal: controller.signal,
        body: JSON.stringify({
          contents: [{ parts: [{ text: prompt }] }],
          generationConfig: { temperature: 0.1, responseMimeType: 'application/json' },
        }),
      })
      if (!resp.ok) throw new Error(`HTTP ${resp.status}: ${await resp.text()}`)
      const data = await resp.json()
      return data.candidates[0].content.parts[0].text
    }

    if (cfg.provider === 'ollama') {
      const base = (cfg.base_url || 'http://127.0.0.1:11434').replace(/\/+$/, '')
      const resp = await fetch(`${base}/api/chat`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        signal: controller.signal,
        body: JSON.stringify({
          model: cfg.model || 'qwen2.5:7b',
          messages: [{ role: 'user', content: prompt }],
          stream: false,
          format: 'json',
        }),
      })
      if (!resp.ok) throw new Error(`HTTP ${resp.status}: ${await resp.text()}`)
      const data = await resp.json()
      return data.message.content
    }

    throw new Error(`不支持的 AI 提供方: ${cfg.provider}`)
  } finally {
    clearTimeout(timer)
  }
}

export async function testAIConnection(cfg: AIConfig): Promise<{ ok: boolean; message: string }> {
  if (!cfg.enabled || cfg.provider === 'disabled') {
    return { ok: false, message: 'AI 增强未启用，当前为纯本地离线解析模式。' }
  }
  if ((cfg.provider === 'openai_compatible' || cfg.provider === 'gemini') && !cfg.api_key) {
    return { ok: false, message: '请先填写 API Key。' }
  }
  try {
    const raw = await callLLM('Reply with JSON: {"ok": true, "message": "connected"}', cfg)
    return { ok: true, message: `连接成功 (${cfg.provider}/${cfg.model}): ${raw.slice(0, 100)}` }
  } catch (e) {
    return { ok: false, message: `连接失败（请检查 Key 或接口 CORS 设置）: ${e instanceof Error ? e.message : String(e)}` }
  }
}

export async function enhanceComparison(
  docs: ParsedDatasheet[],
  result: ComparisonResult,
  cfg: AIConfig,
): Promise<ComparisonResult> {
  if (!cfg.enabled || cfg.provider === 'disabled') return result
  if ((cfg.provider === 'openai_compatible' || cfg.provider === 'gemini') && !cfg.api_key) {
    return { ...result, ai_warning: '已开启 AI 增强但未填写 API Key，已保留纯本地对比结果。' }
  }

  const unmatchedPayload = Object.fromEntries(
    docs.map((d) => [
      d.doc_id,
      (result.unmatched_by_doc[d.doc_id] || []).slice(0, 35).map((p) => ({
        param_id: p.param_id,
        name: p.raw_name,
        symbol: p.raw_symbol,
        conditions: p.raw_conditions,
        unit: p.raw_unit,
      })),
    ])
  )

  const keyRows = result.aligned_rows.slice(0, 24).map((r) => ({
    name: r.base_raw_name,
    symbol: r.base_raw_symbol,
    values: Object.fromEntries(docs.map((d) => [d.part_number, r.cells[d.doc_id]?.display_primary || '-'])),
    condition_diff: r.condition_diff_note,
  }))

  const prompt = `你是资深电力电子硬件工程师。以下是浏览器本地解析后的 ${result.category_label} 规格书对比数据（请绝不要改写任何原始参数值或标题）。

已对齐的关键参数摘要:
${JSON.stringify(keyRows)}

各器件未对齐参数 (仅含 param_id):
${JSON.stringify(unmatchedPayload)}

请严格返回如下 JSON 结构:
{
  "param_links": [
    {"label": "建议标题", "param_ids_by_doc": {"doc_id_1": "param_id_a", "doc_id_2": "param_id_b"}}
  ],
  "insights": "用中文简洁总结（3-5条要点，总字数控制在220字以内）：指出各器件核心优缺点、测试条件差异风险以及适用拓扑建议。"
}`

  let parsed: Record<string, unknown>
  try {
    const raw = await callLLM(prompt, cfg)
    parsed = extractJsonBlock(raw)
  } catch (e) {
    return {
      ...result,
      ai_warning: `AI 增强调用失败（已保留纯本地对比结果；如在 GitHub Pages 上调用外部接口，需接口支持浏览器 CORS）: ${e instanceof Error ? e.message : String(e)}`,
    }
  }

  const nextRows = [...result.aligned_rows]
  const nextUnmatched = { ...result.unmatched_by_doc }
  const paramLookup = new Map(
    docs.flatMap((d) => (nextUnmatched[d.doc_id] || []).map((p) => [p.param_id, p] as const))
  )
  const docIds = new Set(docs.map((d) => d.doc_id))
  const usedPids = new Set<string>()

  const links = (parsed.param_links as Array<{ param_ids_by_doc?: Record<string, string> }> | undefined) || []
  for (const link of links) {
    const mapping = link.param_ids_by_doc || {}
    const cells: Record<string, typeof docs[0]['parameters'][0] | null> = {}
    docs.forEach((d) => (cells[d.doc_id] = null))
    let valid = 0
    for (const [dId, pid] of Object.entries(mapping)) {
      const p = paramLookup.get(pid)
      if (docIds.has(dId) && p && !usedPids.has(pid)) {
        cells[dId] = p
        usedPids.add(pid)
        valid += 1
      }
    }
    if (valid >= 2) {
      const anchor = cells[result.base_doc_id] || Object.values(cells).find(Boolean)!
      const row: AlignedRow = {
        row_id: `ai_${Math.random().toString(36).slice(2, 8)}`,
        section_label: anchor.section || 'AI 对齐项',
        canonical_key: null,
        base_raw_name: anchor.raw_name,
        base_raw_symbol: anchor.raw_symbol,
        condition_signature: '',
        better_direction: 'neutral',
        cells,
        has_difference: false,
        condition_mismatch: false,
        condition_diff_note: '',
        unit_mismatch: false,
        best_doc_ids: [],
        deltas_vs_base: {},
        diff_summary: '',
        is_ai_aligned: true,
        is_manual_aligned: false,
        match_confidence: 0.88,
      }
      nextRows.push(evaluateRowMetrics(row, result.base_doc_id))
    }
  }

  if (usedPids.size) {
    for (const dId of Object.keys(nextUnmatched)) {
      nextUnmatched[dId] = nextUnmatched[dId].filter((p) => !usedPids.has(p.param_id))
    }
  }

  return {
    ...result,
    aligned_rows: nextRows,
    unmatched_by_doc: nextUnmatched,
    ai_enabled: true,
    ai_model: `${cfg.provider}/${cfg.model}`,
    ai_insights: String(parsed.insights || '').trim(),
    ai_warning: '',
    stats: {
      ...result.stats,
      aligned_count: nextRows.length,
      unmatched_count: Object.values(nextUnmatched).reduce((s, l) => s + l.length, 0),
    },
  }
}
