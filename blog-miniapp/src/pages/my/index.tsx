// 【页面】我的内容管理（栈页）：文章 / TIL 分栏管理（状态徽章 + 查看/改/删）。
// 「改」→ Taro.eventCenter 投递 edit-request 后返回单页壳，发布视图（常驻）载入稿件进编辑模式。
// 「查看」→ 文章跳详情页，TIL 弹 TilViewer 全文弹层。
import { useEffect, useState } from 'react'
import Taro from '@tarojs/taro'
import { View, Text } from '@tarojs/components'
import NavBar from '../../components/nav-bar'
import TilViewer from '../../components/til-viewer'
import { currentUser } from '../../api/auth'
import { fetchMyPosts, deletePost, fetchMyFavorites, fetchMyLikes, toggleFavorite, toggleLike, type MyPostItem } from '../../api/posts'
import { fetchMyTils, deleteTil, fetchMyTilLikes, toggleTilLike } from '../../api/tils'
import type { PostListItem, Til } from '../../api/types'
import { useTheme } from '../../lib/theme'
import './index.css'

export default function My() {
  const theme = useTheme()
  const [user] = useState(currentUser())
  // 分栏：文章 / TIL / 收藏 / 点赞（收藏=以后要读，点赞=读完说好）；?tab=til|fav|like 可直达
  const [tab, setTab] = useState<'post' | 'til' | 'fav' | 'like'>('post')
  const [posts, setPosts] = useState<MyPostItem[]>([])
  const [tils, setTils] = useState<Til[]>([])
  const [favs, setFavs] = useState<PostListItem[]>([])
  const [likes, setLikes] = useState<PostListItem[]>([])
  const [tilLikes, setTilLikes] = useState<Til[]>([])
  const [loaded, setLoaded] = useState(false)
  const [viewTil, setViewTil] = useState<Til | null>(null) // TIL 查看弹层
  const [draftOnly, setDraftOnly] = useState(false) // 草稿箱模式：只看 status=draft

  // 页面参数：useDidShow 比 useEffect 稳（页面真正显示时 router.params 才就绪）
  Taro.useDidShow(() => {
    const params = Taro.getCurrentInstance()?.router?.params ?? {}
    if (params.draft == '1') {
      setDraftOnly(true)
    } else {
      if (params.tab === 'til') setTab('til')
      if (params.tab === 'fav') setTab('fav')
      if (params.tab === 'like') setTab('like')
    }
  })

  const load = async () => {
    try {
      const [p, t, f, l, tl] = await Promise.all([
        fetchMyPosts(),
        fetchMyTils(),
        fetchMyFavorites(),
        fetchMyLikes(),
        fetchMyTilLikes(),
      ])
      setPosts(p.list)
      setTils(t.list)
      setFavs(f.list)
      setLikes(l.list)
      setTilLikes(tl.list)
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

  // 取消收藏（我的收藏栏用）
  const unfavorite = async (postId: number, title: string) => {
    Taro.showModal({
      title: '取消收藏',
      content: `不再收藏《${title}》？`,
      confirmText: '取消收藏',
      confirmColor: '#f85149',
      success: async (r) => {
        if (!r.confirm) return
        try {
          await toggleFavorite(postId)
          setFavs((l) => l.filter((x) => x.id !== postId))
          Taro.showToast({ title: '已取消收藏', icon: 'success' })
        } catch (e) {
          Taro.showToast({ title: (e as Error)?.message || '操作失败', icon: 'none' })
        }
      },
    })
  }

  // 取消点赞（我的点赞栏用）
  const unlikePost = async (postId: number, title: string) => {
    Taro.showModal({
      title: '取消点赞',
      content: `不再点赞《${title}》？`,
      confirmText: '取消点赞',
      confirmColor: '#f85149',
      success: async (r) => {
        if (!r.confirm) return
        try {
          await toggleLike(postId)
          setLikes((l) => l.filter((x) => x.id !== postId))
          Taro.showToast({ title: '已取消点赞', icon: 'success' })
        } catch (e) {
          Taro.showToast({ title: (e as Error)?.message || '操作失败', icon: 'none' })
        }
      },
    })
  }

  const unlikeTil = async (tilId: number, title: string) => {
    Taro.showModal({
      title: '取消点赞',
      content: `不再点赞「${title}」？`,
      confirmText: '取消点赞',
      confirmColor: '#f85149',
      success: async (r) => {
        if (!r.confirm) return
        try {
          await toggleTilLike(tilId)
          setTilLikes((l) => l.filter((x) => x.id !== tilId))
          Taro.showToast({ title: '已取消点赞', icon: 'success' })
        } catch (e) {
          Taro.showToast({ title: (e as Error)?.message || '操作失败', icon: 'none' })
        }
      },
    })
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

  const [showTop, setShowTop] = useState(false) // 回顶部按钮显隐
  Taro.usePageScroll(({ scrollTop }) => setShowTop(scrollTop > 400))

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
          {/* 草稿箱模式：不显示 tab，只列草稿 */}
          {draftOnly ? (
            <View>
              <Text className="sec-title">$ ls ~/drafts</Text>
              {(() => {
                const drafts = posts.filter((p) => p.status === 'draft')
                return (
                  <>
                    {loaded && drafts.length === 0 && (
                      <Text className="empty-txt">（空）没有草稿</Text>
                    )}
                    {drafts.map((p) => (
                      <View className="item" key={p.id}>
                        <Text className="item-title">{p.title}</Text>
                        <View className="item-meta">
                          <Text className="badge draft">draft</Text>
                          <Text className="item-date">{p.updated_at.slice(0, 10)}</Text>
                        </View>
                        <View className="item-ops">
                          <Text className="op" onClick={() => Taro.navigateTo({ url: `/pages/detail/index?id=${p.id}` })}>查看</Text>
                          <Text className="op" onClick={() => goEdit('post', p.id)}>✎ 改</Text>
                          <Text className="op danger" onClick={() => confirmDel('post', p.id, p.title)}>✕ 删</Text>
                        </View>
                      </View>
                    ))}
                  </>
                )
              })()}
            </View>
          ) : (
            <View>
              {/* 分栏切换：文章 / TIL / 收藏 / 点赞 */}
              <View className="tab-row">
                <Text className={`tab ${tab === 'post' ? 'on' : ''}`} onClick={() => setTab('post')}>
                  文章 · {posts.length}
                </Text>
                <Text className={`tab til ${tab === 'til' ? 'on' : ''}`} onClick={() => setTab('til')}>
                  TIL · {tils.length}
                </Text>
                <Text className={`tab fav ${tab === 'fav' ? 'on' : ''}`} onClick={() => setTab('fav')}>
                  收藏 · {favs.length}
                </Text>
                <Text className={`tab ${tab === 'like' ? 'on' : ''}`} onClick={() => setTab('like')}>
                  点赞 · {likes.length + tilLikes.length}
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
                        <Text className="op" onClick={() => Taro.navigateTo({ url: `/pages/detail/index?id=${p.id}` })}>查看</Text>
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
                        <Text className="op" onClick={() => setViewTil(t)}>查看</Text>
                        <Text className="op" onClick={() => goEdit('til', t.id)}>✎ 改</Text>
                        <Text className="op danger" onClick={() => confirmDel('til', t.id, t.title)}>✕ 删</Text>
                      </View>
                    </View>
                  ))}
                </View>
              )}

              {/* 我的收藏 */}
              {tab === 'fav' && (
                <View>
                  <Text className="sec-title">$ ls ~/stars</Text>
                  {loaded && favs.length === 0 && (
                    <Text className="empty-txt">（空）还没有收藏，文章里点 ☆ 收藏</Text>
                  )}
                  {favs.map((p) => (
                    <View className="item" key={p.id}>
                      <Text className="item-title">{p.title}</Text>
                      <View className="item-meta">
                        <Text className="item-date">{p.created_at.slice(0, 10)}</Text>
                        <Text className="tag">♥ {p.likes}</Text>
                      </View>
                      <View className="item-ops">
                        <Text className="op" onClick={() => Taro.navigateTo({ url: `/pages/detail/index?id=${p.id}` })}>查看</Text>
                        <Text className="op danger" onClick={() => unfavorite(p.id, p.title)}>✕ 取消收藏</Text>
                      </View>
                    </View>
                  ))}
                </View>
              )}

              {/* 我的点赞（文章 + TIL） */}
              {tab === 'like' && (
                <View>
                  <Text className="sec-title">$ ls ~/likes</Text>
                  {loaded && likes.length === 0 && tilLikes.length === 0 && (
                    <Text className="empty-txt">（空）还没有点过赞，文章/TIL 里点 ♥</Text>
                  )}
                  {likes.length > 0 && <Text className="sec-title">posts</Text>}
                  {likes.map((p) => (
                    <View className="item" key={`lp${p.id}`}>
                      <Text className="item-title">{p.title}</Text>
                      <View className="item-meta">
                        <Text className="item-date">{p.created_at.slice(0, 10)}</Text>
                        <Text className="tag">♥ {p.likes}</Text>
                      </View>
                      <View className="item-ops">
                        <Text className="op" onClick={() => Taro.navigateTo({ url: `/pages/detail/index?id=${p.id}` })}>查看</Text>
                        <Text className="op danger" onClick={() => unlikePost(p.id, p.title)}>✕ 取消点赞</Text>
                      </View>
                    </View>
                  ))}
                  {tilLikes.length > 0 && <Text className="sec-title">til</Text>}
                  {tilLikes.map((t) => (
                    <View className="item" key={`lt${t.id}`}>
                      <Text className="item-title">{t.title}</Text>
                      <View className="item-meta">
                        <Text className="item-date">{t.created_at.slice(0, 10)}</Text>
                        <Text className="tag">♥ {t.likes}</Text>
                      </View>
                      <View className="item-ops">
                        <Text className="op" onClick={() => setViewTil(t)}>查看</Text>
                        <Text className="op danger" onClick={() => unlikeTil(t.id, t.title)}>✕ 取消点赞</Text>
                      </View>
                    </View>
                  ))}
                </View>
              )}
            </View>
          )}
        </View>
      )}

      {/* TIL 全文弹层：点「查看」弹出 */}
      <TilViewer til={viewTil} onClose={() => setViewTil(null)} />

      {/* 一键回顶部：滚过一屏亮出 */}
      {showTop && (
        <View className="to-top" onClick={() => Taro.pageScrollTo({ scrollTop: 0, duration: 300 })}>
          <Text>↑</Text>
        </View>
      )}
    </View>
  )
}
