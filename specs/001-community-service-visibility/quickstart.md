# Quickstart de validação e operação — Voz dos Bairros VGA

## Pré-requisitos

- Node.js 22.12+ e npm.
- PostgreSQL de desenvolvimento/teste acessível por `DATABASE_URL` (instância local ou projeto Supabase Free de desenvolvimento).
- Chaves Cloudflare Turnstile (`NEXT_PUBLIC_TURNSTILE_SITE_KEY` e `TURNSTILE_SECRET_KEY`) para validar mutações.
- Segredos server-only distintos para digest do token participante (`PARTICIPANT_TOKEN_SECRET` + `PARTICIPANT_TOKEN_KEY_VERSION`) e HMAC do IP (`IP_HASH_SECRET`). Não usar segredos de produção localmente nem versioná-los.

Configure `.env.local` tomando [.env.example](../../.env.example) como referência. O navegador recebe somente as variáveis `NEXT_PUBLIC_*`.

## Instalação e execução

```sh
npm ci
npm run db:migrate
npm run db:seed
npm run test
npm run typecheck
npm run build
npm run dev
```

Os comandos de banco aplicam migrations versionadas em `drizzle/migrations/` e inserem apenas registros com fonte de catálogo verificada. Nunca rodar o seed de desenvolvimento apontando para produção sem revisar o catálogo.

## Operação best-effort, quotas free tier e manutenção

### Disponibilidade best-effort (sem SLA garantida)

A infraestrutura inicial foi dimensionada para **custo mensal zero** (Vercel Hobby + Supabase Free + Cloudflare Turnstile Free). Por essa decisão arquitetural:

- **Supabase Free**: limite de 500 MB de banco, 5 GB de egress mensal, projetos inativos podem ser pausados após 7 dias e backups não são baixáveis no plano gratuito.
  - **Reativação**: acessar o painel do projeto no Supabase e acionar *Restore/Resume* caso haja pausa por inatividade.
  - **Exportação preventiva**: baixar periodicamente relatórios públicos via `GET /api/reports/export` ou realizar `pg_dump` manual em ambiente autorizado.
- **Vercel Hobby**: sujeito às quotas mensais de bandwidth e execução de funções. As rotas públicas de leitura (`/api/catalog`, `/api/dashboard`, `/api/reports/*`) emitem `Cache-Control: public, s-maxage=...` e as páginas `/` e `/relatorios` são Server Components puros (165 B de JS de página) para reduzir consumo.
- Não anunciar o portal como serviço de alta disponibilidade garantida; manter o aviso de operação best-effort visível no rodapé.

### Rotação de segredos server-only

- `PARTICIPANT_TOKEN_SECRET`: ao rotacionar, incrementar `PARTICIPANT_TOKEN_KEY_VERSION` (ex.: `v1` → `v2`) para distinguir novos digests sem quebrar unicidade histórica.
- `IP_HASH_SECRET`: o `dailySalt` é derivado apenas em memória a partir de `IP_HASH_SECRET` e da data local `America/Sao_Paulo` (rotacionando automaticamente às 00:00). Trocar `IP_HASH_SECRET` limpa imediatamente a correlação de janelas anteriores em até 24 horas.
- `TURNSTILE_SECRET_KEY`: manter exclusivamente no ambiente server-side; se a verificação Cloudflare ficar indisponível, todos os `POST` falham fechados com HTTP `403 ProblemDetails`.

### Verificação do catálogo municipal

- Somente publicar bairros, órgãos, prestadores e endereços de e-mail com `source_url` e `verified_at` auditáveis em `drizzle/seed-data.ts`.
- Canais sem e-mail institucional confirmado devem permanecer com `email: null` (nunca inventar endereço nem usar e-mail pessoal de servidor público).
- Regras de validação de protocolo por prestador exigem `protocol_rule_version` e `protocol_pattern` versionados; na ausência de regra específica verificada, aplica-se `generic-v1` (`^[A-Z0-9-]{6,30}$`).

### Rotina idempotente de retenção LGPD

Executar periodicamente (ex.: agendamento diário ou semanal apontando para `DATABASE_URL`):

```sh
npm run db:purge
```

A rotina (`scripts/purge-expired-data.ts` → `src/infrastructure/db/retention/purge-expired-data.ts`) é idempotente e:
1. Remove registros expirados de `anti_abuse_events` (`expires_at <= now`).
2. Remove participações expiradas de `incident_participations` (`expires_at <= now`).
3. Minimiza a descrição textual de ocorrências `RESOLVED` há mais de 2 anos (`resolved_at <= now - 2 anos`), preservando estatísticas agregadas e conformidade LGPD.

## Cenários de validação

1. **Consulta pública**: abrir `/`, filtrar por bairro/categoria/status/rua via formulário HTML `GET` (funciona inclusive sem JavaScript) e verificar `protocolCount`, `rankings` decrescentes e `averageResolutionHoursByCategory`.
2. **Deduplicação**: submeter rua com acento/prefixo/caixa diferentes da mesma chave em até 12 horas; a etapa 2 exibe ocorrências candidatas antes da criação, e criações simultâneas via `Promise.all` produzem uma criação (`201`) e conflitos (`409`) com `existingIncidentId`.
3. **Protocolo**: cadastrar protocolo válido; repetir com caixa/espaços diferentes é rejeitado com `409`; formato fora de `^[A-Z0-9-]{6,30}$` ou prestador incompatível retorna `400 ProblemDetails`.
4. **Participação e resolução**: `POST /api/incidents/{id}/affected` incrementa uma única vez por ator/24h (`409` na repetição) e por token ativo; `POST /api/incidents/{id}/resolve-vote` transita para `RESOLVED` com `resolved_at` único apenas ao atingir `votos * 100 >= max(1, afetados) * 70`.
5. **Cobrança**: `POST /api/incidents/{id}/email-pressure` (e aliases `/api/v1/.../email-pressure` e `/api/v1/.../email-actions`) exige Turnstile, transita `OPEN` → `IN_COLLECTION`, retorna `mailtoUrl` RFC 6068 (ou `null` acima de 1.800 caracteres) e exibe painel de cópia manual imediata sem afirmar envio, entrega ou leitura.
6. **Relatório**: `GET /api/reports/export` (e aliases) gera CSV UTF-8 com cabeçalhos `X-Report-Scope`, `X-Report-Issued-At`, `X-Report-Issuer`, `X-Report-Schema-Version` e 4 linhas iniciais de metadados; `GET /api/reports/summary` emite texto consolidado com as 4 linhas iniciais e sem PII.
7. **Abuso e privacidade**: bloqueios semânticos LGPD (número residencial, CPF, telefone, e-mail, marcadores pessoais) retornam `422 ProblemDetails` sem ecoar o valor bloqueado e sem persistência; `Turnstile` ausente/inválido retorna `403`.

## Registro da validação executada (2026-12-29)

Ambiente verificado: Node.js `v26.13.0`, npm `11.20.0`, Windows PowerShell.

| Comando | Resultado | Observação |
|---|---|---|
| `npm run db:generate` | **PASS (exit 0)** | Migration inicial gerada em `drizzle/migrations/0000_typical_sauron.sql` (8 tabelas, índices únicos e FKs). |
| `npm run test` | **PASS (exit 0)** | **16 arquivos de teste / 44 testes passando** (unitários, contrato, aliases `/api` vs `/api/v1`, concorrência `Promise.all`, retenção e auditoria LGPD). Executado com fixture transacional em memória (sem `TEST_DATABASE_URL` local ativo); definir `TEST_DATABASE_URL` executa as mesmas integrações contra PostgreSQL real com migrations. |
| `npm run typecheck` | **PASS (exit 0)** | `tsc --noEmit` estrito sem erros. |
| `npm run build` | **PASS (exit 0)** | Build Next.js 15.5 concluído com todas as páginas SSR (`/` e `/relatorios` com 165 B de JS de página) e todas as rotas `/api/*` e `/api/v1/*`. |
