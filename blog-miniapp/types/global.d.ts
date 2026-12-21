/// <reference types="@tarojs/taro" />

declare module '*.png'
declare module '*.gif'
declare module '*.jpg'
declare module '*.jpeg'
declare module '*.svg'
declare module '*.css'
declare module '*.less'
declare module '*.scss'
declare module '*.sass'
declare module '*.styl'

declare namespace NodeJS {
  interface ProcessEnv {
    NODE_ENV: 'development' | 'production'
    TARO_ENV: 'weapp' | 'swan' | 'alipay' | 'h5' | 'rn' | 'tt' | 'quickapp' | 'qq' | 'jd'
    /** 发布模式：构建时注入（config/index.ts defineConstants），review=提审版 / full=完整版 */
    RELEASE_MODE?: 'review' | 'full'
    /** API 地址：构建时注入（config/index.ts defineConstants），默认局域网联调，正式发布传 HTTPS 备案域名 */
    API_BASE?: string
  }
}
