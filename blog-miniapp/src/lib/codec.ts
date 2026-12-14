// 【工具】字节/编码转换：小程序没有 TextDecoder/atob，手写 UTF-8 解码。
// 流式回答按字节拼 SSE 事件（\n\n 是 ASCII，不会被中文多字节拆碎），解码完整事件再解析。
import Taro from '@tarojs/taro'

export function utf8Decode(bytes: Uint8Array): string {
  let out = ''
  for (let i = 0; i < bytes.length; ) {
    const b = bytes[i++]
    if (b < 0x80) {
      out += String.fromCharCode(b)
    } else if (b < 0xe0) {
      out += String.fromCharCode(((b & 0x1f) << 6) | (bytes[i++] & 0x3f))
    } else if (b < 0xf0) {
      out += String.fromCharCode(((b & 0x0f) << 12) | ((bytes[i++] & 0x3f) << 6) | (bytes[i++] & 0x3f))
    } else {
      const cp = ((b & 0x07) << 18) | ((bytes[i++] & 0x3f) << 12) | ((bytes[i++] & 0x3f) << 6) | (bytes[i++] & 0x3f)
      const r = cp - 0x10000
      out += String.fromCharCode(0xd800 + (r >> 10), 0xdc00 + (r & 0x3ff))
    }
  }
  return out
}

// base64（JWT payload 用）→ 字符串
export function base64Decode(b64: string): string {
  // base64url → base64
  const norm = b64.replace(/-/g, '+').replace(/_/g, '/')
  const buf = Taro.base64ToArrayBuffer(norm)
  return utf8Decode(new Uint8Array(buf))
}
