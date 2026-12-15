// 【配置】站主资料默认值——真源在数据库（GET /api/site，小程序「设置」页可改），这里只做两件事：
//   1) 接口没回来前的兜底渲染（骨架不闪）
//   2) 侧栏 tech stack 清单这类没进设置页的展示数据
// 各组件请通过 hooks/use-site.ts 拿合并后的资料，别直接 import 这个默认值。
export const site = {
  name: 'xxx',
  avatar: 'Z',
  role: '前端开发 × AI · 4 年经验',
  intro:
    '一个前端工程师的 AI 工程笔记。前端 / AI 应用 / 全栈实战 —— React、TypeScript、大模型与 Agent，只写自己真正跑通过的东西。',
  bio: '4 年前端开发，从 Vue 到 React，正在把 AI 能力做进真实产品。用文字对抗遗忘，偶尔给开源项目提 PR。',
  stack: [
    'TypeScript',
    'React',
    'Vue',
    'Next.js',
    'Node.js',
    'Express 5',
    'node:sqlite',
    'OpenAI API',
    'LangChain.js',
    'Vercel AI SDK',
  ],
  // Hero 终端打字机里那个 me 对象（name 跟着顶层 name 走）
  whoami: {
    role: 'Front-end × AI',
    stack: ['React', 'TypeScript', 'LLM'],
    years: 4,
    line1: 'Build the Stack.',
    line2: 'Ship with AI.',
  },
  // 名片联系方式（空串 = 前端不显示该项）
  contacts: {
    email: '',
    github: '',
    rss: '',
  },
  // 没拉到自己资料前 = true（别乱弹完善提示）；接口的 filled 才是真值
  filled: true,
}
