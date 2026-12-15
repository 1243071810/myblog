// 【页面】我的内容管理（栈页）：文章 / TIL 分栏管理（状态徽章 + 改/删）。
// 「改」→ Taro.eventCenter 投递 edit-request 后返回单页壳，发布视图（常驻）载入稿件进编辑模式。
import { useEffect, useState } from 'react'
import Taro from '@tarojs/taro'
import { View, Text } from '@tarojs/components'
import NavBar from '../../components/nav-bar'
import { currentUser } from '../../api/auth'
import { fetchMyPosts, deletePost, type MyPostItem } from '../../api/posts'
import { fetchMyTils, deleteTil } from '../../api/tils'
import type { Til } from '../../api/types'
import { useTheme } from '../../lib/theme'
import './index.css'

export default function My() {
  const theme = useTheme()
  const [user] = useState(currentUser())
  // 分栏：文章 / TIL 各管各的（挤一页文章一多 TIL 就被顶没影了）；?tab=til 可直达
  const [tab, setTab] = useState<'post' | 'til'>('post')
  const [posts, setPosts] = useState<MyPostItem[]>([])
  const [tils, setTils] = useState<Til[]>([])
  const [loaded, setLoaded] = useState(false)

  Taro.useLoad((options) => {
    if (options.tab === 'til') setTab('til')
  })

  const load = async () => {
    try {
      const [p, t] = await Promise.all([fetchMyPosts(), fetchMyTils()])
      setPosts(p.list)
      setTils(t.list)
    } catch (e) {
      Taro.showToast({ title: (e as Error)?.message || '加载失败', icon: 'none' })
    } finally {
      setLoaded(true)
    }
  }

  useEffect(() => {
    if (user) load()
    else setLoaded(true)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  // 改：投递编辑请求 → 返回壳（发布视图常驻，事件直达，壳切到发布 tab）
  const goEdit = (mode: 'post' | 'til', id: number) => {
    Taro.eventCenter.trigger('edit-request', { mode, id })
    Taro.navigateBack()
  }

  const confirmDel = (mode: 'post' | 'til', id: number, title: string) => {
    Taro.showModal({
      title: mode === 'til' ? '删除 TIL' : '删除文章',
      content: `《${title}》删除后不可恢复`,
      confirmText: '删除',
      confirmColor: '#f85149',
      success: async (r) => {
        if (!r.confirm) return
        try {
          if (mode === 'til') {
            await deleteTil(id)
            setTils((l) => l.filter((x) => x.id !== id))
          } else {
            await deletePost(id)
            setPosts((l) => l.filter((x) => x.id !== id))
          }
          Taro.showToast({ title: '已删除', icon: 'success' })
        } catch (e) {
          Taro.showToast({ title: (e as Error)?.message || '删除失败', icon: 'none' })
        }
      },
    })
  }

  return (
    <View className={`page ${theme}`}>
      <NavBar title="~/my content" onBack={() => Taro.navigateBack()} />

      {!user ? (
        <View className="empty">
          <Text className="empty-txt">未登录 · 先到「我的」登录再来管理内容</Text>
          <View className="login-cta" onClick={() => Taro.navigateBack()}>
            <Text>$ 去登录</Text>
          </View>
        </View>
      ) : (
        <View>
          {/* 分栏切换：文章 / TIL 各管各的 */}
          <View className="tab-row">
            <Text className={`tab ${tab === 'post' ? 'on' : ''}`} onClick={() => setTab('post')}>
              文章 · {posts.length}
            </Text>
            <Text className={`tab til ${tab === 'til' ? 'on' : ''}`} onClick={() => setTab('til')}>
              TIL · {tils.length}
            </Text>
          </View>

          {/* 我的文章 */}
          {tab === 'post' && (
            <View>
              <Text className="sec-title">$ ls ~/posts</Text>
              {loaded && posts.length === 0 && (
                <Text className="empty-txt">（空）还没写过长文</Text>
              )}
              {posts.map((p) => (
                <View className="item" key={p.id}>
                  <Text className="item-title">{p.title}</Text>
                  <View className="item-meta">
                    <Text className={`badge ${p.status === 'draft' ? 'draft' : 'pub'}`}>
                      {p.status === 'draft' ? 'draft' : 'published'}
                    </Text>
                    <Text className="item-date">{p.updated_at.slice(0, 10)}</Text>
                  </View>
                  <View className="item-ops">
                    <Text className="op" onClick={() => goEdit('post', p.id)}>✎ 改</Text>
                    <Text className="op danger" onClick={() => confirmDel('post', p.id, p.title)}>✕ 删</Text>
                  </View>
                </View>
              ))}
            </View>
          )}

          {/* 我的 TIL */}
          {tab === 'til' && (
            <View>
              <Text className="sec-title">$ ls ~/til</Text>
              {loaded && tils.length === 0 && (
                <Text className="empty-txt">（空）还没写过 TIL</Text>
              )}
              {tils.map((t) => (
                <View className="item" key={t.id}>
                  <Text className="item-title">{t.title}</Text>
                  <View className="item-meta">
                    <Text className="item-date">{t.created_at.slice(0, 10)}</Text>
                    {t.tags?.map((tag) => (
                      <Text key={tag} className="tag">#{tag}</Text>
                    ))}
                  </View>
                  <View className="item-ops">
                    <Text className="op" onClick={() => goEdit('til', t.id)}>✎ 改</Text>
                    <Text className="op danger" onClick={() => confirmDel('til', t.id, t.title)}>✕ 删</Text>
                  </View>
                </View>
              ))}
            </View>
          )}
        </View>
      )}
    </View>
  )
}
