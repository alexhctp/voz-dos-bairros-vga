# Implementation Plan: Voz dos Bairros VGA

**Branch**: `001-community-service-visibility` | **Date**: 2026-12-29 | **Spec**: [spec.md](./spec.md)

## Summary

Entregar uma plataforma pública, mobile-first e sem login para registrar, agrupar e acompanhar ocorrências de serviços em Varginha, mobilizar moradores, vincular protocolos e preparar cobranças por e-mail sem envio automático. A aplicação será um monólito modular Next.js App Router, com domínio independente de Next.js, TypeScript estrito, Drizzle e PostgreSQL Supabase. A escolha de custo zero implica disponibilidade best-effort, sem SLA garantida; essa limitação foi aceita pelo usuário em 2026-12-29.

## Technical Context

**Language/Version**: TypeScript estrito; Node.js 22.12+ (mínimo atual do Vitest).

**Primary Dependencies**: Next.js App Router/React, Drizzle ORM + Drizzle Kit, Zod para validação de entrada em runtime, Tailwind CSS, Radix primitives somente onde necessários, Vitest e Cloudflare Turnstile.

**Storage**: Supabase PostgreSQL Free; conexão somente do runtime server-side por pooler apropriado ao ambiente serverless.

**Testing**: Vitest para regras de domínio; testes de integração contra PostgreSQL para transações, constraints e concorrência; validação dos contratos HTTP e `npm run build`/typecheck.

**Target Platform**: Vercel Hobby para aplicação Next.js e funções Node.js; navegadores móveis modernos. Cloudflare Turnstile para proteção anti-spam.

**Project Type**: Aplicação web fullstack modular.

**Performance Goals**: Renderização pública servida/cacheada no servidor; fluxo central utilizável em telas pequenas e conexões 3G/4G; evitar JavaScript, imagens e dependências não essenciais. A especificação não fixa orçamento de bytes nem SLA de latência, portanto estes devem ser medidos antes de serem transformados em critérios de aceite.

**Constraints**:
- Custo mensal de infraestrutura igual a zero no escopo inicial; disponibilidade best-effort, sem garantia de alta disponibilidade/SLA.
- Supabase Free pode pausar projetos com baixa atividade após 7 dias, limita o banco a 500 MB e não oferece backups para download. É necessário procedimento operacional para reativação e exportação manual; não anunciar serviço como sempre disponível.
- Vercel Hobby possui quotas mensais; excedê-las pode suspender recursos até a renovação. Monitorar consumo e manter páginas públicas cacheáveis.
- Não coletar nem exibir CPF, telefone, nome completo, e-mail do morador ou número residencial. Não armazenar IP bruto; usar HMAC com segredo para rate limiting e expiração curta.
- Aplicar aviso e validação de privacidade ao texto livre; rejeitar padrões reconhecíveis de CPF, telefone, e-mail e endereço residencial, e só expor texto sanitizado. Texto ambíguo não deve ser publicado automaticamente.
- Não há envio de e-mail pela plataforma. A contagem representa ações de cobrança iniciadas, não mensagens enviadas, entregues ou lidas.
- Catálogo de bairros, prestadores e destinatários somente pode ser publicado com fonte verificável; e-mail ausente ou não verificado fica nulo e não é inventado.
- Regras de negócio e SQL específico de PostgreSQL ficam isolados em domínio/infraestrutura, com transações e testes.

## Metadados de exportação

Toda exportação deve identificar o mesmo escopo efetivo, data/hora de emissão, emissor institucional anônimo e versão do esquema. O escopo usa `neighborhoodId={uuid|all};from={YYYY-MM-DD|all};to={YYYY-MM-DD|all}`; datas informadas são inclusivas e filtros omitidos são representados por `all`.

- **CSV**: os cabeçalhos HTTP obrigatórios são `X-Report-Scope`, `X-Report-Issued-At` (RFC 3339), `X-Report-Issuer` e `X-Report-Schema-Version`. O arquivo começa com quatro linhas CSV de chave/valor, nesta ordem: `Escopo`, `Data de emissão`, `Emissor`, `Versão`; depois há uma linha em branco e o cabeçalho tabular dos dados. O emissor é a constante `Voz dos Bairros VGA (institucional; sem identificação de pessoa física)`.
- **Texto resumido**: antes do conteúdo, emitir quatro linhas com os rótulos `Escopo:`, `Data de emissão:`, `Emissor:` e `Versão:`, nesta ordem, seguidas de uma linha em branco. Usar os mesmos valores e formatos do CSV.

**Scale/Scope**: Uma cidade (Varginha-MG), categorias iniciais de serviços municipais e concessionárias e tráfego sem estimativa formal. Cotas gratuitas devem ser validadas contra métricas reais antes de lançamento público amplo.

## Route Handlers e validação

Os Route Handlers validam estrutura e tipos com Zod antes de chamar os casos de uso. Os erros de entrada são mapeados sem ambiguidade:

- **400 Bad Request**: exclusivamente payload JSON malformado, campo obrigatório ausente, tipo incorreto ou `protocol_number` que não corresponda a `^[A-Z0-9-]{6,30}$`.
- **422 Unprocessable Entity**: obrigatório quando a validação semântica de privacidade/LGPD detectar número de residência em `street_name` ou padrão de CPF, telefone ou e-mail em `description`. Retornar orientação educativa sem repetir o valor bloqueado e sem persistir o dado.
- Ambos usam `ProblemDetails` RFC 7807. O status 400 não deve ser usado para os bloqueios semânticos descritos acima.

## Aliases de API no App Router

Cada operação pública tem uma rota canônica em `/api/...` e uma rota compatível em
`/api/v1/...`. Os módulos de rota do alias devem reexportar os mesmos handlers da
rota canônica; não duplicar lógica, validação, segurança, esquemas ou mapeamento de
erros. `rewrites` não são usados para mutações. Testes de integração devem executar
cada alias e confirmar status, headers e corpo idênticos para as mesmas entradas.

O mapa inclui catálogo, dashboard, listagem/criação de ocorrências, busca de
correspondências, detalhe/resumo, protocolos, afetados, pressão de e-mail, voto de
resolução e exportação/resumo de relatórios. Os caminhos legados
`/api/v1/incidents/{incidentId}/email-actions`,
`/api/v1/incidents/{incidentId}/resolution-confirmations` e `/api/v1/reports`
continuam disponíveis como aliases compatíveis.

Todos os POST exigem `X-Turnstile-Token`, validado server-side antes da mutação.
Token ausente ou inválido retorna 403 `ProblemDetails`; a indisponibilidade da
verificação falha fechada. Isso se soma à classificação 400/422 acima.

## Identificador e limites antiabuso

O servidor deriva diariamente `dailySalt` de segredo server-only e da data local
`America/Sao_Paulo`; ele muda automaticamente às 00:00 e nunca é persistido em tabela
permanente. O identificador efêmero é
`actorHash = HMAC-SHA256(key=dailySalt, message=clientIp)`; IP bruto não é persistido
nem incluído em logs. Para respeitar janelas móveis na troca diária, o servidor
rederiva em memória os hashes da data atual e anterior e consulta somente registros
ativos, com TTL máximo de 24 horas.

- Criações: no máximo 3 por ator em qualquer janela móvel de 24 horas; exceder retorna 429.
- Protocolos: no máximo 5 por ator em qualquer janela móvel de 24 horas; exceder retorna 429.
- `affected`, `email-pressure` e `resolve-vote`: uma ação por
  `(actorHash, incidentId, actionType)` em 24 horas; repetição retorna 409 sem
  incrementar contadores. A chave de idempotência é verificada e gravada
  atomicamente, incluindo a virada de dia.

## Constitution Check

| Princípio | Verificação do plano |
|---|---|
| I. Privacidade e LGPD | **PASS** — campos públicos minimizados; token anônimo com rotação; HMAC de IP com retenção curta; nenhum dado residencial ou pessoal proibido. |
| II. Integridade dos registros | **PASS** — catálogo com origem, normalização versionada, reconsulta transacional para deduplicação e constraints de protocolo. |
| III. Relatórios auditáveis | **PASS** — CSV e texto registram escopo, data/hora, emissor institucional anônimo e versão, sem dados pessoais. |
| IV. Mobile-first e leve | **PASS** — SSR/cache, HTML sem dependência de JavaScript para consulta, componentes acessíveis e dependências sob controle. |
| V. Persistência com provider trocável | **PASS** — Drizzle/PostgreSQL encapsulado em repositórios; SQL de advisory lock isolado e testado por contrato. |
| VI. Regras de negócio testadas | **PASS** — Vitest para normalização, deduplicação, protocolos, mailto, limiar de resolução e duração; integração para concorrência. |
| VII. Erros de validação | **PASS** — 400 é restrito a falhas sintáticas/estruturais e formato de protocolo; bloqueios semânticos de privacidade usam 422, ambos com `ProblemDetails` RFC 7807. |
| VIII. Dependências justificadas | **PASS** — justificativas, alternativas, licenças e substituição estão registradas abaixo. |
| IX. Commits identificados | **N/A nesta fase** — não serão criados commits. |
| X. Cobertura municipal | **PASS condicionado** — categorias cobrem serviços municipais e prestadores; cada canal exige origem/verificação e pode ficar indisponível sem contato oficial confirmado. |
| XI. E-mail iniciado pelo usuário | **PASS** — somente abertura/cópia explícita; o envio fica sob controle do usuário. |

### Justificativa das dependências propostas

| Dependência | Necessidade e alternativa rejeitada | Manutenção/segurança e licença | Substituição |
|---|---|---|---|
| Next.js + React | SSR, App Router, Route Handlers e Server Actions em um deploy; rejeitar SPA separada para reduzir superfície e custo operacional. | Ecossistema amplo; revisar advisories e manter versões suportadas. MIT. | Extrair UI/BFF para outro framework preservando contratos HTTP. |
| Drizzle ORM + Drizzle Kit | Schema e queries TypeScript, SQL próximo do PostgreSQL e migrações versionadas; rejeitar Prisma para evitar camada/codegen adicional e privilegiar controle explícito de transações. | Exige revisão de SQL e migrações; MIT. | Adaptador de repositório permite trocar ORM/provider. |
| Zod | Validação runtime de JSON e inferência de tipos para dados externos; tipos TypeScript isolados não validam requests. Alternativa: validação manual repetitiva. | Validar limites e mensagens, sem ecoar conteúdo sensível; MIT. | Trocar por Valibot ou validadores próprios mantendo schemas de contrato. |
| Vitest | Testes unitários rápidos e compatíveis com TypeScript/Vite; alternativa rejeitada: testes manuais. | Dependência somente de desenvolvimento; MIT. | Migrar testes de domínio para outro runner mantendo casos e fixtures. |
| Tailwind CSS + Radix primitives | CSS utilitário e primitives acessíveis sem carregar biblioteca visual ampla; usar Radix apenas onde controles interativos justificarem. | Controlar CSS/JS emitidos; licenças MIT. | HTML/CSS nativo ou primitives equivalentes mantendo acessibilidade. |
| Cloudflare Turnstile | Desafio adaptativo gratuito para escritas públicas; rejeitar CAPTCHA próprio e envio de e-mail da plataforma. | Verificação obrigatória server-side; avaliar política/privacidade do fornecedor. Serviço externo, sujeito aos termos do plano gratuito. | Desabilitar/alterar provedor sem mudar regras de domínio. |

## Project Structure

```text
src/
├── app/
│   ├── (public)/
│   │   ├── page.tsx
│   │   ├── nova-ocorrencia/page.tsx
│   │   ├── ocorrencia/[id]/page.tsx
│   │   └── relatorios/page.tsx
│   ├── api/
│   │   ├── catalog/route.ts
│   │   ├── dashboard/route.ts
│   │   ├── incidents/route.ts
│   │   ├── incidents/matches/route.ts
│   │   ├── incidents/[incidentId]/route.ts
│   │   ├── incidents/[incidentId]/summary/route.ts
│   │   ├── incidents/[incidentId]/affected/route.ts
│   │   ├── incidents/[incidentId]/protocols/route.ts
│   │   ├── incidents/[incidentId]/email-pressure/route.ts
│   │   ├── incidents/[incidentId]/resolve-vote/route.ts
│   │   └── reports/
│   │       ├── export/route.ts
│   │       └── summary/route.ts
│   ├── api/v1/
│   │   └── mesmas rotas públicas via reexport de handlers, além de:
│   │       ├── incidents/[incidentId]/email-actions/route.ts
│   │       ├── incidents/[incidentId]/resolution-confirmations/route.ts
│   │       └── reports/route.ts (alias legado de exportação)
│   └── actions.ts
├── domain/
│   ├── incidents/
│   ├── protocols/
│   ├── email/
│   └── reports/
├── application/
│   ├── incidents/
│   ├── protocols/
│   └── reports/
├── infrastructure/
│   ├── db/schema/
│   ├── db/repositories/
│   ├── db/transactions/
│   ├── anti-abuse/
│   └── catalog/
├── components/
└── lib/
    ├── api/
    └── validation/
drizzle/
├── migrations/
└── seed.ts
tests/
├── unit/
├── integration/
└── contract/
specs/001-community-service-visibility/
├── contracts/
├── data-model.md
├── quickstart.md
├── research.md
└── plan.md
```

**Structure Decision**: Monólito modular Next.js. Route Handlers são a interface HTTP pública; Server Actions são adaptadores finos de formulário que chamam os mesmos casos de uso. `domain/` não importa Next.js, Drizzle ou APIs de fornecedores. `application/` coordena os casos de uso, e `infrastructure/` contém Drizzle, queries específicas e integrações.

## Complexidade e limitações operacionais

O bloqueio transacional por chave de deduplicação é uma operação PostgreSQL específica, mantida em `infrastructure/db/transactions/` e coberta por teste de integração. O rate limit compartilhado usa uma tabela pequena com HMAC e expiração; middleware/Edge não será considerado autoridade de rate limiting, pois estado local em função serverless não é compartilhado. O usuário aceitou custo zero com disponibilidade best-effort; eventual exigência de SLA, backups gerenciados ou redundância exige revisão de orçamento e hospedagem.
