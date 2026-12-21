// 【页面】隐私政策 + 用户协议（合规必需：微信登录收集 openid 等信息，必须公示收集项与用途）。
// 入口：设置页 / 登录卡。文案与实际行为一一对应：登录、点赞、收藏、浏览，不收集其他隐私。
import Taro from '@tarojs/taro'
import { View, Text, ScrollView } from '@tarojs/components'
import NavBar from '../../components/nav-bar'
import { useTheme } from '../../lib/theme'
import './index.css'

const SECTIONS = [
  {
    title: '隐私政策',
    items: [
      { h: '一、我们收集的信息', p: '你使用微信一键登录时，本小程序会获得你的微信 OpenID（匿名标识符）；登录后你可以自行为账号设置用户名。本小程序不获取你的微信昵称、头像、手机号等个人信息。' },
      { h: '二、信息的使用', p: 'OpenID 仅用于识别你的账号身份，以便记录你的点赞、收藏等操作。用户名仅用于站内展示。' },
      { h: '三、信息的存储', p: '上述信息存储于站主自建的服务器数据库中，仅站主可访问，不向任何第三方提供、出售或共享。' },
      { h: '四、权限说明', p: '本小程序不申请位置、相册、摄像头、麦克风、通讯录等任何额外权限。' },
      { h: '五、信息的删除', p: '你可以在「我的」页面退出登录。如需彻底删除账号数据，可通过站主联系方式提出，站主将在合理期限内删除。' },
      { h: '六、政策更新', p: '本政策如有更新，将在本页面公示。' },
    ],
  },
  {
    title: '用户协议',
    items: [
      { h: '一、服务说明', p: '本小程序是个人独立编辑的技术笔记站点，提供文章与短笔记的浏览、搜索、点赞、收藏功能。' },
      { h: '二、用户行为', p: '你承诺不利用本小程序从事任何违反法律法规的活动，不通过任何方式攻击、干扰站点的正常运行。' },
      { h: '三、内容版权', p: '本站文章均为站主原创或依法转载，未经许可请勿商业性使用；转载请联系站主。' },
      { h: '四、免责声明', p: '技术文章仅供参考，因使用本站内容产生的任何直接或间接损失，本站不承担责任。' },
      { h: '五、协议变更', p: '站主有权在必要时修改本协议，修改后将在本页面公示。' },
    ],
  },
]

export default function Privacy() {
  const theme = useTheme()
  return (
    <View className={`page ${theme}`}>
      <NavBar title="~/privacy" onBack={() => Taro.navigateBack()} />
      <ScrollView className="body" scrollY>
        {SECTIONS.map((s) => (
          <View className="block" key={s.title}>
            <Text className="block-title">{s.title}</Text>
            {s.items.map((it) => (
              <View className="item" key={it.h}>
                <Text className="item-h">{it.h}</Text>
                <Text className="item-p">{it.p}</Text>
              </View>
            ))}
          </View>
        ))}
        <Text className="foot">本页最后更新：2026-12-18</Text>
      </ScrollView>
    </View>
  )
}
