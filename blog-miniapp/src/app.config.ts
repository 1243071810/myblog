// 【路由】全局配置：五个页面 + 底部三 tab（home / write / me）+ 暗色导航。
export default defineAppConfig({
  pages: [
    'pages/home/index',
    'pages/detail/index',
    'pages/publish/index',
    'pages/profile/index',
    'pages/ask/index',
  ],
  window: {
    navigationBarTitleText: "~/xxx's notes",
    navigationBarBackgroundColor: '#0d1117',
    navigationBarTextStyle: 'white',
    backgroundColor: '#0d1117',
    backgroundTextStyle: 'light',
  },
  tabBar: {
    custom: true,
    color: '#8b949e',
    selectedColor: '#58a6ff',
    backgroundColor: '#161b22',
    borderStyle: 'black',
    list: [
      { pagePath: 'pages/home/index', text: 'home' },
      { pagePath: 'pages/publish/index', text: 'write' },
      { pagePath: 'pages/profile/index', text: 'me' },
    ],
  },
})
