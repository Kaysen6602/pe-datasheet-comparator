import * as pdfjsLib from 'pdfjs-dist'
import workerUrl from 'pdfjs-dist/build/pdf.worker.min.mjs?url'
import {
  CATEGORY_LABELS,
  type ComponentCategory,
  type ExtractedChart,
  type ParsedDatasheet,
  type RawParameter,
} from './types'
import {
  classifyCurve,
  detectCategory,
  normalizeParameterComputeLayer,
} from './ontology'

pdfjsLib.GlobalWorkerOptions.workerSrc = workerUrl

const KNOWN_VENDORS: Array<[string, string[]]> = [
  ['Infineon Technologies', ['infineon', 'coolmos', 'eicedriver', 'ipw', '2edf', 'bsc', 'ipp']],
  ['STMicroelectronics', ['stmicroelectronics', 'mdmesh', 'stw', 'stp', 'stf', 'stgap']],
  ['Texas Instruments', ['texas instruments', 'ucc21', 'ucc27', 'opa2', 'tlv', 'lmv', 'lm3']],
  ['onsemi', ['onsemi', 'on semiconductor', 'superfet', 'nthl', 'fcp', 'ncp']],
  ['Analog Devices', ['analog devices', 'ada45', 'adum', 'ltc', 'ad8']],
  ['Nichicon', ['nichicon', 'uhe', 'upw', 'uhw']],
  ['Rubycon', ['rubycon', 'zlj', 'zlk', 'yxf']],
  ['Vishay', ['vishay', 'siha', 'crcw']],
  ['ROHM', ['rohm', 'sct', 'r60']],
  ['Wolfspeed', ['wolfspeed', 'c3m', 'c2m']],
  ['Toshiba', ['toshiba', 'tk', 'tlp']],
  ['NXP', ['nxp']],
  ['Panasonic', ['panasonic']],
  ['Yageo', ['yageo']],
  ['Murata', ['murata']],
  ['TDK', ['tdk']],
]

const SECTION_KEYWORDS = [
  'absolute maximum ratings',
  'maximum ratings',
  'thermal characteristics',
  'thermal data',
  'thermal resistance',
  'static electrical characteristics',
  'static characteristics',
  'electrical characteristics',
  'electrical specifications',
  'electrical ratings',
  'dynamic characteristics',
  'switching characteristics',
  'on / off states',
  'on/off states',
  'recommended operating conditions',
  'operating range',
  'capacitances',
  'specifications',
  '极限参数',
  '热特性',
  '静态特性',
  '动态特性',
  '开关特性',
  '电气特性',
]

const CAPTION_RE = /^\s*((?:Fig(?:ure)?\.?|Diagram|Graph|Chart|图)\s*\d+(?:\.\d+)?)\s*[:.\-–—]?\s*(.+)?$/i
const PACKAGE_RE = /\b(TO-247(?:-\d)?|TO-220(?:AB|FP)?|TO-263|D2PAK|DFN\d+x\d+|SOIC-\d+(?:\s*\([A-Z]+\))?|LGA-\d+|QFN-\d+|SOT-\d+|TSSOP-\d+|MSOP-\d+|Radial\s*Ø[\d.]+\s*[×x]\s*[\d.]+\s*mm)\b/i

interface TextSpan {
  str: string
  x: number
  xEnd: number
  top: number
  height: number
  fontSize: number
}

interface TextLine {
  top: number
  bottom: number
  spans: TextSpan[]
  fullText: string
}

type ColRole = 'name' | 'symbol' | 'conditions' | 'min' | 'typ' | 'max' | 'unit'

interface ColRange {
  role: ColRole
  xMin: number
  xMax: number
}

function uid(prefix: string): string {
  return `${prefix}_${Math.random().toString(36).slice(2, 8)}`
}

function cleanText(s: string): string {
  return (s || '').replace(/\r/g, ' ').replace(/\s+/g, ' ').trim()
}

function isEmptyVal(v: string): boolean {
  const s = (v || '').trim()
  return !s || s === '-' || s === '—' || s === '–'
}

function detectManufacturer(text: string, filename: string): string {
  const hay = `${filename}\n${text.slice(0, 2000)}`.toLowerCase()
  for (const [vendor, hints] of KNOWN_VENDORS) {
    if (hints.some((h) => hay.includes(h))) return vendor
  }
  return 'Unknown'
}

function detectPartNumber(page1Spans: TextSpan[], filename: string): string {
  const candidates = page1Spans
    .filter((s) => {
      const t = s.str.trim()
      return s.fontSize >= 14 && t.length >= 3 && t.length <= 32 && /[A-Za-z]/.test(t) && /\d/.test(t)
    })
    .sort((a, b) => b.fontSize - a.fontSize)

  if (candidates.length) {
    const cleaned = candidates[0].str.replace(/\s+datasheet.*$/i, '').trim()
    if (cleaned) return cleaned
  }
  return filename.replace(/\.pdf$/i, '').replace(/_?sample$/i, '')
}

function groupIntoLines(spans: TextSpan[]): TextLine[] {
  const nonEmpty = spans.filter((s) => s.str.trim().length > 0)
  nonEmpty.sort((a, b) => a.top - b.top || a.x - b.x)

  const lines: TextLine[] = []
  for (const sp of nonEmpty) {
    const last = lines[lines.length - 1]
    if (last && Math.abs(sp.top - last.top) <= 3.6) {
      last.spans.push(sp)
      last.bottom = Math.max(last.bottom, sp.top + sp.height)
    } else {
      lines.push({
        top: sp.top,
        bottom: sp.top + sp.height,
        spans: [sp],
        fullText: '',
      })
    }
  }

  for (const ln of lines) {
    ln.spans.sort((a, b) => a.x - b.x)
    // Merge very close adjacent fragments into cell tokens
    const merged: TextSpan[] = []
    for (const sp of ln.spans) {
      const prev = merged[merged.length - 1]
      const gap = prev ? sp.x - prev.xEnd : 999
      if (prev && gap <= Math.max(sp.fontSize * 0.72, 3.8)) {
        const sep = gap > 1.2 && !prev.str.endsWith(' ') && !sp.str.startsWith(' ') ? ' ' : ''
        prev.str = `${prev.str}${sep}${sp.str}`
        prev.xEnd = Math.max(prev.xEnd, sp.xEnd)
        prev.height = Math.max(prev.height, sp.height)
        prev.fontSize = Math.max(prev.fontSize, sp.fontSize)
      } else {
        merged.push({ ...sp })
      }
    }
    ln.spans = merged.map((m) => ({ ...m, str: cleanText(m.str) })).filter((m) => m.str)
    ln.fullText = ln.spans.map((m) => m.str).join(' ')
  }
  return lines
}

function classifyHeaderToken(raw: string): ColRole | null {
  const h = cleanText(raw).toLowerCase().replace(/\.$/, '')
  if (!h) return null
  if (h.includes('parameter') || h.includes('characteristic') || h.includes('item') || h.includes('description') || h.includes('参数')) return 'name'
  if (h.includes('symbol') || h.includes('符号')) return 'symbol'
  if (h.includes('condition') || h.includes('条件')) return 'conditions'
  if (h === 'min' || h === 'minimum' || h.startsWith('min ') || h === '最小值') return 'min'
  if (h === 'typ' || h === 'typical' || h.startsWith('typ ') || h === '典型值' || h === 'value' || h === 'values' || h === '数值') return 'typ'
  if (h === 'max' || h === 'maximum' || h.startsWith('max ') || h === '最大值') return 'max'
  if (h.includes('unit') || h.includes('单位')) return 'unit'
  return null
}

function detectTableHeader(line: TextLine, pageWidth: number): ColRange[] | null {
  const hits: Array<{ role: ColRole; span: TextSpan }> = []
  const used = new Set<ColRole>()

  for (const sp of line.spans) {
    const role = classifyHeaderToken(sp.str)
    if (role && !used.has(role)) {
      used.add(role)
      hits.push({ role, span: sp })
    }
  }

  if (!used.has('name') || !(used.has('min') || used.has('typ') || used.has('max'))) {
    return null
  }

  hits.sort((a, b) => a.span.x - b.span.x)
  const ranges: ColRange[] = hits.map((h, i) => {
    // Use left-edge biased split because left-aligned columns start near header x
    const leftEdge = i === 0 ? 0 : (hits[i - 1].span.xEnd + h.span.x) / 2
    const rightEdge = i === hits.length - 1 ? pageWidth : (h.span.xEnd + hits[i + 1].span.x) / 2
    return {
      role: h.role,
      xMin: leftEdge,
      xMax: rightEdge,
    }
  })

  // Tighten name/conditions/symbol splits slightly toward actual left starts for ReportLab & vendor tables
  for (let i = 0; i < hits.length - 1; i++) {
    const cur = hits[i]
    const nxt = hits[i + 1]
    const isNumNext = nxt.role === 'min' || nxt.role === 'typ' || nxt.role === 'max' || nxt.role === 'unit'
    const split = isNumNext
      ? Math.max(cur.span.xEnd + 2, nxt.span.x - 10)
      : nxt.span.x - 8
    ranges[i].xMax = Math.max(cur.span.x + 8, split)
    ranges[i + 1].xMin = ranges[i].xMax
  }

  return ranges
}

function assignSpanToColumn(sp: TextSpan, cols: ColRange[]): ColRole {
  const cx = (sp.x + sp.xEnd) / 2
  // Prefer column containing span center; fallback to span start
  for (const col of cols) {
    if (cx >= col.xMin && cx < col.xMax) return col.role
  }
  for (const col of cols) {
    if (sp.x >= col.xMin && sp.x < col.xMax) return col.role
  }
  return cols[cols.length - 1].role
}

function isSectionHeading(line: TextLine): boolean {
  const low = line.fullText.toLowerCase()
  if (low.length > 76 || low.length < 4) return false
  if (CAPTION_RE.test(line.fullText)) return false
  if (/^page\s+\d+/i.test(low)) return false
  return SECTION_KEYWORDS.some((kw) => low.includes(kw))
}

function isFooterOrHeaderLine(line: TextLine, pageHeight: number): boolean {
  if (line.top < 24 || line.top > pageHeight - 36) return true
  if (/^sample datasheet/i.test(line.fullText) || /^page\s+\d+$/i.test(line.fullText)) return true
  return false
}

function extractParamsFromLines(
  lines: TextLine[],
  pageNum: number,
  pageWidth: number,
  pageHeight: number,
  docId: string,
  startSection: string,
  tableCounterStart: number,
): { params: RawParameter[]; lastSection: string; tableCounter: number } {
  const params: RawParameter[] = []
  let activeCols: ColRange[] | null = null
  let currentSection = startSection
  let tableCounter = tableCounterStart
  let prevName = ''
  let prevSymbol = ''
  let prevUnit = ''
  let lastRowBottom = 0
  let pendingBefore: { name: string; symbol: string; conditions: string; top: number; bottom: number } | null = null

  for (let li = 0; li < lines.length; li++) {
    const ln = lines[li]
    if (isFooterOrHeaderLine(ln, pageHeight)) continue

    // Check if this line is a new table header
    const hdr = detectTableHeader(ln, pageWidth)
    if (hdr) {
      activeCols = hdr
      tableCounter += 1
      prevName = ''
      prevSymbol = ''
      prevUnit = ''
      pendingBefore = null
      lastRowBottom = ln.bottom
      continue
    }

    // Check if this line is a section heading (ends current table)
    if (isSectionHeading(ln) && ln.spans.length <= 2) {
      currentSection = ln.fullText
      activeCols = null
      pendingBefore = null
      continue
    }

    if (!activeCols) continue

    // Stop table on large vertical gap or figure caption
    if (CAPTION_RE.test(ln.fullText) || (lastRowBottom > 0 && ln.top - lastRowBottom > 28)) {
      activeCols = null
      pendingBefore = null
      continue
    }

    const rowData: Record<ColRole, string> = {
      name: '',
      symbol: '',
      conditions: '',
      min: '',
      typ: '',
      max: '',
      unit: '',
    }

    for (const sp of ln.spans) {
      const role = assignSpanToColumn(sp, activeCols)
      rowData[role] = rowData[role] ? `${rowData[role]} ${sp.str}` : sp.str
    }

    const rMin = cleanText(rowData.min)
    const rTyp = cleanText(rowData.typ)
    const rMax = cleanText(rowData.max)
    const hasValue = !isEmptyVal(rMin) || !isEmptyVal(rTyp) || !isEmptyVal(rMax)

    // Continuation wrapped line (no numeric value): attach to whichever value row is closer vertically
    if (!hasValue) {
      const nextLn = lines[li + 1]
      const distPrev = params.length > 0 ? ln.top - lastRowBottom : 999
      const distNext = nextLn ? nextLn.top - ln.bottom : 999
      // If very close to next line (e.g. first line of a vertically-centered 2-line Conditions/Name cell), buffer it for next row
      if (nextLn && distNext < 6.5 && distNext <= distPrev + 1.5 && !isFooterOrHeaderLine(nextLn, pageHeight) && !detectTableHeader(nextLn, pageWidth)) {
        if (!pendingBefore) {
          pendingBefore = { name: rowData.name, symbol: rowData.symbol, conditions: rowData.conditions, top: ln.top, bottom: ln.bottom }
        } else {
          if (rowData.name) pendingBefore.name = cleanText(`${pendingBefore.name} ${rowData.name}`)
          if (rowData.conditions) pendingBefore.conditions = cleanText(`${pendingBefore.conditions} ${rowData.conditions}`)
          if (rowData.symbol && !pendingBefore.symbol) pendingBefore.symbol = cleanText(rowData.symbol)
          pendingBefore.bottom = ln.bottom
        }
        continue
      }
      if (params.length > 0 && distPrev < 12 && ln.spans.length <= 3) {
        const lastP = params[params.length - 1]
        if (rowData.name) lastP.raw_name = cleanText(`${lastP.raw_name} ${rowData.name}`)
        if (rowData.conditions) lastP.raw_conditions = cleanText(`${lastP.raw_conditions} ${rowData.conditions}`)
        if (rowData.symbol && !lastP.raw_symbol) lastP.raw_symbol = cleanText(rowData.symbol)
        lastRowBottom = ln.bottom
      }
      continue
    }

    let rName = cleanText(pendingBefore?.name ? `${pendingBefore.name} ${rowData.name}` : rowData.name)
    let rSym = cleanText(rowData.symbol || pendingBefore?.symbol || '')
    const rCond = cleanText(pendingBefore?.conditions ? `${pendingBefore.conditions} ${rowData.conditions}` : rowData.conditions)
    pendingBefore = null
    let rUnit = cleanText(rowData.unit)

    // Inherit blank parameter name for multi-row specs (e.g. RDS(on) @ 25°C / 150°C)
    if (!rName && prevName) {
      rName = prevName
      if (!rSym) rSym = prevSymbol
      if (!rUnit) rUnit = prevUnit
    } else if (rName) {
      prevName = rName
      prevSymbol = rSym
      prevUnit = rUnit
    }

    if (!rName) continue

    params.push({
      param_id: `${docId}_p${params.length + 1}_${uid('r')}`,
      doc_id: docId,
      section: currentSection,
      raw_name: rName,
      raw_symbol: rSym,
      raw_conditions: rCond,
      raw_min: rMin,
      raw_typ: rTyp,
      raw_max: rMax,
      raw_unit: rUnit,
      page: pageNum,
      source_table_idx: tableCounter,
      canonical_key: null,
      condition_signature: '',
      norm_min: null,
      norm_typ: null,
      norm_max: null,
      norm_unit: '',
      display_primary: '',
      compare_value_si: null,
      compare_value_kind: '',
    })
    lastRowBottom = ln.bottom
  }

  return { params, lastSection: currentSection, tableCounter }
}

interface CaptionHit {
  figNum: string
  rawTitle: string
  fullCaption: string
  top: number
  bottom: number
  xLeft: number
  xRight: number
  xCenter: number
}

function findCaptionsOnPage(lines: TextLine[]): CaptionHit[] {
  const hits: CaptionHit[] = []
  for (const ln of lines) {
    // Check full line first (single-column page)
    if (ln.spans.length >= 2) {
      // Check individual spans first in case 2 captions sit side-by-side on the same row
      let matchedSpan = false
      for (const sp of ln.spans) {
        const m = sp.str.match(CAPTION_RE)
        if (m) {
          matchedSpan = true
          hits.push({
            figNum: m[1].trim(),
            rawTitle: (m[2] || '').trim(),
            fullCaption: sp.str.trim(),
            top: sp.top,
            bottom: sp.top + sp.height,
            xLeft: sp.x,
            xRight: sp.xEnd,
            xCenter: (sp.x + sp.xEnd) / 2,
          })
        }
      }
      if (matchedSpan) continue
    }
    const m = ln.fullText.match(CAPTION_RE)
    if (m && (m[2] || '').length <= 120) {
      const xLeft = ln.spans[0].x
      const xRight = ln.spans[ln.spans.length - 1].xEnd
      hits.push({
        figNum: m[1].trim(),
        rawTitle: (m[2] || '').trim(),
        fullCaption: ln.fullText.trim(),
        top: ln.top,
        bottom: ln.bottom,
        xLeft,
        xRight,
        xCenter: (xLeft + xRight) / 2,
      })
    }
  }
  return hits
}

function findTightInkBounds(
  ctx: CanvasRenderingContext2D,
  x0: number,
  y0: number,
  x1: number,
  y1: number,
): { left: number; top: number; right: number; bottom: number } | null {
  const ix0 = Math.max(0, Math.floor(x0))
  const iy0 = Math.max(0, Math.floor(y0))
  const w = Math.floor(x1) - ix0
  const h = Math.floor(y1) - iy0
  if (w < 80 || h < 60) return null

  const img = ctx.getImageData(ix0, iy0, w, h)
  const data = img.data

  let minX = w
  let minY = h
  let maxX = -1
  let maxY = -1

  for (let y = 0; y < h; y++) {
    const rowOff = y * w * 4
    for (let x = 0; x < w; x++) {
      const idx = rowOff + x * 4
      const r = data[idx]
      const g = data[idx + 1]
      const b = data[idx + 2]
      if (r < 245 || g < 245 || b < 245) {
        if (x < minX) minX = x
        if (x > maxX) maxX = x
        if (y < minY) minY = y
        if (y > maxY) maxY = y
      }
    }
  }

  if (maxX <= minX || maxY <= minY) return null
  return {
    left: ix0 + minX,
    top: iy0 + minY,
    right: ix0 + maxX + 1,
    bottom: iy0 + maxY + 1,
  }
}

async function extractChartsFromPage(
  page: pdfjsLib.PDFPageProxy,
  pageNum: number,
  lines: TextLine[],
  docId: string,
  seqStart: number,
): Promise<ExtractedChart[]> {
  const captions = findCaptionsOnPage(lines)
  if (!captions.length) return []

  const scale = 2.2
  const vp = page.getViewport({ scale })
  const canvas = document.createElement('canvas')
  canvas.width = Math.ceil(vp.width)
  canvas.height = Math.ceil(vp.height)
  const ctx = canvas.getContext('2d', { willReadFrequently: true })
  if (!ctx) return []

  ctx.fillStyle = '#ffffff'
  ctx.fillRect(0, 0, canvas.width, canvas.height)
  await page.render({ canvasContext: ctx, viewport: vp }).promise

  const pageW = vp.width / scale

  // Group captions into visual rows so side-by-side plots share the same vertical band
  captions.sort((a, b) => a.top - b.top || a.xCenter - b.xCenter)
  const rows: CaptionHit[][] = []
  for (const cap of captions) {
    const prevRow = rows[rows.length - 1]
    if (prevRow && Math.abs(cap.top - prevRow[0].top) <= 26) {
      prevRow.push(cap)
    } else {
      rows.push([cap])
    }
  }

  const charts: ExtractedChart[] = []
  let seq = seqStart

  for (let rIdx = 0; rIdx < rows.length; rIdx++) {
    const rowCaps = rows[rIdx].sort((a, b) => a.xCenter - b.xCenter)
    const capTopMin = Math.min(...rowCaps.map((c) => c.top))

    // Upper boundary: previous caption row bottom (if any) or non-plot section/table header above
    let upperBoundPt = rIdx > 0 ? Math.max(...rows[rIdx - 1].map((c) => c.bottom)) + 10 : 38
    if (rIdx === 0) {
      // Push upperBound past any top-of-page heading/body text well above the plot
      const topHeadLines = lines.filter(
        (ln) =>
          ln.bottom < capTopMin - 135 &&
          ln.top > 30 &&
          ln.fullText.length > 10 &&
          !/^page\s+\d+/i.test(ln.fullText)
      )
      if (topHeadLines.length) {
        upperBoundPt = Math.max(upperBoundPt, Math.max(...topHeadLines.map((l) => l.bottom)) + 8)
      }
    }
    const lowerBoundPt = capTopMin - 3
    if (lowerBoundPt - upperBoundPt < 70) continue

    for (let cIdx = 0; cIdx < rowCaps.length; cIdx++) {
      const cap = rowCaps[cIdx]
      const xLeftPt = cIdx === 0 ? 20 : (rowCaps[cIdx - 1].xCenter + cap.xCenter) / 2
      const xRightPt = cIdx === rowCaps.length - 1 ? pageW - 20 : (cap.xCenter + rowCaps[cIdx + 1].xCenter) / 2

      const bounds = findTightInkBounds(
        ctx,
        xLeftPt * scale,
        Math.max(upperBoundPt, lowerBoundPt - 265) * scale,
        xRightPt * scale,
        lowerBoundPt * scale,
      )
      if (!bounds) continue

      const bw = bounds.right - bounds.left
      const bh = bounds.bottom - bounds.top
      if (bw < 120 || bh < 80) continue

      const pad = 6
      const cx0 = Math.max(0, bounds.left - pad)
      const cy0 = Math.max(0, bounds.top - pad)
      const cw = Math.min(canvas.width - cx0, bw + pad * 2)
      const ch = Math.min(canvas.height - cy0, bh + pad * 2)

      const out = document.createElement('canvas')
      out.width = Math.round(cw)
      out.height = Math.round(ch)
      const octx = out.getContext('2d')
      if (!octx) continue
      octx.fillStyle = '#ffffff'
      octx.fillRect(0, 0, out.width, out.height)
      octx.drawImage(canvas, cx0, cy0, cw, ch, 0, 0, out.width, out.height)

      seq += 1
      const { key, label } = classifyCurve(cap.fullCaption)
      charts.push({
        chart_id: `${docId}_c${seq}_${uid('g')}`,
        doc_id: docId,
        page: pageNum,
        figure_number: cap.figNum || `Chart ${seq}`,
        raw_title: cap.rawTitle,
        caption: cap.fullCaption,
        curve_category: key,
        curve_label: label,
        imageDataUrl: out.toDataURL('image/png'),
        width: out.width,
        height: out.height,
        is_manual: false,
      })
    }
  }

  return charts
}

export async function parseDatasheetInBrowser(
  pdfBytes: Uint8Array,
  filename: string,
  categoryHint: ComponentCategory = 'auto',
): Promise<ParsedDatasheet> {
  const docId = uid('doc')
  const warnings: string[] = []
  // Always slice() so pdf.js worker transfer doesn't detach our retained pdfBytes
  const loadingTask = pdfjsLib.getDocument({ data: pdfBytes.slice() })
  const pdfDoc = await loadingTask.promise

  const allParams: RawParameter[] = []
  const allCharts: ExtractedChart[] = []
  const fullTextParts: string[] = []
  let page1Spans: TextSpan[] = []
  let lastSection = 'Electrical Characteristics'
  let tableCounter = 0

  try {
    for (let pageNum = 1; pageNum <= pdfDoc.numPages; pageNum++) {
      const page = await pdfDoc.getPage(pageNum)
      const vp = page.getViewport({ scale: 1.0 })
      const tc = await page.getTextContent()

      const spans: TextSpan[] = []
      for (const item of tc.items) {
        if (!('str' in item) || !item.str) continue
        const tx = pdfjsLib.Util.transform(vp.transform, item.transform)
        const fontSize = Math.max(Math.abs(tx[0]), Math.abs(tx[3]), Math.abs(item.height || 0), 1)
        const x = tx[4]
        const h = Math.max(Math.abs(item.height || fontSize), 6)
        const top = tx[5] - h
        const w = Math.max(item.width || 0, 0)
        spans.push({
          str: item.str,
          x,
          xEnd: x + w,
          top,
          height: h,
          fontSize,
        })
      }

      if (pageNum === 1) page1Spans = spans
      const lines = groupIntoLines(spans)
      fullTextParts.push(lines.map((l) => l.fullText).join('\n'))

      const extracted = extractParamsFromLines(
        lines,
        pageNum,
        vp.width,
        vp.height,
        docId,
        lastSection,
        tableCounter,
      )
      allParams.push(...extracted.params)
      lastSection = extracted.lastSection
      tableCounter = extracted.tableCounter

      const pageCharts = await extractChartsFromPage(page, pageNum, lines, docId, allCharts.length)
      allCharts.push(...pageCharts)
    }
  } finally {
    await pdfDoc.destroy()
  }

  const fullText = fullTextParts.join('\n')
  const manufacturer = detectManufacturer(fullText, filename)
  const partNumber = detectPartNumber(page1Spans, filename)
  const category: ComponentCategory = categoryHint === 'auto' ? detectCategory(fullText, filename) : categoryHint
  const pkgMatch = fullText.slice(0, 3000).match(PACKAGE_RE)
  const packageName = pkgMatch ? pkgMatch[1] : ''
  const summary = fullText.split('\n').map((s) => s.trim()).filter(Boolean).slice(0, 4).join(' | ').slice(0, 220)

  if (!allParams.length) {
    warnings.push('未能自动识别电气参数表（可能为扫描版 PDF 或非标准排版的规格书）。')
  }
  if (!allCharts.length) {
    warnings.push('未自动检测到带图题的曲线图，可在「查看原 PDF」中手动拖拽框选补图。')
  }

  for (const p of allParams) {
    normalizeParameterComputeLayer(p, category)
  }

  return {
    doc_id: docId,
    filename,
    part_number: partNumber,
    manufacturer,
    category,
    category_label: CATEGORY_LABELS[category] || '其他器件',
    package: packageName,
    summary,
    page_count: pdfDoc.numPages,
    parameters: allParams,
    charts: allCharts,
    pdfBytes,
    warnings,
  }
}

export async function renderPageToCanvas(
  pdfBytes: Uint8Array,
  pageNum: number,
  canvas: HTMLCanvasElement,
  scale = 1.6,
): Promise<void> {
  const pdfDoc = await pdfjsLib.getDocument({ data: pdfBytes.slice() }).promise
  try {
    const safePage = Math.max(1, Math.min(pdfDoc.numPages, pageNum))
    const page = await pdfDoc.getPage(safePage)
    const vp = page.getViewport({ scale })
    canvas.width = Math.ceil(vp.width)
    canvas.height = Math.ceil(vp.height)
    const ctx = canvas.getContext('2d')
    if (!ctx) return
    ctx.fillStyle = '#ffffff'
    ctx.fillRect(0, 0, canvas.width, canvas.height)
    await page.render({ canvasContext: ctx, viewport: vp }).promise
  } finally {
    await pdfDoc.destroy()
  }
}

export async function cropManualChartInBrowser(
  pdfBytes: Uint8Array,
  docId: string,
  pageNum: number,
  normBbox: [number, number, number, number],
  caption = '',
  curveCategory = '',
): Promise<ExtractedChart> {
  const pdfDoc = await pdfjsLib.getDocument({ data: pdfBytes.slice() }).promise
  try {
    const safePage = Math.max(1, Math.min(pdfDoc.numPages, pageNum))
    const page = await pdfDoc.getPage(safePage)
    const scale = 2.6
    const vp = page.getViewport({ scale })
    const full = document.createElement('canvas')
    full.width = Math.ceil(vp.width)
    full.height = Math.ceil(vp.height)
    const fctx = full.getContext('2d')
    if (!fctx) throw new Error('无法初始化浏览器画布上下文')
    fctx.fillStyle = '#ffffff'
    fctx.fillRect(0, 0, full.width, full.height)
    await page.render({ canvasContext: fctx, viewport: vp }).promise

    const [nx0, ny0, nx1, ny1] = normBbox
    const x0 = Math.max(0, Math.floor(Math.min(nx0, nx1) * full.width))
    const y0 = Math.max(0, Math.floor(Math.min(ny0, ny1) * full.height))
    const x1 = Math.min(full.width, Math.ceil(Math.max(nx0, nx1) * full.width))
    const y1 = Math.min(full.height, Math.ceil(Math.max(ny0, ny1) * full.height))
    const cw = x1 - x0
    const ch = y1 - y0
    if (cw < 24 || ch < 24) {
      throw new Error('框选区域过小，请重新框选。')
    }

    const out = document.createElement('canvas')
    out.width = cw
    out.height = ch
    const octx = out.getContext('2d')
    if (!octx) throw new Error('无法创建裁剪画布')
    octx.fillStyle = '#ffffff'
    octx.fillRect(0, 0, cw, ch)
    octx.drawImage(full, x0, y0, cw, ch, 0, 0, cw, ch)

    const capText = caption.trim() || `手动截取 (P.${safePage})`
    const autoCls = classifyCurve(curveCategory || capText)
    const catKey = curveCategory || autoCls.key
    const catLabel = curveCategory ? (autoCls.key !== 'other' ? autoCls.label : curveCategory) : autoCls.label

    return {
      chart_id: `${docId}_mc_${uid('m')}`,
      doc_id: docId,
      page: safePage,
      figure_number: `Manual P.${safePage}`,
      raw_title: capText,
      caption: capText,
      curve_category: catKey,
      curve_label: catLabel,
      imageDataUrl: out.toDataURL('image/png'),
      width: cw,
      height: ch,
      is_manual: true,
    }
  } finally {
    await pdfDoc.destroy()
  }
}
