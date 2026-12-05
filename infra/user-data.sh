#!/bin/bash
set -euxo pipefail
export DEBIAN_FRONTEND=noninteractive
apt-get update
apt-get install -y ca-certificates curl ffmpeg fonts-dejavu-core fonts-noto-color-emoji python3-opencv python3-numpy

# Node 22 (NodeSource) — substitui o Node 18 do Ubuntu se existir
if ! node -v 2>/dev/null | grep -q '^v22'; then
  apt-get remove -y nodejs libnode109 || true
  curl -fsSL https://deb.nodesource.com/setup_22.x | bash -
  apt-get install -y nodejs
fi

mkdir -p /opt/worker
cd /opt/worker
# O worker vem do GitHub (o mesmo arquivo que o ExecStartPre atualiza a cada boot)
curl -fsSL --max-time 60 -o worker.mjs https://raw.githubusercontent.com/dev73h/fflow/main/worker/dist/worker.mjs
node --check worker.mjs

# Chromium para os prints de manchete
export PLAYWRIGHT_BROWSERS_PATH=/opt/worker/browsers
[ -f package.json ] || echo '{"name":"fflow-worker","private":true}' > package.json
npm install --no-audit --no-fund playwright@1
npx playwright install --with-deps chromium

cat > /opt/worker/.env <<'ENV'
AWS_REGION=us-east-2
SSM_PREFIX=/fflow/
SUPABASE_URL=https://wqkwipudbudrmtjwwbro.supabase.co
R2_ACCOUNT_ID=b72cb389aa48a5d3f68a369b8ab4b164
R2_BUCKET=fflow
IDLE_MINUTES=5
PLAYWRIGHT_BROWSERS_PATH=/opt/worker/browsers
ENV
chmod 600 /opt/worker/.env

cat > /etc/systemd/system/video-worker.service <<'UNIT'
[Unit]
Description=Worker do fflow
After=network-online.target
Wants=network-online.target

[Service]
WorkingDirectory=/opt/worker
EnvironmentFile=/opt/worker/.env
# Atualiza o worker a partir do GitHub a cada boot (se falhar, segue com a versão atual)
ExecStartPre=-/bin/sh -c 'curl -fsSL --max-time 20 -o /opt/worker/next.mjs https://raw.githubusercontent.com/dev73h/fflow/main/worker/dist/worker.mjs && node --check /opt/worker/next.mjs && mv /opt/worker/next.mjs /opt/worker/worker.mjs'
ExecStart=/usr/bin/node /opt/worker/worker.mjs
Restart=on-failure
RestartSec=15

[Install]
WantedBy=multi-user.target
UNIT

# Trava de segurança: desliga a VM se ficar ligada mais de 120 min sem trabalho em andamento
# (o worker carimba /opt/worker/busy a cada minuto enquanto processa). Limite absoluto: 10 h.
cat > /etc/cron.d/max-uptime <<'CRON'
*/5 * * * * root up=$(cut -d. -f1 /proc/uptime); if [ $up -gt 36000 ] || { [ $up -gt 7200 ] && ! find /opt/worker/busy -mmin -10 2>/dev/null | grep -q .; }; then /sbin/shutdown -h now; fi
CRON

systemctl daemon-reload
systemctl enable --now video-worker
