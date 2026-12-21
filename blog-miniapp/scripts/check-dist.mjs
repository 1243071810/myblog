// 【脚本】发布包验收：检查 dist 里注入的 RELEASE_MODE 常量和 AI 开关是否与预期一致。
// 用法：node scripts/check-dist.mjs [expect] —— expect=review|full，不传只打印。
// 说明：release.ts 编译后形如  var r="<注入值>",o=()=>"review"===r,i=()=>"full"===r,c=<AI开关>
// 跨模块函数无法在构建期常量折叠，所以校验「注入值」本身，不校验死代码消除。
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';

const DIST = new URL('../dist', import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, '$1');

function walk(dir, out = []) {
  for (const f of readdirSync(dir)) {
    const p = join(dir, f);
    if (statSync(p).isDirectory()) walk(p, out);
    else if (p.endsWith('.js')) out.push(p);
  }
  return out;
}

const modes = new Set();
let aiEntry = null;
const re = /var [A-Za-z_$]{1,3}="(review|full)"/g;
const aiRe = /,c=!(?:1|0),/g;
for (const f of walk(DIST)) {
  const content = readFileSync(f, 'utf8');
  for (const m of content.matchAll(re)) modes.add(m[1]);
  // AI_ENTRY_ENABLED 编译形如 c=!1（false）；release 模块结构：
  //   var r="<mode>",o=()=>"review"===r,i=()=>"full"===r,c=!1,a=n=>i()&&n
  if (aiEntry === null) {
    const mm = content.match(/var [A-Za-z_$]{1,3}="(?:review|full)",[A-Za-z_$]{1,3}=function\(\)\{return"review"===[A-Za-z_$]{1,3}\},[A-Za-z_$]{1,3}=function\(\)\{return"full"===[A-Za-z_$]{1,3}\},([A-Za-z_$]{1,3})=!(0|1),/);
    aiEntry = mm ? mm[1] === '0' : null;
  }
}

const expect = process.argv[2];
const actual = modes.has('full') ? 'full' : modes.has('review') ? 'review' : 'none';
console.log(`RELEASE_MODE injected = ${actual}${modes.size > 1 ? ` (both?! ${[...modes]})` : ''}`);
console.log(`AI_ENTRY_ENABLED = ${aiEntry === null ? 'unknown' : aiEntry ? 'true' : 'false'}`);
let ok = true;
if (expect && actual !== expect) { ok = false; console.log(`FAIL expect=${expect}`); }
if (expect && aiEntry !== false) { ok = false; console.log(`FAIL AI_ENTRY_ENABLED 应为 false（定稿：AI 不上小程序）`); }
console.log(ok ? 'CHECK OK' : 'CHECK FAILED');
process.exit(ok ? 0 : 1);
