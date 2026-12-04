# Automação de vídeos — Etapa 1 (teste de conexão)

Painel (celular) → fila no Supabase → liga VM na AWS → worker gera vídeo com FFmpeg → sobe no R2 → VM desliga sozinha.

## Pastas
- `web/` — painel Next.js (Vercel)
- `worker/` — worker de render (roda na VM)
- `supabase/schema.sql` — tabelas, função da fila, segurança e tempo real
- `infra/` — script de instalação da VM e política IAM do painel

## Gerar o script da VM
```
cd worker && npm i && npm run build && cd ..
cp worker/.env.example worker/.env   # preencher
node infra/build-user-data.mjs       # gera infra/user-data.sh (tem segredos, não commitar)
```
Cole o conteúdo de `infra/user-data.sh` em "User data" ao criar a instância EC2 (Ubuntu 24.04 ARM, t4g.small).

## Proteções de custo
- Worker desliga a VM após `IDLE_MINUTES` sem jobs
- Cron na VM desliga se ficar ligada > 120 min
- Alerta de orçamento na AWS
