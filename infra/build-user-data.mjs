// Gera infra/user-data.sh a partir do worker empacotado e de infra/worker.config (sem segredos).
// Uso: cd worker && npm run build && cd .. && node infra/build-user-data.mjs
import { readFileSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const envText = readFileSync(join(root, "infra/worker.config"), "utf8")
  .split("\n")
  .filter((l) => l.trim() && !l.trim().startsWith("#") && !l.startsWith("DISABLE_SHUTDOWN"))
  .join("\n");
const WORKER_URL = "https://raw.githubusercontent.com/dev73h/fflow/main/worker/dist/worker.mjs";
const maxUptime = Number(process.env.MAX_UPTIME_MIN || 120) * 60;
const hardMax = Number(process.env.HARD_MAX_HOURS || 10) * 3600;

const script = `#!/bin/bash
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
curl -fsSL --max-time 60 -o worker.mjs ${WORKER_URL}
node --check worker.mjs

# Chromium para os prints de manchete
export PLAYWRIGHT_BROWSERS_PATH=/opt/worker/browsers
[ -f package.json ] || echo '{"name":"fflow-worker","private":true}' > package.json
npm install --no-audit --no-fund playwright@1
npx playwright install --with-deps chromium

cat > /opt/worker/.env <<'ENV'
${envText}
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
ExecStartPre=-/bin/sh -c 'curl -fsSL --max-time 20 -o /opt/worker/next.mjs ${WORKER_URL} && node --check /opt/worker/next.mjs && mv /opt/worker/next.mjs /opt/worker/worker.mjs'
ExecStart=/usr/bin/node /opt/worker/worker.mjs
Restart=on-failure
RestartSec=15

[Install]
WantedBy=multi-user.target
UNIT

# Trava de segurança: desliga a VM se ficar ligada mais de ${maxUptime / 60} min sem trabalho em andamento
# (o worker carimba /opt/worker/busy a cada minuto enquanto processa). Limite absoluto: ${hardMax / 3600} h.
cat > /etc/cron.d/max-uptime <<'CRON'
*/5 * * * * root up=$(cut -d. -f1 /proc/uptime); if [ $up -gt ${hardMax} ] || { [ $up -gt ${maxUptime} ] && ! find /opt/worker/busy -mmin -10 2>/dev/null | grep -q .; }; then /sbin/shutdown -h now; fi
CRON

systemctl daemon-reload
systemctl enable --now video-worker
`;

writeFileSync(join(root, "infra/user-data.sh"), script);
console.log(`infra/user-data.sh gerado (${Buffer.byteLength(script)} bytes; limite da AWS: 16384)`);
