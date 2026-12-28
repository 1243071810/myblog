-- 2026-12-28 把站主账号「安静的星光」改名为「ohhhhhh」
-- 预期影响 1 行；已在本地 blog.db 演练通过（本地该用户 id=19，生产 id 可能不同，按用户名匹配）
-- 注意：执行后必须同步修改服务器 /opt/myblog/blog-api/.env 的 OWNER_USERNAMES
--       （把「安静的星光」换成「ohhhhhh」），然后 pm2 restart blog-api，否则站主权限丢失

UPDATE users SET username = 'ohhhhhh' WHERE username = '安静的星光';

-- 验证（预期返回 1 行：id / 新用户名）：
-- SELECT id, username FROM users WHERE username = 'ohhhhhh';
