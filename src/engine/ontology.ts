import type {
  BetterDirection,
  ComponentCategory,
  DerivedMetric,
  ParsedDatasheet,
  RawParameter,
} from './types'

export interface CanonicalParamDef {
  key: string
  section: string
  label: string
  symbols: string[]
  namePatterns: RegExp[]
  baseUnit: string
  better: BetterDirection
  conditionAware?: boolean
  excludePatterns?: RegExp[]
}

export const ONTOLOGY: Partial<Record<ComponentCategory, CanonicalParamDef[]>> = {
  mosfet: [
    { key: 'v_ds', section: 'Ratings', label: 'VDS', symbols: ['vds', 'vdss'], namePatterns: [/drain[- ]?(?:to[- ]?)?source\s+voltage/i, /漏源电压/], baseUnit: 'V', better: 'higher' },
    { key: 'i_d', section: 'Ratings', label: 'ID', symbols: ['id', 'id,cont'], namePatterns: [/continuous\s+drain\s+current/i, /drain\s+current\s*\(continuous\)/i, /连续漏极电流/], baseUnit: 'A', better: 'higher' },
    { key: 'i_dm', section: 'Ratings', label: 'IDM', symbols: ['idm', 'id,pulse'], namePatterns: [/pulsed\s+drain\s+current/i, /drain\s+current\s*\(pulsed\)/i, /脉冲漏极电流/], baseUnit: 'A', better: 'higher' },
    { key: 'p_tot', section: 'Ratings', label: 'PD', symbols: ['ptot', 'pd'], namePatterns: [/(?:total\s+)?power\s+dissipation/i, /功耗/], baseUnit: 'W', better: 'higher' },
    { key: 'v_gs_max', section: 'Ratings', label: 'VGS', symbols: ['vgs'], namePatterns: [/gate[- ]?(?:to[- ]?)?source\s+voltage/i, /栅源电压/], baseUnit: 'V', better: 'neutral', excludePatterns: [/threshold/i, /leakage/i, /vgs\(th\)/i] },
    { key: 't_j', section: 'Ratings', label: 'Tj', symbols: ['tj', 'tjmax'], namePatterns: [/junction\s+temp/i, /结温/], baseUnit: '°C', better: 'higher' },
    { key: 'r_thjc', section: 'Thermal', label: 'RthJC', symbols: ['rthjc', 'rthj-case', 'rθjc', 'rjc'], namePatterns: [/thermal\s+resistance.*case/i, /junction[- ]?(?:to[- ]?)?case\s+thermal/i, /结壳热阻/], baseUnit: '°C/W', better: 'lower' },
    { key: 'r_thja', section: 'Thermal', label: 'RthJA', symbols: ['rthja', 'rthj-amb', 'rθja', 'rja'], namePatterns: [/thermal\s+resistance.*amb/i, /junction[- ]?(?:to[- ]?)?ambient\s+thermal/i, /结环热阻/], baseUnit: '°C/W', better: 'lower' },
    { key: 'v_brdss', section: 'Static', label: 'V(BR)DSS', symbols: ['v(br)dss', 'bvdss', 'vbrdss'], namePatterns: [/breakdown\s+voltage/i, /击穿电压/], baseUnit: 'V', better: 'higher' },
    { key: 'v_gsth', section: 'Static', label: 'VGS(th)', symbols: ['vgs(th)', 'vth'], namePatterns: [/gate\s+threshold\s+voltage/i, /开启电压/, /阈值电压/], baseUnit: 'V', better: 'neutral' },
    { key: 'i_dss', section: 'Static', label: 'IDSS', symbols: ['idss'], namePatterns: [/zero\s+gate\s+voltage\s+drain\s+current/i, /漏源漏电流/], baseUnit: 'A', better: 'lower' },
    { key: 'i_gss', section: 'Static', label: 'IGSS', symbols: ['igss', 'igssf', 'igssr'], namePatterns: [/gate[- ]?(?:to[- ]?)?(?:source|body)\s+leakage/i, /栅极漏电流/], baseUnit: 'A', better: 'lower' },
    { key: 'r_dson', section: 'Static', label: 'RDS(on)', symbols: ['rds(on)', 'rdson'], namePatterns: [/on[- ]?(?:state\s+)?resistance/i, /导通电阻/], baseUnit: 'Ω', better: 'lower', conditionAware: true },
    { key: 'c_iss', section: 'Dynamic', label: 'Ciss', symbols: ['ciss'], namePatterns: [/input\s+capacitance/i, /输入电容/], baseUnit: 'F', better: 'lower' },
    { key: 'c_oss', section: 'Dynamic', label: 'Coss', symbols: ['coss'], namePatterns: [/output\s+capacitance/i, /输出电容/], baseUnit: 'F', better: 'lower', excludePatterns: [/effective/i, /co\(er\)/i, /co\(tr\)/i] },
    { key: 'c_rss', section: 'Dynamic', label: 'Crss', symbols: ['crss'], namePatterns: [/reverse\s+transfer\s+capacitance/i, /反向传输电容/], baseUnit: 'F', better: 'lower' },
    { key: 'q_g', section: 'Dynamic', label: 'Qg', symbols: ['qg', 'qg,tot'], namePatterns: [/total\s+gate\s+charge/i, /总栅电荷/], baseUnit: 'C', better: 'lower' },
    { key: 'q_gs', section: 'Dynamic', label: 'Qgs', symbols: ['qgs'], namePatterns: [/gate[- ]?(?:to[- ]?)?source\s+charge/i, /栅源电荷/], baseUnit: 'C', better: 'lower' },
    { key: 'q_gd', section: 'Dynamic', label: 'Qgd', symbols: ['qgd'], namePatterns: [/gate[- ]?(?:to[- ]?)?drain\s+charge/i, /米勒电荷/, /栅漏电荷/], baseUnit: 'C', better: 'lower' },
    { key: 't_don', section: 'Switching', label: 'td(on)', symbols: ['td(on)', 'tdon'], namePatterns: [/turn[- ]?on\s+delay/i, /开通延迟/], baseUnit: 's', better: 'lower' },
    { key: 't_r', section: 'Switching', label: 'tr', symbols: ['tr'], namePatterns: [/\brise\s+time\b/i, /上升时间/], baseUnit: 's', better: 'lower' },
    { key: 't_doff', section: 'Switching', label: 'td(off)', symbols: ['td(off)', 'tdoff'], namePatterns: [/turn[- ]?off\s+delay/i, /关断延迟/], baseUnit: 's', better: 'lower' },
    { key: 't_f', section: 'Switching', label: 'tf', symbols: ['tf'], namePatterns: [/\bfall\s+time\b/i, /下降时间/], baseUnit: 's', better: 'lower' },
    { key: 'v_sd', section: 'Body Diode', label: 'VSD', symbols: ['vsd', 'vf'], namePatterns: [/diode\s+forward\s+voltage/i, /forward\s+diode\s+voltage/i, /体二极管压降/], baseUnit: 'V', better: 'lower' },
    { key: 't_rr', section: 'Body Diode', label: 'trr', symbols: ['trr'], namePatterns: [/reverse\s+recovery\s+time/i, /反向恢复时间/], baseUnit: 's', better: 'lower' },
    { key: 'q_rr', section: 'Body Diode', label: 'Qrr', symbols: ['qrr'], namePatterns: [/reverse\s+recovery\s+charge/i, /反向恢复电荷/], baseUnit: 'C', better: 'lower' },
  ],
  gate_driver: [
    { key: 'v_ddi', section: 'Supply', label: 'VCCI/VDDI', symbols: ['vcci', 'vddi', 'vcc1'], namePatterns: [/input\s+(?:side\s+)?supply\s+voltage/i, /输入侧电源/], baseUnit: 'V', better: 'neutral' },
    { key: 'v_ddo', section: 'Supply', label: 'VDD/VDDA', symbols: ['vdd', 'vdda', 'vcc2'], namePatterns: [/output\s+(?:driver\s+)?supply\s+voltage/i, /输出侧电源/], baseUnit: 'V', better: 'higher' },
    { key: 'v_iso', section: 'Isolation', label: 'VISO', symbols: ['viso', 'viorm'], namePatterns: [/isolation\s+(?:withstand\s+)?voltage/i, /隔离耐压/], baseUnit: 'V', better: 'higher' },
    { key: 'cmti', section: 'Isolation', label: 'CMTI', symbols: ['cmti', 'dv/dt'], namePatterns: [/common[- ]?mode\s+transient\s+immunity/i, /共模瞬态抗扰/], baseUnit: 'V/ns', better: 'higher' },
    { key: 't_j', section: 'Ratings', label: 'TJ', symbols: ['tj'], namePatterns: [/junction\s+temp/i, /结温/], baseUnit: '°C', better: 'higher' },
    { key: 'i_osrc', section: 'Output', label: 'IO+', symbols: ['io+', 'io_src'], namePatterns: [/(?:output\s+)?peak\s+source\s+current/i, /峰值拉电流/], baseUnit: 'A', better: 'higher' },
    { key: 'i_osnk', section: 'Output', label: 'IO-', symbols: ['io-', 'io_snk'], namePatterns: [/(?:output\s+)?peak\s+sink\s+current/i, /峰值灌电流/], baseUnit: 'A', better: 'higher' },
    { key: 't_plh', section: 'Dynamic', label: 'tPLH', symbols: ['tplh', 'tpd,on'], namePatterns: [/propagation\s+delay.*low[- ]?to[- ]?high/i, /turn[- ]?on\s+propagation\s+delay/i, /开通传输延迟/], baseUnit: 's', better: 'lower' },
    { key: 't_phl', section: 'Dynamic', label: 'tPHL', symbols: ['tphl', 'tpd,off'], namePatterns: [/propagation\s+delay.*high[- ]?to[- ]?low/i, /turn[- ]?off\s+propagation\s+delay/i, /关断传输延迟/], baseUnit: 's', better: 'lower' },
    { key: 't_dm', section: 'Dynamic', label: 'tDM', symbols: ['tdm', 'tpd_match'], namePatterns: [/delay\s+matching/i, /通道延迟匹配/], baseUnit: 's', better: 'lower' },
    { key: 'pwd', section: 'Dynamic', label: 'PWD', symbols: ['pwd'], namePatterns: [/pulse\s+width\s+distortion/i, /脉宽失真/], baseUnit: 's', better: 'lower' },
    { key: 'v_uvlo', section: 'Protection', label: 'VUVLO+', symbols: ['vuvlo+', 'uvlo+', 'vuvlo'], namePatterns: [/uvlo.*(?:turn[- ]?on|rising|threshold)/i, /欠压锁定/], baseUnit: 'V', better: 'neutral' },
    { key: 'i_q', section: 'Supply', label: 'IQ', symbols: ['iq', 'iddq', 'icc'], namePatterns: [/quiescent\s+(?:supply\s+)?current/i, /静态电流/], baseUnit: 'A', better: 'lower' },
  ],
  opamp: [
    { key: 'v_s', section: 'Supply', label: 'VS', symbols: ['vs', 'vsy'], namePatterns: [/(?:total\s+)?supply\s+voltage/i, /供电电压/], baseUnit: 'V', better: 'higher' },
    { key: 'v_os', section: 'Precision', label: 'Vos', symbols: ['vos'], namePatterns: [/(?:input\s+)?offset\s+voltage$/i, /input\s+offset\s+voltage(?!\s+drift)/i, /失调电压/], baseUnit: 'V', better: 'lower', excludePatterns: [/drift/i, /dvos/i] },
    { key: 'dv_os_dt', section: 'Precision', label: 'dVos/dT', symbols: ['dvos/dt', 'tcvos'], namePatterns: [/offset\s+(?:voltage\s+)?drift/i, /失调温漂/], baseUnit: 'V/°C', better: 'lower' },
    { key: 'i_b', section: 'Precision', label: 'IB', symbols: ['ib'], namePatterns: [/input\s+bias\s+current/i, /偏置电流/], baseUnit: 'A', better: 'lower' },
    { key: 'gbw', section: 'Dynamic', label: 'GBW', symbols: ['gbw', 'gbwp'], namePatterns: [/gain\s+bandwidth\s+product/i, /增益带宽积/], baseUnit: 'Hz', better: 'higher' },
    { key: 'sr', section: 'Dynamic', label: 'SR', symbols: ['sr'], namePatterns: [/slew\s+rate/i, /压摆率/], baseUnit: 'V/µs', better: 'higher' },
    { key: 'e_n', section: 'Noise', label: 'en', symbols: ['en'], namePatterns: [/(?:input\s+)?voltage\s+noise\s+density/i, /噪声密度/], baseUnit: 'nV/√Hz', better: 'lower' },
    { key: 'cmrr', section: 'Precision', label: 'CMRR', symbols: ['cmrr'], namePatterns: [/common[- ]?mode\s+rejection/i, /共模抑制比/], baseUnit: 'dB', better: 'higher' },
    { key: 'psrr', section: 'Precision', label: 'PSRR', symbols: ['psrr'], namePatterns: [/power[- ]?supply\s+rejection/i, /电源抑制比/], baseUnit: 'dB', better: 'higher' },
    { key: 'i_q', section: 'Supply', label: 'IQ', symbols: ['iq', 'isy'], namePatterns: [/(?:quiescent|supply)\s+current/i, /静态电流/], baseUnit: 'A', better: 'lower' },
  ],
  comparator: [
    { key: 'v_s', section: 'Supply', label: 'VS', symbols: ['vs', 'vcc'], namePatterns: [/supply\s+voltage/i, /供电电压/], baseUnit: 'V', better: 'higher' },
    { key: 'v_os', section: 'Precision', label: 'Vos', symbols: ['vos'], namePatterns: [/(?:input\s+)?offset\s+voltage/i, /失调电压/], baseUnit: 'V', better: 'lower' },
    { key: 'i_b', section: 'Precision', label: 'IB', symbols: ['ib'], namePatterns: [/input\s+bias\s+current/i, /偏置电流/], baseUnit: 'A', better: 'lower' },
    { key: 't_pd', section: 'Dynamic', label: 'tpd', symbols: ['tpd', 'tplh', 'tphl'], namePatterns: [/propagation\s+delay/i, /传输延迟/], baseUnit: 's', better: 'lower' },
    { key: 'v_hys', section: 'Precision', label: 'VHYS', symbols: ['vhys', 'hys'], namePatterns: [/hysteresis/i, /迟滞电压/], baseUnit: 'V', better: 'neutral' },
    { key: 'i_q', section: 'Supply', label: 'IQ', symbols: ['iq', 'icc'], namePatterns: [/(?:quiescent|supply)\s+current/i, /静态电流/], baseUnit: 'A', better: 'lower' },
  ],
  capacitor: [
    { key: 'cap', section: 'Electrical', label: 'CR', symbols: ['cr', 'c'], namePatterns: [/(?:rated|nominal)\s+capacitance/i, /标称容量/, /额定容量/], baseUnit: 'F', better: 'neutral' },
    { key: 'v_r', section: 'Electrical', label: 'VR', symbols: ['vr', 'wv'], namePatterns: [/rated\s+(?:working\s+)?voltage/i, /额定电压/], baseUnit: 'V', better: 'higher' },
    { key: 'tan_d', section: 'Electrical', label: 'tan δ', symbols: ['tanδ', 'tand', 'df'], namePatterns: [/dissipation\s+factor/i, /tan\s*delta/i, /损耗角正切/], baseUnit: '', better: 'lower' },
    { key: 'esr', section: 'Electrical', label: 'ESR/Z', symbols: ['esr', 'z'], namePatterns: [/impedance/i, /\besr\b/i, /等效串联电阻/], baseUnit: 'Ω', better: 'lower' },
    { key: 'i_r', section: 'Electrical', label: 'IR', symbols: ['ir', 'irip'], namePatterns: [/(?:rated|permissible)\s+ripple\s+current/i, /额定纹波电流/], baseUnit: 'A', better: 'higher' },
    { key: 'i_l', section: 'Electrical', label: 'IL', symbols: ['il', 'ileak'], namePatterns: [/leakage\s+current/i, /漏电流/], baseUnit: 'A', better: 'lower' },
    { key: 'life', section: 'Reliability', label: 'Endurance', symbols: ['life', 'endurance'], namePatterns: [/endurance/i, /load\s+life/i, /寿命/], baseUnit: 'h', better: 'higher' },
    { key: 'dim_d', section: 'Mechanical', label: 'D', symbols: ['d'], namePatterns: [/(?:case\s+)?diameter/i, /直径/], baseUnit: 'm', better: 'lower' },
    { key: 'dim_l', section: 'Mechanical', label: 'L', symbols: ['l'], namePatterns: [/(?:case\s+)?length/i, /高度/, /长度/], baseUnit: 'm', better: 'lower' },
  ],
  resistor: [
    { key: 'r_nom', section: 'Electrical', label: 'R', symbols: ['r', 'rnom'], namePatterns: [/resistance\s+value/i, /nominal\s+resistance/i, /标称阻值/], baseUnit: 'Ω', better: 'neutral' },
    { key: 'tol', section: 'Electrical', label: 'Tolerance', symbols: ['tol'], namePatterns: [/tolerance/i, /精度/, /容差/], baseUnit: '%', better: 'lower' },
    { key: 'p_rat', section: 'Ratings', label: 'P', symbols: ['p', 'prated'], namePatterns: [/power\s+rating/i, /rated\s+power/i, /额定功率/], baseUnit: 'W', better: 'higher' },
    { key: 'tcr', section: 'Electrical', label: 'TCR', symbols: ['tcr'], namePatterns: [/temperature\s+coefficient/i, /tcr/i, /温度系数/], baseUnit: 'ppm/°C', better: 'lower' },
    { key: 'v_max', section: 'Ratings', label: 'Vmax', symbols: ['vmax'], namePatterns: [/max\.?\s*working\s+voltage/i, /工作电压/], baseUnit: 'V', better: 'higher' },
  ],
}

export const CURVE_TAXONOMY: Array<{ key: string; label: string; patterns: RegExp[] }> = [
  { key: 'output_char', label: '输出特性曲线 (ID vs VDS)', patterns: [/output\s+char/i, /id\s*vs\.?\s*vds/i, /输出特性/] },
  { key: 'rdson_vs_tj', label: '导通电阻 vs 结温 (RDS(on) vs Tj)', patterns: [/on[- ]?(?:state\s+)?resistance\s+vs/i, /rds\(?on\)?\s*vs/i, /导通电阻.*温/] },
  { key: 'transfer_char', label: '转移特性曲线 (ID vs VGS)', patterns: [/transfer\s+char/i, /id\s*vs\.?\s*vgs/i, /转移特性/] },
  { key: 'gate_charge', label: '栅电荷特性曲线 (VGS vs Qg)', patterns: [/gate\s+charge/i, /\bqg\b/i, /栅电荷/] },
  { key: 'cap_vs_vds', label: '结电容 vs 电压 (Ciss/Coss/Crss)', patterns: [/capacitance\s+vs/i, /coss/i, /ciss/i, /电容.*电压/] },
  { key: 'soa', label: '安全工作区 (SOA)', patterns: [/safe\s+operating\s+area/i, /\bsoa\b/i, /安全工作区/] },
  { key: 'thermal_imp', label: '瞬态热阻 (ZthJC)', patterns: [/thermal\s+impedance/i, /zthjc/i, /瞬态热阻/] },
  { key: 'body_diode', label: '体二极管正向特性', patterns: [/diode\s+forward/i, /body\s+diode/i, /体二极管/] },
  { key: 'delay_vs_temp', label: '传输延迟 vs 温度', patterns: [/propagation\s+delay\s+vs/i, /delay\s+vs\.?\s*temp/i, /传输延迟/] },
  { key: 'icc_vs_freq', label: '供电电流 vs 频率', patterns: [/supply\s+current\s+vs/i, /idd.*freq/i, /icc.*freq/i, /电流.*频率/] },
  { key: 'impedance_vs_freq', label: '阻抗/ESR vs 频率', patterns: [/impedance\s+vs/i, /esr\s+vs/i, /阻抗.*频/] },
  { key: 'ripple_mult', label: '纹波电流频率系数', patterns: [/ripple\s+current.*freq/i, /frequency\s+coeff/i, /纹波.*系数/] },
  { key: 'aol_vs_freq', label: '开环增益/相位 vs 频率', patterns: [/open[- ]?loop\s+gain/i, /aol\s+vs/i, /开环增益/] },
  { key: 'noise_vs_freq', label: '输入电压噪声密度 vs 频率', patterns: [/noise\s+density\s+vs/i, /voltage\s+noise\s+vs/i, /噪声.*频/] },
  { key: 'power_derating', label: '功率降额曲线', patterns: [/power\s+derating/i, /derating\s+curve/i, /降额/] },
]

export function classifyCurve(caption: string): { key: string; label: string } {
  const text = (caption || '').toLowerCase()
  for (const item of CURVE_TAXONOMY) {
    if (item.patterns.some((p) => p.test(text))) {
      return { key: item.key, label: item.label }
    }
  }
  return { key: 'other', label: '其他曲线' }
}

export function detectCategory(text: string, filename = ''): ComponentCategory {
  const combined = `${filename}\n${text.slice(0, 4500)}`.toLowerCase()
  const rules: Array<[ComponentCategory, RegExp[]]> = [
    ['mosfet', [/\bmosfet\b/i, /\bcoolmos\b/i, /\bsuperfet\b/i, /\bmdmesh\b/i, /rds\(on\)/i, /\bvds\b/i, /\bcoss\b/i, /\bqgd\b/i]],
    ['gate_driver', [/gate\s+driver/i, /eicedriver/i, /\bcmti\b/i, /\buvlo\b/i, /isolated\s+dual[- ]channel/i, /\btplh\b/i, /\bviso\b/i, /\bucc21\d+/i, /\b2edf\d+/i]],
    ['opamp', [/op[- ]?amp/i, /operational\s+amplifier/i, /\bgbw\b/i, /slew\s+rate/i, /zero[- ]drift/i, /offset\s+voltage/i, /nv\/√hz/i, /\bopa\d+/i, /\bada45\d+/i]],
    ['comparator', [/\bcomparator\b/i, /hysteresis/i, /overdrive/i, /\blmv\d+/i, /\btlv\d+/i]],
    ['capacitor', [/electrolytic\s+capacitor/i, /rated\s+capacitance/i, /ripple\s+current/i, /dissipation\s+factor/i, /tan\s*[δd]/i, /\bnichicon\b/i, /\brubycon\b/i]],
    ['resistor', [/\bresistor\b/i, /power\s+rating/i, /\btcr\b/i, /ppm\/°c/i, /shunt\s+resistor/i]],
  ]
  let bestCat: ComponentCategory = 'other'
  let bestScore = 0
  for (const [cat, pats] of rules) {
    const score = pats.reduce((acc, p) => acc + (p.test(combined) ? 1 : 0), 0)
    if (score > bestScore) {
      bestScore = score
      bestCat = cat
    }
  }
  return bestCat
}

const UNIT_SCALE: Record<string, [number, string]> = {
  'mω': [1e-3, 'Ω'], mohm: [1e-3, 'Ω'],
  'ω': [1, 'Ω'], ohm: [1, 'Ω'],
  'kω': [1e3, 'Ω'], kohm: [1e3, 'Ω'],
  pf: [1e-12, 'F'], nf: [1e-9, 'F'], 'µf': [1e-6, 'F'], uf: [1e-6, 'F'], mf: [1e-3, 'F'], f: [1, 'F'],
  pc: [1e-12, 'C'], nc: [1e-9, 'C'], 'µc': [1e-6, 'C'], uc: [1e-6, 'C'], mc: [1e-3, 'C'], c: [1, 'C'],
  ps: [1e-12, 's'], ns: [1e-9, 's'], 'µs': [1e-6, 's'], us: [1e-6, 's'], ms: [1e-3, 's'], s: [1, 's'],
  h: [1, 'h'], hr: [1, 'h'], hrs: [1, 'h'], hours: [1, 'h'],
  nv: [1e-9, 'V'], 'µv': [1e-6, 'V'], uv: [1e-6, 'V'], mv: [1e-3, 'V'], v: [1, 'V'], kv: [1e3, 'V'], kvrms: [1e3, 'V'],
  pa: [1e-12, 'A'], na: [1e-9, 'A'], 'µa': [1e-6, 'A'], ua: [1e-6, 'A'], ma: [1e-3, 'A'], a: [1, 'A'],
  'µw': [1e-6, 'W'], uw: [1e-6, 'W'], mw: [1e-3, 'W'], w: [1, 'W'], kw: [1e3, 'W'],
  'µj': [1e-6, 'J'], uj: [1e-6, 'J'], mj: [1e-3, 'J'], j: [1, 'J'],
  hz: [1, 'Hz'], khz: [1e3, 'Hz'], mhz: [1e6, 'Hz'], ghz: [1e9, 'Hz'],
  '°c/w': [1, '°C/W'], 'k/w': [1, '°C/W'], 'c/w': [1, '°C/W'],
  '°c': [1, '°C'],
  'µv/°c': [1e-6, 'V/°C'], 'uv/°c': [1e-6, 'V/°C'], 'mv/°c': [1e-3, 'V/°C'], 'v/°c': [1, 'V/°C'],
  'v/µs': [1, 'V/µs'], 'v/us': [1, 'V/µs'],
  'v/ns': [1, 'V/ns'], 'kv/µs': [1, 'V/ns'],
  'nv/√hz': [1, 'nV/√Hz'], 'nv/rt(hz)': [1, 'nV/√Hz'],
  mm: [1e-3, 'm'], cm: [1e-2, 'm'], m: [1, 'm'],
  db: [1, 'dB'], '%': [1, '%'], 'ppm/°c': [1, 'ppm/°C'],
}

const NUM_RE = /[-+]?\d+(?:\.\d+)?(?:[eE][-+]?\d+)?/
const EMPTY_TOKENS = new Set(['', '-', '—', '–', 'N/A', 'n/a'])

function extractFirstFloat(valStr: string): number | null {
  if (!valStr) return null
  const s = valStr.trim().replace(/,/g, '').replace(/−/g, '-')
  if (EMPTY_TOKENS.has(s)) return null
  const m = s.match(NUM_RE)
  if (!m) return null
  const num = Number(m[0])
  return Number.isFinite(num) ? num : null
}

export function normalizeUnitRaw(u: string): string {
  return (u || '').trim().replace(/\u2126/g, 'Ω').replace(/\u03bc/g, 'µ')
}

export function parseValueToSI(valStr: string, unitStr: string): { val: number | null; unit: string } {
  const num = extractFirstFloat(valStr)
  const uRaw = normalizeUnitRaw(unitStr)
  if (num === null) return { val: null, unit: uRaw }
  if (uRaw === 'MΩ' || uRaw === 'Mohm') return { val: num * 1e6, unit: 'Ω' }
  const uKey = uRaw.toLowerCase().replace(/\s+/g, '')
  if (EMPTY_TOKENS.has(uKey)) return { val: num, unit: '' }
  const hit = UNIT_SCALE[uKey]
  if (hit) return { val: num * hit[0], unit: hit[1] }
  return { val: num, unit: uRaw }
}

function cleanSymbol(sym: string): string {
  return (sym || '').toLowerCase().replace(/\s+/g, '').replace(/θ/g, 'th').replace(/\u03bc/g, 'µ')
}

export function matchCanonicalParam(param: RawParameter, category: ComponentCategory): CanonicalParamDef | null {
  const defs = ONTOLOGY[category] || []
  const symC = cleanSymbol(param.raw_symbol)
  const nameC = (param.raw_name || '').toLowerCase().trim()

  if (symC) {
    for (const d of defs) {
      if (d.excludePatterns?.some((ep) => ep.test(nameC))) continue
      if (d.symbols.some((s) => symC === cleanSymbol(s))) return d
    }
  }
  for (const d of defs) {
    if (d.excludePatterns?.some((ep) => ep.test(nameC))) continue
    if (d.namePatterns.some((pat) => pat.test(nameC))) return d
  }
  return null
}

export function getCanonicalDef(category: ComponentCategory, key: string | null): CanonicalParamDef | null {
  if (!key) return null
  return (ONTOLOGY[category] || []).find((d) => d.key === key) || null
}

export function extractConditionSignature(cond: string): string {
  const text = (cond || '').toLowerCase().replace(/\s+/g, '')
  const parts: string[] = []
  const mTj = text.match(/tj=(-?\d+)/)
  if (mTj) parts.push(`tj=${mTj[1]}c`)
  const mVgs = text.match(/vgs=(\d+(?:\.\d+)?)/)
  if (mVgs) parts.push(`vgs=${mVgs[1]}v`)
  const mF = text.match(/f=(\d+(?:\.\d+)?)(khz|mhz|hz)/)
  if (mF) parts.push(`f=${mF[1]}${mF[2]}`)
  return parts.join(';')
}

const TRACKED_COND_KEYS = new Set(['ID', 'ISD', 'IS', 'IF', 'VGS', 'VDS', 'VDD', 'VR', 'TJ', 'TC', 'TA', 'F', 'RG', 'CL', 'RL', 'VCM'])

export function extractConditionKV(cond: string): Record<string, string> {
  const text = (cond || '').replace(/°C/g, 'C').replace(/\u03bc/g, 'µ')
  const kv: Record<string, string> = {}
  const re = /\b([A-Za-z][A-Za-z0-9(),]{0,7})\s*=\s*([±+\-]?\d+(?:\.\d+)?\s*[µnmMkKpP]?[VAΩΩHzsCW°]?)/g
  let m: RegExpExecArray | null
  while ((m = re.exec(text)) !== null) {
    const k = m[1].toUpperCase().replace(/,/g, '')
    const v = m[2].replace(/\s+/g, '').replace(/\u2126/g, 'Ω')
    if (TRACKED_COND_KEYS.has(k)) kv[k] = v
  }
  return kv
}

export function normalizeParameterComputeLayer(param: RawParameter, category: ComponentCategory): RawParameter {
  const nMin = parseValueToSI(param.raw_min, param.raw_unit)
  const nTyp = parseValueToSI(param.raw_typ, param.raw_unit)
  const nMax = parseValueToSI(param.raw_max, param.raw_unit)
  param.norm_min = nMin.val
  param.norm_typ = nTyp.val
  param.norm_max = nMax.val
  param.norm_unit = nTyp.unit || nMax.unit || nMin.unit || param.raw_unit.trim()

  const uSuffix = param.raw_unit && !EMPTY_TOKENS.has(param.raw_unit.trim()) ? ` ${param.raw_unit}` : ''
  if (param.raw_typ && !EMPTY_TOKENS.has(param.raw_typ.trim())) {
    param.display_primary = `${param.raw_typ}${uSuffix}`
    param.compare_value_si = param.norm_typ
    param.compare_value_kind = 'typ'
  } else if (param.raw_max && !EMPTY_TOKENS.has(param.raw_max.trim())) {
    param.display_primary = `${param.raw_max}${uSuffix} (max)`
    param.compare_value_si = param.norm_max
    param.compare_value_kind = 'max'
  } else if (param.raw_min && !EMPTY_TOKENS.has(param.raw_min.trim())) {
    param.display_primary = `${param.raw_min}${uSuffix} (min)`
    param.compare_value_si = param.norm_min
    param.compare_value_kind = 'min'
  } else {
    param.display_primary = '-'
    param.compare_value_si = null
    param.compare_value_kind = ''
  }

  const cdef = matchCanonicalParam(param, category)
  if (cdef) {
    param.canonical_key = cdef.key
    param.condition_signature = cdef.conditionAware ? extractConditionSignature(param.raw_conditions) : ''
  } else {
    param.canonical_key = null
    param.condition_signature = ''
  }
  return param
}

function getParamSI(doc: ParsedDatasheet, key: string, sigSub?: string): number | null {
  for (const p of doc.parameters) {
    if (p.canonical_key === key) {
      if (sigSub && p.condition_signature && !p.condition_signature.includes(sigSub)) continue
      if (p.compare_value_si !== null) return p.compare_value_si
    }
  }
  return null
}

function pickBestIds(vals: Record<string, number | null>, mode: 'lower' | 'higher'): string[] {
  const entries = Object.entries(vals).filter((kv): kv is [string, number] => kv[1] !== null)
  if (!entries.length) return []
  const nums = entries.map(([, v]) => v)
  const target = mode === 'lower' ? Math.min(...nums) : Math.max(...nums)
  const scale = Math.max(Math.abs(target), 1e-30)
  return entries.filter(([, v]) => Math.abs(v - target) <= 1e-6 * scale).map(([id]) => id)
}

export function computeDerivedMetrics(docs: ParsedDatasheet[], category: ComponentCategory): DerivedMetric[] {
  const metrics: DerivedMetric[] = []
  if (category === 'mosfet') {
    const vals: Record<string, number | null> = {}
    const fmts: Record<string, string> = {}
    for (const d of docs) {
      const rds = getParamSI(d, 'r_dson', 'tj=25c')
      const qg = getParamSI(d, 'q_g')
      if (rds !== null && qg !== null) {
        const fom = (rds * 1e3) * (qg * 1e9)
        vals[d.doc_id] = fom
        fmts[d.doc_id] = `${fom.toFixed(0)} mΩ·nC`
      } else {
        vals[d.doc_id] = null
        fmts[d.doc_id] = '-'
      }
    }
    if (Object.values(vals).some((v) => v !== null)) {
      metrics.push({
        metric_id: 'mos_fom_qg',
        name: '开关优值 FOM (Qg)',
        formula: 'RDS(on)@25°C × Qg',
        unit: 'mΩ·nC',
        better_direction: 'lower',
        values_by_doc: vals,
        formatted_by_doc: fmts,
        best_doc_ids: pickBestIds(vals, 'lower'),
        note: '越低代表导通损耗与栅极驱动损耗综合越优',
      })
    }

    const vals2: Record<string, number | null> = {}
    const fmts2: Record<string, string> = {}
    for (const d of docs) {
      const rds = getParamSI(d, 'r_dson', 'tj=25c')
      const qgd = getParamSI(d, 'q_gd')
      if (rds !== null && qgd !== null) {
        const fom = (rds * 1e3) * (qgd * 1e9)
        vals2[d.doc_id] = fom
        fmts2[d.doc_id] = `${fom.toFixed(0)} mΩ·nC`
      } else {
        vals2[d.doc_id] = null
        fmts2[d.doc_id] = '-'
      }
    }
    if (Object.values(vals2).some((v) => v !== null)) {
      metrics.push({
        metric_id: 'mos_fom_qgd',
        name: '米勒优值 FOM (Qgd)',
        formula: 'RDS(on)@25°C × Qgd',
        unit: 'mΩ·nC',
        better_direction: 'lower',
        values_by_doc: vals2,
        formatted_by_doc: fmts2,
        best_doc_ids: pickBestIds(vals2, 'lower'),
        note: '硬开关拓扑中越低代表开关损耗越小',
      })
    }
  } else if (category === 'capacitor') {
    const vals: Record<string, number | null> = {}
    const fmts: Record<string, string> = {}
    for (const d of docs) {
      const esr = getParamSI(d, 'esr')
      const cap = getParamSI(d, 'cap')
      if (esr !== null && cap !== null) {
        const tauUs = esr * cap * 1e6
        vals[d.doc_id] = tauUs
        fmts[d.doc_id] = `${tauUs.toFixed(1)} µs`
      } else {
        vals[d.doc_id] = null
        fmts[d.doc_id] = '-'
      }
    }
    if (Object.values(vals).some((v) => v !== null)) {
      metrics.push({
        metric_id: 'cap_esr_c',
        name: '时间常数 ESR × C',
        formula: 'ESR × CR',
        unit: 'µs',
        better_direction: 'lower',
        values_by_doc: vals,
        formatted_by_doc: fmts,
        best_doc_ids: pickBestIds(vals, 'lower'),
        note: '越低代表滤波高频特性与发热控制越优',
      })
    }

    const valsR: Record<string, number | null> = {}
    const fmtsR: Record<string, string> = {}
    for (const d of docs) {
      const ir = getParamSI(d, 'i_r')
      const dimD = getParamSI(d, 'dim_d')
      const dimL = getParamSI(d, 'dim_l')
      if (ir !== null && dimD !== null && dimL !== null && dimD > 0 && dimL > 0) {
        const volCm3 = Math.PI * ((dimD * 100) / 2) ** 2 * (dimL * 100)
        const density = (ir * 1000) / volCm3
        valsR[d.doc_id] = density
        fmtsR[d.doc_id] = `${density.toFixed(0)} mA/cm³`
      } else {
        valsR[d.doc_id] = null
        fmtsR[d.doc_id] = '-'
      }
    }
    if (Object.values(valsR).some((v) => v !== null)) {
      metrics.push({
        metric_id: 'cap_ripple_density',
        name: '纹波电流体积密度',
        formula: 'IR / (π·(D/2)²·L)',
        unit: 'mA/cm³',
        better_direction: 'higher',
        values_by_doc: valsR,
        formatted_by_doc: fmtsR,
        best_doc_ids: pickBestIds(valsR, 'higher'),
        note: '越高代表单位体积散热与纹波承载能力越强',
      })
    }
  }
  return metrics
}
