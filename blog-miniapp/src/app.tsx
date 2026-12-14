// 【入口】小程序全局：注册五个页面。启动后由 Taro 路由渲染 pages/home。
import { PropsWithChildren } from 'react'
import './app.css'

function App({ children }: PropsWithChildren) {
  return children
}

export default App
