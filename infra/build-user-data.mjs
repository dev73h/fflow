// Gera infra/user-data.sh a partir do worker empacotado e de infra/worker.config (sem segredos).
// Uso: cd worker && npm run build && cd .. && node infra/build-user-data.mjs
import { readFileSync, writeFileSync } from "node:fs";
import { gzipSync } from "node:zlib";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const worker = readFileSync(join(root, "worker/dist/worker.mjs"));
const envText = readFileSync(join(root, "infra/worker.config"), "utf8")
  .split("\n")
  .filter((l) => l.trim() && !l.trim().startsWith("#") && !l.startsWith("DISABLE_SHUTDOWN"))
  .join("\n");
const b64 = gzipSync(worker, { level: 9 }).toString("base64");
const maxUptime = Number(process.env.MAX_UPTIME_MIN || 120) * 60;

const script = `#!/bin/bash
set -euxo pipefail
export DEBIAN_FRONTEND=noninteractive
apt-get update
apt-get install -y ffmpeg nodejs fonts-dejavu-core

mkdir -p /opt/worker
echo '${b64}' | base64 -d | gunzip > /opt/worker/worker.mjs
cat > /opt/worker/.env <<'ENV'
${envText}
ENV
chmod 600 /opt/worker/.env

cat > /etc/systemd/system/video-worker.service <<'UNIT'
[Unit]
Description=Worker de render de videos
After=network-online.target
Wants=network-online.target

[Service]
WorkingDirectory=/opt/worker
EnvironmentFile=/opt/worker/.env
# Atualiza o worker a partir do GitHub a cada boot (se falhar, segue com a versão atual)
ExecStartPre=-/bin/sh -c 'curl -fsSL --max-time 20 -o /opt/worker/worker.mjs.new https://raw.githubusercontent.com/dev73h/fflow/main/worker/dist/worker.mjs && node --check /opt/worker/worker.mjs.new && mv /opt/worker/worker.mjs.new /opt/worker/worker.mjs'
ExecStart=/usr/bin/node /opt/worker/worker.mjs
Restart=on-failure
RestartSec=15

[Install]
WantedBy=multi-user.target
UNIT

# Trava de segurança: desliga a VM se ficar ligada mais de ${maxUptime / 60} min, aconteça o que acontecer
echo '*/5 * * * * root [ $(cut -d. -f1 /proc/uptime) -gt ${maxUptime} ] && /sbin/shutdown -h now' > /etc/cron.d/max-uptime

systemctl daemon-reload
systemctl enable --now video-worker
`;

writeFileSync(join(root, "infra/user-data.sh"), script);
console.log(`infra/user-data.sh gerado (${Buffer.byteLength(script)} bytes; limite da AWS: 16384)`);
