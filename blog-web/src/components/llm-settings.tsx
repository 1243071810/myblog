// 【组件】AI 设置（BYOK）：用户填自己的 API Key——**只存本机**（记住=localStorage / 仅本次会话=内存），
// 问答时浏览器直连模型服务商，key 不经过本站服务器。用在：AI 浮层顶栏 ⚙。
import { useState } from 'react'
import {
  getLlmConfig,
  isPersistent,
  saveLlmConfig,
  clearLlmConfig,
  testLlm,
  type LlmConfig,
} from '@/api/llm'

const PRESETS = [
  { label: '小米 Token 计划（中国）', url: 'https://token-plan-cn.xiaomimimo.com/v1' },
  { label: '小米按量付费', url: 'https://api.xiaomimimo.com/v1' },
  { label: '自定义（OpenAI 兼容）', url: '' },
]

interface Props {
  open: boolean
  onClose: () => void
}

export default function LlmSettings({ open, onClose }: Props) {
  const saved = getLlmConfig()
  const [baseUrl, setBaseUrl] = useState(saved?.baseUrl ?? PRESETS[0].url)
  const [customUrl, setCustomUrl] = useState('')
  const [apiKey, setApiKey] = useState(saved?.apiKey ?? '')
  const [model, setModel] = useState(saved?.model ?? 'mimo-v2.6-flash')
  const [testing, setTesting] = useState(false)
  const [status, setStatus] = useState('')

  if (!open) return null

  const effectiveUrl = baseUrl || customUrl.replace(/\/$/, '')
  const cfg: LlmConfig = { baseUrl: effectiveUrl, apiKey: apiKey.trim(), model: model.trim() }

  const doSave = async (persist: boolean) => {
    if (!cfg.baseUrl || !cfg.apiKey || !cfg.model) {
      setStatus('三项都要填：地址 / Key / 模型')
      return
    }
    setTesting(true)
    setStatus('测试连通中…')
    try {
      await testLlm(cfg)
      saveLlmConfig(cfg, persist)
      setStatus(persist ? '已保存到本机 ✓' : '已启用（仅本次会话）✓')
      setTimeout(onClose, 600)
    } catch (e) {
      setStatus((e as Error).message)
    } finally {
      setTesting(false)
    }
  }

  return (
    <div
      className="fixed inset-0 z-[300] flex items-start justify-center bg-black/55 pt-[8vh] backdrop-blur-[4px]"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose()
      }}
    >
      <div className="w-[560px] max-w-[calc(100vw-32px)] rounded-xl border border-line bg-card p-6 shadow-[0_24px_70px_rgba(0,0,0,0.45)]">
        <h3 className="mb-1 text-base font-bold">✦ AI 设置 · 自带 Key</h3>
        <p className="mb-4 text-[12px] leading-[1.8] text-muted-foreground">
          你的 key <b className="text-foreground">只保存在本设备</b>，提问时浏览器直连模型服务商，
          <b className="text-foreground">不经过本站服务器</b>。
        </p>

        <label className="mb-1 block font-mono text-[11px] tracking-[0.12em] text-muted-foreground">PROVIDER · 服务商</label>
        <div className="mb-3 flex flex-wrap gap-2">
          {PRESETS.map((p) => (
            <button
              key={p.label}
              type="button"
              onClick={() => setBaseUrl(p.url)}
              className={`cursor-pointer rounded-full border px-3 py-1.5 font-mono text-[11px] transition-colors ${
                baseUrl === p.url ? 'border-blue bg-blue/10 text-blue' : 'border-line text-muted-foreground hover:border-blue hover:text-blue'
              }`}
            >
              {p.label}
            </button>
          ))}
        </div>
        {baseUrl === '' && (
          <input
            value={customUrl}
            onChange={(e) => setCustomUrl(e.target.value)}
            placeholder="https://…/v1"
            className="mb-3 w-full rounded-md border border-line bg-background px-3 py-2 font-mono text-xs outline-none focus:border-blue"
          />
        )}

        <label className="mb-1 block font-mono text-[11px] tracking-[0.12em] text-muted-foreground">API KEY</label>
        <input
          type="password"
          value={apiKey}
          onChange={(e) => setApiKey(e.target.value)}
          placeholder="sk-…（只存本机）"
          className="mb-3 w-full rounded-md border border-line bg-background px-3 py-2 font-mono text-xs outline-none focus:border-blue"
        />

        <label className="mb-1 block font-mono text-[11px] tracking-[0.12em] text-muted-foreground">MODEL · 模型</label>
        <input
          value={model}
          onChange={(e) => setModel(e.target.value)}
          placeholder="mimo-v2.6-flash"
          className="mb-4 w-full rounded-md border border-line bg-background px-3 py-2 font-mono text-xs outline-none focus:border-blue"
        />

        {status && <p className="mb-3 font-mono text-[11px] text-orange">{status}</p>}

        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            disabled={testing}
            onClick={() => doSave(true)}
            className="cursor-pointer rounded-md bg-blue px-4 py-2 font-mono text-xs text-white transition-[filter] hover:brightness-110 disabled:opacity-50"
          >
            测试并保存
          </button>
          <button
            type="button"
            disabled={testing}
            onClick={() => doSave(false)}
            className="cursor-pointer rounded-md border border-line px-4 py-2 font-mono text-xs transition-colors hover:border-blue hover:text-blue disabled:opacity-50"
          >
            仅本次会话
          </button>
          <button
            type="button"
            onClick={() => {
              clearLlmConfig()
              setApiKey('')
              setStatus('已清除本机保存的 key')
            }}
            className="cursor-pointer rounded-md border border-line px-4 py-2 font-mono text-xs text-muted-foreground transition-colors hover:border-pink hover:text-pink"
          >
            清除
          </button>
          <button
            type="button"
            onClick={onClose}
            className="ml-auto cursor-pointer rounded-md border border-line px-4 py-2 font-mono text-xs text-muted-foreground transition-colors hover:border-muted-foreground hover:text-foreground"
          >
            关闭
          </button>
        </div>
        <p className="mt-3 font-mono text-[10px] leading-[1.8] text-muted-foreground">
          当前状态：{getLlmConfig() ? (isPersistent() ? '已保存（localStorage）' : '仅本次会话（内存）') : '未配置'} ·
          「仅本次会话」刷新页面即失效，公共电脑请用它
        </p>
      </div>
    </div>
  )
}
