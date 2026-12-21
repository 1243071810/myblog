// 【脚本】小程序构建入口：node scripts/build.mjs [review|full]
//   npm run build:weapp      → review 提审版（默认）
//   npm run build:weapp:full → full 完整版
// 为什么不用环境变量前缀：npm 脚本在 Windows 走 cmd.exe，`VAR=x cmd` 语法不认，统一收口到这里。
import { spawnSync } from 'node:child_process';
import { existsSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const mode = process.argv[2] === 'full' ? 'full' : 'review';
const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
// 直接跑本地 Taro CLI 的 node 入口（Windows 下 spawn .cmd 不经 shell 会静默失败，绕过 npx）
const taroCli = join(ROOT, 'node_modules', '@tarojs', 'cli', 'bin', 'taro');
if (!existsSync(taroCli)) {
  console.error('[build] 找不到本地 Taro CLI，请先 npm install');
  process.exit(1);
}
console.log(`[build] RELEASE_MODE=${mode}`);
const r = spawnSync(process.execPath, [taroCli, 'build', '--type', 'weapp'], {
  stdio: 'inherit',
  cwd: ROOT,
  env: { ...process.env, RELEASE_MODE: mode, NODE_ENV: 'production' },
});
process.exit(r.status ?? 1);

