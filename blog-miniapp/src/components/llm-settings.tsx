// 【组件】AI 设置（BYOK）：用户填自己的 API Key——**只存本机**（记住=Storage / 仅本次会话=内存），
// 问答时小程序直连模型服务商，key 不经过本站服务器。用在：问答页顶栏 ⚙。
import { useState } from 'react'
import { View, Text, Input } from '@tarojs/components'
import {
  getLlmConfig,
  isPersistent,
  saveLlmConfig,
  clearLlmConfig,
  testLlm,
  type LlmConfig,
} from '../api/llm'
import './llm-settings.css'

const PRESETS = [
  { label: '小米 Token 计划', url: 'https://token-plan-cn.xiaomimimo.com/v1' },
  { label: '小米按量付费', url: 'https://api.xiaomimimo.com/v1' },
  { label: '自定义', url: '' },
]

export default function LlmSettings({ visible, onClose }: { visible: boolean; onClose: () => void }) {
  const saved = getLlmConfig()
  const [baseUrl, setBaseUrl] = useState(saved?.baseUrl ?? PRESETS[0].url)
  const [customUrl, setCustomUrl] = useState('')
  const [apiKey, setApiKey] = useState(saved?.apiKey ?? '')
  const [model, setModel] = useState(saved?.model ?? 'mimo-v2.6-flash')
  const [testing, setTesting] = useState(false)
  const [status, setStatus] = useState('')

  if (!visible) return null

  const cfg: LlmConfig = {
    baseUrl: (baseUrl || customUrl).replace(/\/$/, ''),
    apiKey: apiKey.trim(),
    model: model.trim(),
  }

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
    <View className="mask" onClick={onClose}>
      <View className="panel" onClick={(e) => e.stopPropagation()}>
        <Text className="title">✦ AI 设置 · 自带 Key</Text>
        <Text className="privacy">你的 key 只保存在本设备，提问时直连模型服务商，不经过本站服务器。</Text>

        <Text className="label">PROVIDER · 服务商</Text>
        <View className="chips">
          {PRESETS.map((p) => (
            <Text
              key={p.label}
              className={`chip ${baseUrl === p.url ? 'on' : ''}`}
              onClick={() => setBaseUrl(p.url)}
            >
              {p.label}
            </Text>
          ))}
        </View>
        {baseUrl === '' && (
          <Input
            className="input"
            value={customUrl}
            placeholder="https://…/v1"
            placeholderClass="ph"
            onInput={(e) => setCustomUrl(e.detail.value)}
          />
        )}

        <Text className="label">API KEY</Text>
        <Input
          className="input"
          password
          value={apiKey}
          placeholder="只存本机"
          placeholderClass="ph"
          onInput={(e) => setApiKey(e.detail.value)}
        />

        <Text className="label">MODEL · 模型</Text>
        <Input
          className="input"
          value={model}
          placeholder="mimo-v2.6-flash"
          placeholderClass="ph"
          onInput={(e) => setModel(e.detail.value)}
        />

        {status !== '' && <Text className="status">{status}</Text>}

        <View className="btns">
          <Text className={`btn primary ${testing ? 'busy' : ''}`} onClick={() => !testing && doSave(true)}>
            测试并保存
          </Text>
          <Text className="btn" onClick={() => !testing && doSave(false)}>仅本次会话</Text>
          <Text
            className="btn danger"
            onClick={() => {
              clearLlmConfig()
              setApiKey('')
              setStatus('已清除本机保存的 key')
            }}
          >
            清除
          </Text>
        </View>
        <Text className="foot">
          当前状态：{getLlmConfig() ? (isPersistent() ? '已保存' : '仅本次会话') : '未配置'} · 公共设备请用「仅本次会话」
        </Text>
      </View>
    </View>
  )
}
