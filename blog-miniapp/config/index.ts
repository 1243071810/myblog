// 【配置】Taro 构建配置（webpack5 / weapp）。开发/生产的差异在 dev.ts、prod.ts。
import { defineConfig, type UserConfigExport } from '@tarojs/cli'

import devConfig from './dev'
import prodConfig from './prod'

export default defineConfig<'webpack5'>(async (merge) => {
  const baseConfig: UserConfigExport<'webpack5'> = {
    projectName: 'blog-miniapp',
    date: '2026-12-11',
    designWidth: 750,
    deviceRatio: {
      640: 2.34 / 2,
      750: 1,
      375: 2,
      828: 1.81 / 2,
    },
    sourceRoot: 'src',
    outputRoot: 'dist',
    plugins: [],
    // RELEASE_MODE 注入（见 src/config/release.ts）：
    // 显式传 RELEASE_MODE=full 构建完整版；默认 dev=full（开发体验）、生产构建=review（提审版，防忘传 env 直接出包）
    defineConstants: {
      'process.env.RELEASE_MODE': JSON.stringify(
        process.env.RELEASE_MODE || (process.env.NODE_ENV === 'development' ? 'full' : 'review'),
      ),
      // API 地址注入：显式传 API_BASE 覆盖（正式发布传 https://备案域名/api），默认走局域网联调
      'process.env.API_BASE': JSON.stringify(process.env.API_BASE || 'http://192.168.250.113:3000/api'),
    },
    copy: { patterns: [], options: {} },
    framework: 'react',
    // prebundle（依赖预打包，类似 Vite 的 optimizeDeps）在 dev 产物里会变成 prebundle/ 目录、
    // 而不是传统的 vendors.js/common.js——微信开发者工具的「自动热重载」编译器找不到这两个文件会崩。
    // 关掉它：开发/生产产物统一成标准布局，和工具链兼容。
    compiler: {
      type: 'webpack5',
      prebundle: { enable: false },
    },
    // 持久化缓存：已关闭（2026-12-21）——dev watch 与 review/full 构建共用缓存目录，
    // 出现过两种模式产物互相串味：页面懒加载后黑屏（common.js 异常膨胀到 95KB）。
    // 构建 17s 可接受，正确性优先。
    cache: { enable: false },
    mini: {
      // 组件样式进 common chunk 后各页面引用顺序不一致，mini-css-extract 会报
      // "Conflicting order" 警告——纯顺序提示、不影响产物（组件样式自带隔离），静音掉。
      // 注意：顶层配置是白名单透传，webpackChain/这类选项必须放 mini 段（会被提升到顶层给 runner）
      miniCssExtractPluginOption: { ignoreOrder: true },
      postcss: {
        pxtransform: { enable: true, config: {} },
        url: { enable: true, config: { limit: 1024 } },
        cssModules: {
          enable: false,
          config: {
            namingPattern: 'module',
            generateScopedName: '[name]__[local]___[hash:base64:5]',
          },
        },
      },
    },
  }

  if (process.env.NODE_ENV === 'development') {
    return merge({}, baseConfig, devConfig)
  }
  return merge({}, baseConfig, prodConfig)
})
