import { BrowserRouter, Route, Routes } from 'react-router-dom'
import Layout from '@/components/layout'
import Home from '@/pages/home'
import PostDetail from '@/pages/post-detail'
import NotFound from '@/pages/not-found'

export default function App() {
  return (
    <BrowserRouter>
      <Routes>
        <Route element={<Layout />}>
          <Route path="/" element={<Home />} />
          <Route path="/posts/:id" element={<PostDetail />} />
          <Route path="*" element={<NotFound />} />
        </Route>
      </Routes>
    </BrowserRouter>
  )
}
