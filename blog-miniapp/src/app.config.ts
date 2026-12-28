// 【路由】全局配置：单页壳 main（内含 home/write/me 三视图）+ detail/ask 两个栈页。
// 不配原生 tabBar——tab 由壳内的组件承担，切换视图不换页面（无白闪）。
export default defineAppConfig({
  pages: [
    'pages/main/index',
    'pages/detail/index',
    'pages/ask/index',
    'pages/my/index',
    'pages/about/index',
    'pages/search/index',
    'pages/settings/index',
    'pages/agent/index',
    'pages/webview/index',
    'pages/privacy/index',
    'pages/growth/index',
    'pages/growth/practice',
    'pages/qa/index',
  ],
  window: {
    navigationBarTitleText: "~/xxx's notes",
    navigationBarBackgroundColor: '#0d1117',
    navigationBarTextStyle: 'white',
    backgroundColor: '#0d1117',
    backgroundColorTop: '#0d1117',
    backgroundColorBottom: '#0d1117',
    backgroundTextStyle: 'light',
  },
  lazyCodeLoading: 'requiredComponents',
})
