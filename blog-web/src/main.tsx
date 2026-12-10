import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import './index.css'
import App from './App.tsx'

const queryClient = new QueryClient() //取数管家。哪个请求在加载、哪个已缓存、缓存多久，全归它管。整个应用只要一个实例。QueryClientProvider包裹整个应用，QueryClientProvider包裹的子组件才能使用QueryClientProvider提供的queryClient。

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <QueryClientProvider client={queryClient}>
      <App />
    </QueryClientProvider>
  </StrictMode>,
)
