export type ComponentCategory =
  | 'auto'
  | 'mosfet'
  | 'gate_driver'
  | 'opamp'
  | 'comparator'
  | 'capacitor'
  | 'resistor'
  | 'other'

export const CATEGORY_LABELS: Record<ComponentCategory, string> = {
  auto: '自动识别',
  mosfet: 'MOSFET',
  gate_driver: '驱动芯片',
  opamp: '运放',
  comparator: '比较器',
  capacitor: '电解电容',
  resistor: '电阻',
  other: '其他器件',
}

export type BetterDirection = 'lower' | 'higher' | 'neutral'

export type AIProvider = 'disabled' | 'openai_compatible' | 'gemini' | 'ollama'

export interface AIConfig {
  enabled: boolean
  provider: AIProvider
  base_url: string
  api_key: string
  model: string
  timeout_seconds: number
}

export interface CategoryOption {
  value: ComponentCategory
  label: string
}

export interface SampleGroup {
  group_id: string
  title: string
  category: ComponentCategory
  description: string
  files: string[]
}

export const SAMPLE_GROUPS: SampleGroup[] = [
  {
    group_id: 'mosfet',
    title: '650V 功率 MOSFET (3器件)',
    category: 'mosfet',
    description: 'Infineon / ST / onsemi 三家对比，演示跨厂商命名对齐、mΩ vs Ω 单位归一化及 ID=24A vs 28A 条件差异检测。',
    files: [
      'Infineon_IPW60R040C7_Sample.pdf',
      'ST_STW62N65M5_Sample.pdf',
      'Onsemi_NTHL045N65S3F_Sample.pdf',
    ],
  },
  {
    group_id: 'gate_driver',
    title: '隔离双通道驱动芯片 (2器件)',
    category: 'gate_driver',
    description: 'TI UCC21520 vs Infineon 2EDF7275K，对比驱动电流、CMTI、传输延迟及隔离耐压。',
    files: [
      'TI_UCC21520_Sample.pdf',
      'Infineon_2EDF7275K_Sample.pdf',
    ],
  },
  {
    group_id: 'capacitor',
    title: '1000µF 35V 低 ESR 电解电容 (2器件)',
    category: 'capacitor',
    description: 'Nichicon UHE vs Rubycon ZLJ，对比 ESR、纹波电流密度、寿命及阻抗-频率曲线。',
    files: [
      'Nichicon_UHE1V102MHD_Sample.pdf',
      'Rubycon_35ZLJ1000M_Sample.pdf',
    ],
  },
  {
    group_id: 'opamp',
    title: '零漂移精密运放 (2器件)',
    category: 'opamp',
    description: 'TI OPA2189 vs ADI ADA4522-2，对比失调电压、温漂、GBW、噪声密度与开环增益曲线。',
    files: [
      'TI_OPA2189_Sample.pdf',
      'ADI_ADA4522-2_Sample.pdf',
    ],
  },
]

export const CATEGORY_OPTIONS: CategoryOption[] = [
  { value: 'auto', label: '自动识别' },
  { value: 'mosfet', label: 'MOSFET' },
  { value: 'gate_driver', label: '驱动芯片' },
  { value: 'opamp', label: '运放' },
  { value: 'comparator', label: '比较器' },
  { value: 'capacitor', label: '电解电容' },
  { value: 'resistor', label: '电阻' },
]

export interface RawParameter {
  param_id: string
  doc_id: string
  section: string
  raw_name: string
  raw_symbol: string
  raw_conditions: string
  raw_min: string
  raw_typ: string
  raw_max: string
  raw_unit: string
  page: number
  source_table_idx: number
  // Compute layer (never overwrites raw_* fields)
  canonical_key: string | null
  condition_signature: string
  norm_min: number | null
  norm_typ: number | null
  norm_max: number | null
  norm_unit: string
  display_primary: string
  compare_value_si: number | null
  compare_value_kind: string
}

export interface ExtractedChart {
  chart_id: string
  doc_id: string
  page: number
  figure_number: string
  raw_title: string
  caption: string
  curve_category: string
  curve_label: string
  imageDataUrl: string
  width: number
  height: number
  is_manual: boolean
}

export interface ParsedDatasheet {
  doc_id: string
  filename: string
  part_number: string
  manufacturer: string
  category: ComponentCategory
  category_label: string
  package: string
  summary: string
  page_count: number
  parameters: RawParameter[]
  charts: ExtractedChart[]
  pdfBytes: Uint8Array
  warnings: string[]
}

export interface AlignedRow {
  row_id: string
  section_label: string
  canonical_key: string | null
  base_raw_name: string
  base_raw_symbol: string
  condition_signature: string
  better_direction: BetterDirection
  cells: Record<string, RawParameter | null>
  has_difference: boolean
  condition_mismatch: boolean
  condition_diff_note: string
  unit_mismatch: boolean
  best_doc_ids: string[]
  deltas_vs_base: Record<string, string>
  diff_summary: string
  is_ai_aligned: boolean
  is_manual_aligned: boolean
  match_confidence: number
}

export interface AlignedChartGroup {
  group_id: string
  curve_category: string
  group_title: string
  charts_by_doc: Record<string, ExtractedChart[]>
  is_ai_aligned: boolean
}

export interface DerivedMetric {
  metric_id: string
  name: string
  formula: string
  unit: string
  better_direction: BetterDirection
  values_by_doc: Record<string, number | null>
  formatted_by_doc: Record<string, string>
  best_doc_ids: string[]
  note: string
}

export interface ManualLinkParams {
  param_ids_by_doc: Record<string, string>
  section_label?: string
  row_name?: string
}

export interface ComparisonResult {
  session_id: string
  category: ComponentCategory
  category_label: string
  base_doc_id: string
  documents: ParsedDatasheet[]
  aligned_rows: AlignedRow[]
  unmatched_by_doc: Record<string, RawParameter[]>
  chart_groups: AlignedChartGroup[]
  unmatched_charts: Record<string, ExtractedChart[]>
  derived_metrics: DerivedMetric[]
  stats: Record<string, number>
  ai_enabled: boolean
  ai_model: string
  ai_insights: string
  ai_warning: string
}

export const DEVICE_ACCENTS = [
  { hex: '#4f46e5', bg: 'bg-indigo-50', text: 'text-indigo-700', border: 'border-indigo-500', badge: 'bg-indigo-100 text-indigo-800' },
  { hex: '#0d9488', bg: 'bg-teal-50', text: 'text-teal-700', border: 'border-teal-500', badge: 'bg-teal-100 text-teal-800' },
  { hex: '#d97706', bg: 'bg-amber-50', text: 'text-amber-700', border: 'border-amber-500', badge: 'bg-amber-100 text-amber-800' },
  { hex: '#e11d48', bg: 'bg-rose-50', text: 'text-rose-700', border: 'border-rose-500', badge: 'bg-rose-100 text-rose-800' },
  { hex: '#7c3aed', bg: 'bg-violet-50', text: 'text-violet-700', border: 'border-violet-500', badge: 'bg-violet-100 text-violet-800' },
  { hex: '#0284c7', bg: 'bg-sky-50', text: 'text-sky-700', border: 'border-sky-500', badge: 'bg-sky-100 text-sky-800' },
]

export const DEFAULT_AI_CONFIG: AIConfig = {
  enabled: false,
  provider: 'openai_compatible',
  base_url: 'https://api.openai.com/v1',
  api_key: '',
  model: 'gpt-4o-mini',
  timeout_seconds: 45,
}
