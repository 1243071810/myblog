// 【App】路由表：/ 首页、/posts/:id 详情、/til /series /projects /search /about 内容页、
// /login 登录、/write 写作台（受保护）、* 404。AuthProvider 管登录态。
import { BrowserRouter, Route, Routes } from 'react-router-dom'
import { AuthProvider } from '@/contexts/auth'
import { ToastProvider } from '@/contexts/toast'
import Layout from '@/components/layout'
import RequireAuth from '@/components/require-auth'
import Home from '@/pages/home'
import PostDetail from '@/pages/post-detail'
import Login from '@/pages/login'
import Write from '@/pages/write'
import MyPosts from '@/pages/my-posts'
import NotFound from '@/pages/not-found'
import Til from '@/pages/til'
import Series from '@/pages/series'
import Projects from '@/pages/projects'
import Search from '@/pages/search'
import About from '@/pages/about'

export default function App() {
  return (
    <AuthProvider>
      <ToastProvider>
        <BrowserRouter>
        <Routes>
          <Route element={<Layout />}>
            <Route path="/" element={<Home />} />
            <Route path="/posts/:id" element={<PostDetail />} />
            <Route path="/til" element={<Til />} />
            <Route path="/series" element={<Series />} />
            <Route path="/projects" element={<Projects />} />
            <Route path="/search" element={<Search />} />
            <Route path="/about" element={<About />} />
            <Route path="/login" element={<Login />} />
            <Route
              path="/my"
              element={
                <RequireAuth>
                  <MyPosts />
                </RequireAuth>
              }
            />
            <Route path="*" element={<NotFound />} />
          </Route>
          {/* 写作台是全屏编辑器，自带顶栏，不套站点 Layout */}
          <Route
            path="/write"
            element={
              <RequireAuth>
                <Write />
              </RequireAuth>
            }
          />
          <Route
            path="/write/:id"
            element={
              <RequireAuth>
                <Write />
              </RequireAuth>
            }
          />
        </Routes>
        </BrowserRouter>
      </ToastProvider>
    </AuthProvider>
  )
}
