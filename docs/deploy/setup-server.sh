#!/usr/bin/env bash
# 【脚本】服务器一键部署（Ubuntu 24.04 LTS，root 执行）：装 Node 22 + Nginx + HTTPS 证书 + pm2 守护 + 每日备份。
# 前提：代码已上传到 /opt/myblog（upload.sh），blog-api/.env 已填好（env.prod.example 模板）。
# 用法（服务器上执行）：
#   DOMAIN=你的域名 bash /opt/myblog/docs/deploy/setup-server.sh
set -euo pipefail

DOMAIN="${DOMAIN:?用法：DOMAIN=example.cn bash /opt/myblog/docs/deploy/setup-server.sh}"
APP_DIR=/opt/myblog
APP=blog-api

# 1. 基础包：Nginx + certbot（Let's Encrypt 免费证书，自动续期）
apt-get update -y
DEBIAN_FRONTEND=noninteractive apt-get install -y nginx certbot python3-certbot-nginx curl

# 2. Node 22 LTS（node:sqlite 要求 Node >= 22.5；用官方 nodesource 源）
if ! command -v node >/dev/null || [ "$(node -v | cut -d. -f1 | tr -d v)" -lt 22 ]; then
  curl -fsSL https://deb.nodesource.com/setup_22.x | bash -
  apt-get install -y nodejs
fi

# 3. pm2 进程守护
npm install -g pm2

# 4. 依赖与 .env 检查
cd "$APP_DIR/$APP"
npm ci --omit=dev
[ -f .env ] || { echo "缺少 $APP_DIR/$APP/.env —— 先按 env.prod.example 填写"; exit 1; }

# 5. Nginx 反代 /api → 3000
cat > /etc/nginx/sites-available/myblog <<NGX
server {
    listen 80;
    server_name ${DOMAIN};
    location / {
        proxy_pass http://127.0.0.1:3000;
        proxy_set_header Host \$host;
        proxy_set_header X-Real-IP \$remote_addr;
        proxy_set_header X-Forwarded-For \$proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto \$scheme;
    }
}
NGX
ln -sf /etc/nginx/sites-available/myblog /etc/nginx/sites-enabled/myblog
rm -f /etc/nginx/sites-enabled/default
nginx -t && systemctl reload nginx

# 6. HTTPS 证书（前提：域名 A 记录已指向本机公网 IP；失败则先做解析再单独重跑）
if ! certbot --nginx -d "$DOMAIN" --non-interactive --agree-tos --register-unsafely-without-email --redirect; then
  echo "!!! certbot 失败：确认域名解析已指向本机公网 IP 后，重跑："
  echo "    certbot --nginx -d $DOMAIN --non-interactive --agree-tos --register-unsafely-without-email --redirect"
fi

# 7. 启动服务 + 开机自启
pm2 start src/app.js --name "$APP" --cwd "$APP_DIR/$APP" || pm2 restart "$APP"
pm2 save
pm2 startup systemd -u root --hp /root > /dev/null || true

# 8. 每日 04:30 备份数据库（node:sqlite 在线备份，保留最近 7 份）
mkdir -p /opt/backups
cat > /etc/cron.d/blog-backup <<CRON
30 4 * * * root cd $APP_DIR/$APP && node scripts/backup.mjs /opt/backups >> /var/log/blog-backup.log 2>&1
CRON

echo "部署完成。验证：curl https://${DOMAIN}/api/health"
