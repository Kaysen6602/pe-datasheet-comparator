import { useState } from 'react'
import { CheckCircle2, Loader2, ShieldCheck, Sparkles, X, XCircle } from 'lucide-react'
import { testAIConnection } from '../engine/aiAdapter'
import type { AIConfig, AIProvider } from '../engine/types'

interface AISettingsModalProps {
  open: boolean
  config: AIConfig
  onSave: (cfg: AIConfig) => void
  onClose: () => void
}

const PROVIDER_DEFAULTS: Record<AIProvider, { base_url: string; model: string; label: string }> = {
  disabled: { base_url: '', model: '', label: '关闭 AI（纯浏览器本地）' },
  openai_compatible: {
    base_url: 'https://api.openai.com/v1',
    model: 'gpt-4o-mini',
    label: 'OpenAI 兼容接口（需接口允许浏览器 CORS）',
  },
  gemini: {
    base_url: 'https://generativelanguage.googleapis.com',
    model: 'gemini-2.0-flash',
    label: 'Google Gemini API',
  },
  ollama: {
    base_url: 'http://127.0.0.1:11434',
    model: 'qwen2.5:7b',
    label: '本地 Ollama（需开启 OLLAMA_ORIGINS=*）',
  },
}

export function AISettingsModal({ open, config, onSave, onClose }: AISettingsModalProps) {
  const [draft, setDraft] = useState<AIConfig>(config)
  const [testing, setTesting] = useState(false)
  const [testResult, setTestResult] = useState<{ ok: boolean; message: string } | null>(null)

  if (!open) return null

  const handleProviderChange = (p: AIProvider) => {
    const def = PROVIDER_DEFAULTS[p]
    setDraft((prev) => ({
      ...prev,
      provider: p,
      enabled: p !== 'disabled',
      base_url: def.base_url || prev.base_url,
      model: def.model || prev.model,
    }))
    setTestResult(null)
  }

  const handleTest = async () => {
    setTesting(true)
    setTestResult(null)
    try {
      const res = await testAIConnection(draft)
      setTestResult(res)
    } catch (e) {
      setTestResult({ ok: false, message: String(e) })
    } finally {
      setTesting(false)
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-sm">
      <div className="w-full max-w-lg rounded-2xl border border-slate-200 bg-white shadow-2xl">
        <div className="flex items-center justify-between border-b border-slate-200 px-5 py-3.5">
          <div className="flex items-center gap-2 text-sm font-bold text-slate-900">
            <Sparkles className="h-4 w-4 text-indigo-600" />
            可选 AI 增强设置（浏览器直连）
          </div>
          <button onClick={onClose} className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700">
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="space-y-4 p-5 text-xs">
          <div className="flex items-start gap-2.5 rounded-lg border border-emerald-200 bg-emerald-50 p-3 text-emerald-800">
            <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0" />
            <p className="leading-relaxed">
              <b>默认纯浏览器离线解析</b>：所有 PDF 文件仅在您的浏览器内存中使用 <span className="font-mono">pdf.js</span> 解析，不上传到任何后端。开启 AI 增强后，浏览器仅发送参数摘要 JSON 给您配置的接口（绝不上传原 PDF）。
            </p>
          </div>

          <label className="flex cursor-pointer items-center justify-between rounded-lg border border-slate-200 px-3.5 py-2.5">
            <span className="font-semibold text-slate-800">启用 AI 增强对齐与总结</span>
            <input
              type="checkbox"
              checked={draft.enabled}
              onChange={(e) =>
                setDraft((p) => ({
                  ...p,
                  enabled: e.target.checked,
                  provider: e.target.checked && p.provider === 'disabled' ? 'openai_compatible' : p.provider,
                }))
              }
              className="h-4 w-4 accent-indigo-600"
            />
          </label>

          {draft.enabled && (
            <div className="space-y-3">
              <div>
                <label className="mb-1 block font-semibold text-slate-700">服务提供方</label>
                <select
                  value={draft.provider}
                  onChange={(e) => handleProviderChange(e.target.value as AIProvider)}
                  className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs focus:border-indigo-500 focus:outline-none"
                >
                  <option value="openai_compatible">{PROVIDER_DEFAULTS.openai_compatible.label}</option>
                  <option value="gemini">{PROVIDER_DEFAULTS.gemini.label}</option>
                  <option value="ollama">{PROVIDER_DEFAULTS.ollama.label}</option>
                </select>
              </div>
              <div>
                <label className="mb-1 block font-semibold text-slate-700">Base URL</label>
                <input
                  type="text"
                  value={draft.base_url}
                  onChange={(e) => setDraft((p) => ({ ...p, base_url: e.target.value }))}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 font-mono text-xs focus:border-indigo-500 focus:outline-none"
                />
              </div>
              {draft.provider !== 'ollama' && (
                <div>
                  <label className="mb-1 block font-semibold text-slate-700">API Key（仅存当前浏览器 localStorage）</label>
                  <input
                    type="password"
                    value={draft.api_key}
                    onChange={(e) => setDraft((p) => ({ ...p, api_key: e.target.value }))}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 font-mono text-xs focus:border-indigo-500 focus:outline-none"
                    placeholder="sk-..."
                  />
                </div>
              )}
              <div>
                <label className="mb-1 block font-semibold text-slate-700">模型名称</label>
                <input
                  type="text"
                  value={draft.model}
                  onChange={(e) => setDraft((p) => ({ ...p, model: e.target.value }))}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 font-mono text-xs focus:border-indigo-500 focus:outline-none"
                />
              </div>

              <div className="flex items-center gap-2 pt-1">
                <button
                  type="button"
                  onClick={handleTest}
                  disabled={testing}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-1.5 font-medium text-slate-700 hover:bg-slate-50"
                >
                  {testing && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                  测试连接
                </button>
                {testResult && (
                  <span className={`inline-flex items-center gap-1 text-[11px] ${testResult.ok ? 'text-emerald-700' : 'text-rose-600'}`}>
                    {testResult.ok ? <CheckCircle2 className="h-3.5 w-3.5 shrink-0" /> : <XCircle className="h-3.5 w-3.5 shrink-0" />}
                    <span className="line-clamp-2">{testResult.message}</span>
                  </span>
                )}
              </div>
            </div>
          )}
        </div>

        <div className="flex items-center justify-end gap-2 border-t border-slate-200 px-5 py-3">
          <button onClick={onClose} className="rounded-lg border border-slate-200 px-4 py-1.5 text-xs font-medium text-slate-600 hover:bg-slate-50">
            取消
          </button>
          <button
            onClick={() => {
              onSave(draft)
              onClose()
            }}
            className="rounded-lg bg-indigo-600 px-4 py-1.5 text-xs font-semibold text-white hover:bg-indigo-700"
          >
            保存配置
          </button>
        </div>
      </div>
    </div>
  )
}
