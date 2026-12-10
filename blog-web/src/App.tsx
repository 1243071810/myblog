import { BrowserRouter, Route, Routes } from 'react-router-dom'
import Layout from '@/components/layout'
import Home from '@/pages/home'
import PostDetail from '@/pages/post-detail'

export default function App() {
  return (
    <BrowserRouter>
      <Routes>
        <Route element={<Layout />}>
          <Route path="/" element={<Home />} />
          <Route path="/posts/:id" element={<PostDetail />} />
          <Route
            path="*"
            element={
              <div className="mx-auto max-w-[880px] px-6 py-24 text-center font-mono text-muted-foreground">
                <p className="text-6xl font-bold text-transparent [-webkit-text-stroke:1px_var(--muted-foreground)]">
                  404
                </p>
                <p className="mt-4 text-sm">页面不存在（404 整页设计在阶段①-6）</p>
              </div>
            }
          />
        </Route>
      </Routes>
    </BrowserRouter>
  )
}
