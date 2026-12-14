// 【类型】后端接口类型——真身在仓库根 shared/types.ts（web/小程序共用），这里只做转发。
// 业务代码的 import 路径不用改（还从 '@/api/types' 引），且全部是 import type，编译期擦除。
export type * from '../../../shared/types'
