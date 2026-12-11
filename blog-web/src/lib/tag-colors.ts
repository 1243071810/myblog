// 【工具】标签/技术胶囊配色：对应设计稿 .chip.node / .chip.express 那套按技术着色的描边胶囊。
// 词条没配色就走默认灰。用在：文章卡片、详情页、TIL、项目集。
export const TAG_STYLES: Record<string, string> = {
  'Node.js': 'text-green border-green/40',
  Express: 'text-purple border-purple/40',
  SQLite: 'text-orange border-orange/40',
  JWT: 'text-blue border-blue/40',
  TypeScript: 'text-blue border-blue/40',
  Security: 'text-pink border-pink/40',
  React: 'text-react border-react/40',
  Vue: 'text-vue border-vue/40',
  AI: 'text-pink border-pink/40',
  LLM: 'text-pink border-pink/40',
  Tailwind: 'text-purple border-purple/40',
  CSS: 'text-blue border-blue/40',
  JS: 'text-orange border-orange/40',
  Git: 'text-pink border-pink/40',
  Vite: 'text-purple border-purple/40',
  WebGPU: 'text-pink border-pink/40',
  SSE: 'text-green border-green/40',
}

export function tagClass(name: string): string {
  return TAG_STYLES[name] ?? 'text-muted-foreground border-line'
}
