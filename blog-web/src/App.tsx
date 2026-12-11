// 【App】路由表：/ 首页、/posts/:id 详情、/login 登录、/write 写作台（受保护）、* 404。AuthProvider 管登录态。
import { BrowserRouter, Route, Routes } from 'react-router-dom'
import { AuthProvider } from '@/contexts/auth'
import Layout from '@/components/layout'
import RequireAuth from '@/components/require-auth'
import Home from '@/pages/home'
import PostDetail from '@/pages/post-detail'
import Login from '@/pages/login'
import Write from '@/pages/write'
import NotFound from '@/pages/not-found'

export default function App() {
  return (
    <AuthProvider>
      <BrowserRouter>
        <Routes>
          <Route element={<Layout />}>
            <Route path="/" element={<Home />} />
            <Route path="/posts/:id" element={<PostDetail />} />
            <Route path="/login" element={<Login />} />
            <Route
              path="/write"
              element={
                <RequireAuth>
                  <Write />
                </RequireAuth>
              }
            />
            <Route path="*" element={<NotFound />} />
          </Route>
        </Routes>
      </BrowserRouter>
    </AuthProvider>
  )
}
