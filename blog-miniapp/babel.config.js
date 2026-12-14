// 【配置】Babel：Taro 预设（React + TS + webpack5）
module.exports = {
  presets: [
    ['taro', { framework: 'react', ts: true, compiler: 'webpack5' }],
  ],
}
