import * as XLSX from 'xlsx'
import type { ComparisonResult, RawParameter } from './types'

function formatCellVerbatim(p: RawParameter | null | undefined): string {
  if (!p) return '—'
  const parts: string[] = []
  if (p.raw_min && !['-', '—', '–'].includes(p.raw_min)) parts.push(`Min: ${p.raw_min}`)
  if (p.raw_typ && !['-', '—', '–'].includes(p.raw_typ)) parts.push(`Typ: ${p.raw_typ}`)
  if (p.raw_max && !['-', '—', '–'].includes(p.raw_max)) parts.push(`Max: ${p.raw_max}`)
  let line = parts.length ? parts.join(' | ') : p.display_primary
  if (p.raw_unit && !['-', '—', '–'].includes(p.raw_unit)) line += ` ${p.raw_unit}`
  if (p.raw_conditions && !['-', '—', '–'].includes(p.raw_conditions)) line += `\n条件: ${p.raw_conditions}`
  return line
}

function safeSheetName(name: string, fallback: string): string {
  return (name || fallback).replace(/[\[\]:*?/\\]/g, '_').trim().slice(0, 31) || fallback
}

function triggerDownload(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = filename
  document.body.appendChild(a)
  a.click()
  a.remove()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}

export function downloadExcel(result: ComparisonResult): void {
  const wb = XLSX.utils.book_new()

  // Sheet 1: 对比总览
  const aoa: string[][] = [
    [`电力电子器件规格书对比报告 — ${result.category_label}（纯浏览器本地生成）`],
    [
      `对比器件数: ${result.documents.length} | 已对齐参数: ${result.stats.aligned_count ?? 0} | 差异项: ${result.stats.diff_count ?? 0} | 条件不同: ${result.stats.condition_diff_count ?? 0}`,
    ],
    [],
    [
      '章节',
      '原始参数标题（基准）',
      '符号',
      '差异与条件',
      ...result.documents.map((d) =>
        d.doc_id === result.base_doc_id ? `${d.part_number} [基准] (${d.manufacturer})` : `${d.part_number} (${d.manufacturer})`
      ),
    ],
  ]

  if (result.derived_metrics.length) {
    aoa.push(['衍生优值指标 (FOM)'])
    for (const m of result.derived_metrics) {
      aoa.push([
        'FOM',
        m.name,
        m.formula,
        m.note,
        ...result.documents.map((d) => m.formatted_by_doc[d.doc_id] || '-'),
      ])
    }
  }

  let curSec = ''
  for (const ar of result.aligned_rows) {
    if (ar.section_label !== curSec) {
      curSec = ar.section_label
      aoa.push([`▸ ${curSec}`])
    }
    aoa.push([
      ar.section_label,
      ar.base_raw_name,
      ar.base_raw_symbol || '-',
      ar.diff_summary || (ar.has_difference ? '有差异' : '一致'),
      ...result.documents.map((d) => {
        const p = ar.cells[d.doc_id]
        let txt = formatCellVerbatim(p)
        if (p && p.raw_name.trim().toLowerCase() !== ar.base_raw_name.trim().toLowerCase()) {
          txt = `原标题: ${p.raw_name}\n${txt}`
        }
        const delta = ar.deltas_vs_base[d.doc_id]
        if (delta && delta !== '基准') txt += `\n(${delta})`
        return txt
      }),
    ])
  }

  if (result.ai_insights) {
    aoa.push([])
    aoa.push([`AI 选型权衡总结 (${result.ai_model})`])
    aoa.push([result.ai_insights])
  }

  const wsMain = XLSX.utils.aoa_to_sheet(aoa)
  wsMain['!cols'] = [
    { wch: 22 },
    { wch: 32 },
    { wch: 12 },
    { wch: 24 },
    ...result.documents.map(() => ({ wch: 32 })),
  ]
  XLSX.utils.book_append_sheet(wb, wsMain, '对比总览')

  // Per-device complete verbatim dump sheets
  const usedNames = new Set<string>(['对比总览'])
  result.documents.forEach((d, idx) => {
    let shName = safeSheetName(d.part_number, `Device_${idx + 1}`)
    let k = 2
    while (usedNames.has(shName)) {
      shName = `${safeSheetName(d.part_number, `Device_${idx + 1}`).slice(0, 27)}_${k}`
      k += 1
    }
    usedNames.add(shName)
    const rows: string[][] = [
      ['章节', '原参数标题', '符号', '测试条件', 'Min', 'Typ', 'Max', '单位', '页码'],
      ...d.parameters.map((p) => [
        p.section,
        p.raw_name,
        p.raw_symbol,
        p.raw_conditions,
        p.raw_min,
        p.raw_typ,
        p.raw_max,
        p.raw_unit,
        `P.${p.page}`,
      ]),
    ]
    const ws = XLSX.utils.aoa_to_sheet(rows)
    ws['!cols'] = [{ wch: 22 }, { wch: 34 }, { wch: 12 }, { wch: 30 }, { wch: 10 }, { wch: 10 }, { wch: 10 }, { wch: 10 }, { wch: 8 }]
    XLSX.utils.book_append_sheet(wb, ws, shName)
  })

  const out = XLSX.write(wb, { bookType: 'xlsx', type: 'array' })
  const blob = new Blob([out], {
    type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  })
  triggerDownload(blob, `规格书对比_${result.category_label}.xlsx`)
}

function esc(s: string): string {
  return (s || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;')
}

export function downloadHtml(result: ComparisonResult): void {
  const palette = ['#4f46e5', '#0d9488', '#d97706', '#e11d48', '#7c3aed', '#0284c7']

  const devCards = result.documents
    .map((d, i) => {
      const col = palette[i % palette.length]
      const badge = d.doc_id === result.base_doc_id ? " <span class='badge base'>基准</span>" : ''
      return `<div class='dev-card' style='border-top:3px solid ${col}'><div class='dev-pn'>${esc(d.part_number)}${badge}</div><div class='dev-meta'>${esc(d.manufacturer)} · ${esc(d.package || '-')}</div><div class='dev-stats'>参数 ${d.parameters.length} · 图表 ${d.charts.length} · ${d.page_count} 页</div></div>`
    })
    .join('')

  const devThs = result.documents
    .map((d, i) => `<th style='border-bottom:3px solid ${palette[i % palette.length]}'>${esc(d.part_number)}<div class='th-sub'>${esc(d.manufacturer)}</div></th>`)
    .join('')

  const fomHtml = result.derived_metrics.length
    ? `<section><h2>衍生优值指标 (FOM)</h2><div class='fom-grid'>${result.derived_metrics
        .map((m) => {
          const rows = result.documents
            .map((d) => `<div class='fom-row ${m.best_doc_ids.includes(d.doc_id) ? 'best' : ''}'><span>${esc(d.part_number)}</span><b>${esc(m.formatted_by_doc[d.doc_id] || '-')}</b></div>`)
            .join('')
          return `<div class='fom-card'><div class='fom-title'>${esc(m.name)}</div><div class='fom-formula'>${esc(m.formula)}</div>${rows}<div class='fom-note'>${esc(m.note)}</div></div>`
        })
        .join('')}</div></section>`
    : ''

  const aiHtml = result.ai_insights
    ? `<section class='ai-box'><h2>AI 选型权衡总结 <small>(${esc(result.ai_model)})</small></h2><p>${esc(result.ai_insights).replace(/\n/g, '<br/>')}</p></section>`
    : ''

  let curSec = ''
  const colspan = 3 + result.documents.length
  const tableRows = result.aligned_rows
    .map((ar) => {
      let prefix = ''
      if (ar.section_label !== curSec) {
        curSec = ar.section_label
        prefix = `<tr class='sec-row'><td colspan='${colspan}'>${esc(curSec)}</td></tr>`
      }
      const cls = [ar.has_difference ? 'is-diff' : '', ar.condition_mismatch ? 'is-cond' : ''].join(' ')
      const condBadge = ar.condition_mismatch ? `<div class='badge cond'>条件不同: ${esc(ar.condition_diff_note)}</div>` : ''
      const unitBadge = ar.unit_mismatch ? "<div class='badge unit'>单位已换算对比</div>" : ''
      const cells = result.documents
        .map((d) => {
          const p = ar.cells[d.doc_id]
          if (!p) return "<td class='empty'>—</td>"
          const isBest = ar.best_doc_ids.includes(d.doc_id)
          const origDiff = p.raw_name.trim().toLowerCase() !== ar.base_raw_name.trim().toLowerCase()
            ? `<div class='orig-name'>原标题: ${esc(p.raw_name)}</div>` : ''
          const vals: string[] = []
          if (p.raw_min && !['-', '—', '–'].includes(p.raw_min)) vals.push(`<span>Min <b>${esc(p.raw_min)}</b></span>`)
          if (p.raw_typ && !['-', '—', '–'].includes(p.raw_typ)) vals.push(`<span class='typ'>Typ <b>${esc(p.raw_typ)}</b></span>`)
          if (p.raw_max && !['-', '—', '–'].includes(p.raw_max)) vals.push(`<span>Max <b>${esc(p.raw_max)}</b></span>`)
          const u = p.raw_unit && !['-', '—', '–'].includes(p.raw_unit) ? ` <span class='u'>${esc(p.raw_unit)}</span>` : ''
          const delta = ar.deltas_vs_base[d.doc_id]
          const dHtml = delta && delta !== '基准' ? `<span class='delta'>${esc(delta)}</span>` : ''
          const cond = p.raw_conditions && !['-', '—', '–'].includes(p.raw_conditions) ? `<div class='cond-txt'>${esc(p.raw_conditions)}</div>` : ''
          return `<td class='${isBest ? 'best-cell' : ''}'>${origDiff}<div class='val-line'>${vals.join('')}${u} ${dHtml}</div>${cond}<div class='pg'>P.${p.page}</div></td>`
        })
        .join('')
      return `${prefix}<tr class='${cls}'><td class='pname'>${esc(ar.base_raw_name)}${condBadge}${unitBadge}</td><td class='psym'>${esc(ar.base_raw_symbol || '-')}</td><td class='pdiff'>${esc(ar.diff_summary || '一致')}</td>${cells}</tr>`
    })
    .join('')

  const chartSections = result.chart_groups
    .map((grp) => {
      const items = result.documents
        .map((d, i) => {
          const ch = (grp.charts_by_doc[d.doc_id] || [])[0]
          if (!ch) return `<div class='ch-card empty'><b>${esc(d.part_number)}</b><p>无匹配曲线</p></div>`
          return `<div class='ch-card' style='border-top:3px solid ${palette[i % palette.length]}'><div class='ch-hdr'><b>${esc(d.part_number)}</b><span>P.${ch.page}</span></div><img src='${ch.imageDataUrl}' alt='${esc(ch.caption)}' /><div class='ch-cap'>${esc(ch.caption)}</div></div>`
        })
        .join('')
      return `<h3>${esc(grp.group_title)}</h3><div class='ch-grid'>${items}</div>`
    })
    .join('')

  const html = `<!DOCTYPE html>
<html lang="zh-CN">
<head>
<meta charset="utf-8" />
<meta name="viewport" content="width=device-width, initial-scale=1" />
<title>规格书对比报告 - ${esc(result.category_label)}</title>
<style>
  body { font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", "Microsoft YaHei", sans-serif; margin: 0; background: #f8fafc; color: #0f172a; }
  header { background: #0f172a; color: #fff; padding: 20px 28px; }
  header h1 { margin: 0 0 6px; font-size: 20px; }
  header p { margin: 0; font-size: 13px; color: #cbd5e1; }
  main { max-width: 1400px; margin: 0 auto; padding: 20px 24px 60px; }
  h2 { font-size: 15px; margin: 22px 0 10px; }
  h3 { font-size: 13.5px; margin: 18px 0 8px; color: #334155; }
  .dev-grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(220px, 1fr)); gap: 12px; }
  .dev-card { background: #fff; border: 1px solid #e2e8f0; border-radius: 8px; padding: 12px 14px; }
  .dev-pn { font-weight: 700; font-size: 15px; }
  .dev-meta { font-size: 12px; color: #475569; margin-top: 2px; }
  .dev-stats { font-size: 11.5px; color: #64748b; margin-top: 6px; }
  .badge { display: inline-block; font-size: 10.5px; padding: 1px 6px; border-radius: 4px; margin-top: 4px; margin-right: 4px; }
  .badge.base { background: #e0e7ff; color: #3730a3; }
  .badge.cond { background: #fef3c7; color: #92400e; }
  .badge.unit { background: #e0f2fe; color: #075985; }
  .fom-grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(260px, 1fr)); gap: 12px; }
  .fom-card { background: #fff; border: 1px solid #e2e8f0; border-radius: 8px; padding: 12px; }
  .fom-title { font-weight: 700; font-size: 13px; }
  .fom-formula { font-family: Consolas, monospace; font-size: 11.5px; color: #64748b; margin-bottom: 8px; }
  .fom-row { display: flex; justify-content: space-between; font-size: 12.5px; padding: 3px 6px; border-radius: 4px; }
  .fom-row.best { background: #dcfce7; color: #166534; }
  .fom-note { font-size: 11px; color: #64748b; margin-top: 6px; }
  .ai-box { background: #eef2ff; border: 1px solid #c7d2fe; border-radius: 8px; padding: 14px 16px; margin-top: 16px; }
  .toolbar { display: flex; gap: 12px; margin: 12px 0 8px; }
  table { width: 100%; border-collapse: collapse; background: #fff; border: 1px solid #cbd5e1; font-size: 12.5px; }
  th { background: #f1f5f9; padding: 10px 8px; text-align: left; border: 1px solid #cbd5e1; position: sticky; top: 0; }
  .th-sub { font-weight: 400; font-size: 11px; color: #64748b; }
  td { padding: 8px; border: 1px solid #e2e8f0; vertical-align: top; }
  .sec-row td { background: #e2e8f0; font-weight: 700; font-size: 12px; padding: 6px 10px; }
  .pname { font-weight: 600; min-width: 200px; }
  .psym { font-family: Consolas, monospace; width: 90px; }
  .pdiff { font-size: 11.5px; color: #475569; width: 150px; }
  .best-cell { background: #f0fdf4; }
  .orig-name { font-size: 10.5px; color: #64748b; margin-bottom: 3px; }
  .val-line { font-family: Consolas, monospace; display: flex; flex-wrap: wrap; gap: 8px; }
  .typ { font-weight: 700; }
  .u { color: #475569; font-weight: 600; }
  .delta { font-size: 10.5px; background: #f1f5f9; padding: 0 5px; border-radius: 3px; }
  .cond-txt { font-size: 11px; color: #64748b; margin-top: 3px; }
  .pg { font-size: 10px; color: #94a3b8; margin-top: 3px; }
  .empty { color: #94a3b8; text-align: center; }
  .ch-grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(300px, 1fr)); gap: 12px; }
  .ch-card { background: #fff; border: 1px solid #e2e8f0; border-radius: 8px; padding: 10px; }
  .ch-hdr { display: flex; justify-content: space-between; font-size: 12px; margin-bottom: 6px; }
  .ch-card img { width: 100%; height: auto; border: 1px solid #f1f5f9; border-radius: 4px; }
  .ch-cap { font-size: 11.5px; color: #475569; margin-top: 6px; }
  body.only-diff tr.sec-row ~ tr:not(.is-diff):not(.sec-row) { display: none; }
</style>
</head>
<body>
<header>
  <h1>电力电子器件规格书对比报告 · ${esc(result.category_label)}</h1>
  <p>纯浏览器本地生成 | 器件数: ${result.documents.length} | 已对齐参数: ${result.stats.aligned_count ?? 0} | 差异项: ${result.stats.diff_count ?? 0} | 条件不同: ${result.stats.condition_diff_count ?? 0}</p>
</header>
<main>
  <section><div class="dev-grid">${devCards}</div></section>
  ${fomHtml}
  ${aiHtml}
  <section>
    <h2>参数对比矩阵（原格式保留）</h2>
    <div class="toolbar"><label><input type="checkbox" onchange="document.body.classList.toggle('only-diff', this.checked)" /> 仅显示差异项</label></div>
    <table><thead><tr><th>基准参数标题</th><th>符号</th><th>差异 / 条件</th>${devThs}</tr></thead><tbody>${tableRows}</tbody></table>
  </section>
  <section>
    <h2>特性曲线并排对比</h2>
    ${chartSections || '<p>暂无匹配的曲线图</p>'}
  </section>
</main>
</body>
</html>`

  const blob = new Blob([html], { type: 'text/html;charset=utf-8' })
  triggerDownload(blob, `规格书对比_${result.category_label}.html`)
}
