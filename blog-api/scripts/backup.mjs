// 【脚本】数据库每日备份：node scripts/backup.mjs <备份目录>（默认 /opt/backups）
// 用 SQLite 的 VACUUM INTO 生成一致性快照（服务运行中可安全备份），每个库保留最近 7 份。
import { DatabaseSync } from 'node:sqlite';
import { mkdirSync, existsSync, readdirSync, unlinkSync, rmSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const dir = process.argv[2] || '/opt/backups';
const BASE = fileURLToPath(new URL('..', import.meta.url));
const DBS = ['blog.db', 'agent-checkpoints.db'];
const KEEP = 7;

mkdirSync(dir, { recursive: true });
const stamp = new Date().toISOString().slice(0, 10);

for (const name of DBS) {
  const src = join(BASE, name);
  if (!existsSync(src)) {
    console.log(`skip ${name}（不存在）`);
    continue;
  }
  const dst = join(dir, `${stamp}-${name}`);
  rmSync(dst, { force: true }); // 同日重跑时先删旧快照（VACUUM INTO 不允许覆盖已有文件）
  const db = new DatabaseSync(src);
  db.exec(`VACUUM INTO '${dst.replace(/'/g, "''")}'`);
  db.close();
  console.log(`${name} -> ${dst}`);
}

// 清理：每个库只留最近 KEEP 份
for (const name of DBS) {
  const files = readdirSync(dir).filter((f) => f.endsWith(`-${name}`)).sort();
  for (const f of files.slice(0, Math.max(0, files.length - KEEP))) {
    unlinkSync(join(dir, f));
    console.log(`清理旧备份 ${f}`);
  }
}
