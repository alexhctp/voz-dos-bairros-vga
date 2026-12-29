---
description: "Tarefas executáveis para Voz dos Bairros VGA"
---

# Tasks: Voz dos Bairros VGA

**Input**: Artefatos de design em `specs/001-community-service-visibility/`

**Prerequisites**: `plan.md`, `spec.md`, `research.md`, `data-model.md`, `contracts/openapi.yaml`, `quickstart.md`

**Testes**: Incluídos porque a especificação e a constituição exigem Vitest para as regras de negócio. Os testes de cada história devem ser escritos e demonstrados falhando antes da implementação.

**Organização**: Tarefas agrupadas por história de usuário; tarefas de setup e fundação não recebem rótulo de história.

## Phase 1: Setup

**Objetivo**: Inicializar a aplicação Next.js TypeScript estrito e os recursos de desenvolvimento compartilhados.

- [X] T001 Inicializar o projeto Next.js App Router com TypeScript estrito, Tailwind CSS, scripts npm e dependências justificadas em `package.json`, `tsconfig.json` e `next.config.ts`.
- [X] T002 [P] Configurar Vitest e setup comum de testes em `vitest.config.ts` e `tests/setup.ts`.
- [X] T003 [P] Definir variáveis de ambiente documentadas e validação server-only em `.env.example` e `src/lib/env.ts`, sem incluir valores secretos.
- [X] T004 [P] Criar shell acessível e estilos mobile-first em `src/app/layout.tsx` e `src/app/globals.css`.

## Phase 2: Foundational

**Objetivo**: Preparar persistência, validação HTTP, catálogo compartilhado e controles anti-abuso que bloqueiam todas as histórias.

- [X] T005 Configurar cliente Drizzle/PostgreSQL server-only e geração de migrations em `src/infrastructure/db/client.ts` e `drizzle.config.ts`.
- [X] T006 [P] Definir schemas Drizzle de catálogo em `src/infrastructure/db/schema/catalog.ts` conforme [data-model.md](./data-model.md), aplicando as definições canônicas de `neighborhoods.id`, `neighborhoods.name`, `neighborhoods.zone`, `neighborhoods.active`, `neighborhoods.source_url`, `neighborhoods.verified_at`, `neighborhoods.created_at`, `neighborhoods.updated_at`, `service_categories.id`, `service_categories.slug`, `service_categories.name`, `service_categories.requires_protocol`, `service_categories.active`, `service_categories.created_at`, `service_categories.updated_at`, `service_contacts.id`, `service_contacts.category_id`, `service_contacts.provider_name`, `service_contacts.department_name`, `service_contacts.email`, `service_contacts.channel_type`, `service_contacts.channel_value`, `service_contacts.protocol_rule_version`, `service_contacts.protocol_pattern`, `service_contacts.source_url`, `service_contacts.verified_at` e `service_contacts.active`.
- [X] T007 [P] Definir schemas Drizzle de ocorrências, protocolos e participações em `src/infrastructure/db/schema/incidents.ts` conforme [data-model.md](./data-model.md), aplicando as definições canônicas de `incidents.id`, `incidents.neighborhood_id`, `incidents.category_id`, `incidents.street_name`, `incidents.street_name_normalized`, `incidents.description`, `incidents.status`, `incidents.affected_count`, `incidents.email_pressure_count`, `incidents.resolution_confirmations`, `incidents.created_at`, `incidents.resolved_at`, `protocols.id`, `protocols.incident_id`, `protocols.service_contact_id`, `protocols.protocol_number`, `protocols.protocol_number_normalized`, `protocols.validation_rule_version`, `protocols.created_at`, `incident_participations.id`, `incident_participations.incident_id`, `incident_participations.token_digest`, `incident_participations.digest_key_version`, `incident_participations.kind`, `incident_participations.created_at` e `incident_participations.expires_at`.
- [X] T008 [P] Definir schema Drizzle de eventos da ocorrência em `src/infrastructure/db/schema/events.ts` conforme [data-model.md](./data-model.md), aplicando as definições canônicas de `incident_events.id`, `incident_events.incident_id`, `incident_events.event_type`, `incident_events.occurred_at`, `incident_events.idempotency_key` e `incident_events.safe_metadata`.
- [X] T009 [P] Definir schema Drizzle de eventos de antiabuso em `src/infrastructure/db/schema/anti-abuse.ts` conforme [data-model.md](./data-model.md), aplicando as definições canônicas de `anti_abuse_events.id`, `anti_abuse_events.actor_hash`, `anti_abuse_events.scope_key`, `anti_abuse_events.incident_id`, `anti_abuse_events.occurred_at` e `anti_abuse_events.expires_at`.
- [X] T010 [P] Implementar respostas RFC 7807 e mapeamento de validação Zod em `src/lib/api/problem-details.ts` e `src/lib/api/validation.ts`: 400 somente para erros sintáticos/estruturais e formato de protocolo inválido; 422 para bloqueios semânticos de privacidade, sem ecoar o dado.
- [X] T011 [P] Implementar verificação server-side de `X-Turnstile-Token` em `src/infrastructure/anti-abuse/turnstile.ts` e exigir sua chamada em todos os Route Handlers POST; token ausente/inválido retorna 403 e indisponibilidade falha fechada.
- [X] T012 [P] Implementar derivação efêmera diária `actorHash` por HMAC-SHA256 e limitador transacional em `src/infrastructure/anti-abuse/ip-rate-limiter.ts`: 3 criações/24h, 5 protocolos/24h e idempotência única/24h por ator/incidente/ação; sem persistir IP bruto ou `dailySalt`, com consulta dos hashes de hoje e ontem e lock transacional para impedir race conditions.
- [X] T013 [P] Implementar geração, leitura, rotação e digest HMAC do cookie anônimo HttpOnly em `src/infrastructure/anti-abuse/participant-token.ts`.
- [X] T014 [P] Implementar verificação de origem e política de cookies para mutações same-origin em `src/lib/api/request-guard.ts`.
- [X] T015 [P] Gerar e revisar a migration inicial e criar fixture PostgreSQL para integração em `drizzle/migrations/` e `tests/integration/db-fixture.ts`.
- [X] T016 Criar seed idempotente de bairros, categorias e contatos funcionais verificados em `drizzle/seed.ts`, registrando proveniência e deixando nulos os canais sem fonte oficial.

**Checkpoint**: Schemas e migrations aplicados, ambiente validado e integrações compartilhadas prontas antes do trabalho de qualquer história.

## Phase 3: User Story 1 — Consultar problemas públicos sem login (Priority: P1, MVP)

**Objetivo**: Exibir dashboard público filtrável, KPIs/rankings, detalhes/histórico de rua e relatórios sem PII.

**Teste independente**: Com fixtures públicas, abrir `/`, filtrar por bairro/categoria/status/rua, abrir uma ocorrência e exportar resumo/CSV; verificar totais, médias e ausência de dados pessoais.

### Testes da User Story 1

- [X] T017 [P] [US1] Criar testes unitários Vitest de filtros, rankings, contagem total e por ocorrência de protocolos e média de horas por categoria em `tests/unit/dashboard/aggregate.test.ts`; criar testes de contrato em `tests/contract/public-api.test.ts` exigindo `protocolCount`, `rankings` e `averageResolutionHoursByCategory` em cada alias de dashboard.
- [X] T018 [P] [US1] Criar testes de contrato para catálogo, dashboard, detalhe, resumo textual e CSV sem PII, exigindo em CSV e texto os metadados Escopo, Data de emissão, Emissor institucional anônimo e Versão (incluindo os headers CSV e as quatro linhas iniciais do texto, na ordem definida em `plan.md`), além da equivalência de status/headers/corpos entre aliases `/api/...` e `/api/v1/...`, em `tests/contract/public-api.test.ts`.

### Implementação da User Story 1

- [X] T019 [P] [US1] Implementar agregações obrigatórias do dashboard em `src/application/dashboard/get-dashboard.ts` e `src/infrastructure/db/repositories/dashboard-repository.ts`, incluindo `protocolCount` total e por ocorrência, rankings de bairros/ruas por contagem decrescente de ocorrências ativas e `averageResolutionHoursByCategory` com `averageHours` nulo somente sem resolvidas; aplicar filtros idênticos nas rotas `/api/dashboard` e `/api/v1/dashboard` usando `incidents.status`, `incidents.created_at`, `incidents.resolved_at`, `incidents.street_name`, `neighborhoods.id`, `neighborhoods.name`, `service_categories.id`, `service_categories.name` e `protocols.protocol_number_normalized` de [data-model.md](./data-model.md).
- [X] T020 [P] [US1] Implementar geração de CSV e resumo textual sem campos pessoais em `src/application/reports/export-report.ts` e `src/application/reports/build-summary.ts`, incluindo Escopo, Data de emissão, Emissor institucional anônimo e Versão conforme o layout de metadados em `plan.md` e as definições canônicas de [data-model.md](./data-model.md): `incidents.street_name`, `incidents.status`, `incidents.created_at`, `incidents.resolved_at`, `incidents.affected_count`, `incidents.email_pressure_count`, `protocols.protocol_number`, `neighborhoods.name` e `service_categories.name`.
- [X] T021 [US1] Implementar GET de catálogo, dashboard, detalhe, resumo e exportação nas rotas canônicas `/api/...`; manter handlers equivalentes `/api/v1/...` por reexportação conforme o mapa em `plan.md`, incluindo `/api/dashboard`, `/api/v1/dashboard`, `/api/reports/export` e `/api/v1/reports/export`, em `src/app/api/` e `src/app/api/v1/`.
- [X] T022 [US1] Implementar dashboard, filtros, página pública de ocorrência/histórico e interface `/relatorios` mobile-first em `src/app/(public)/page.tsx`, `src/app/(public)/ocorrencia/[id]/page.tsx` e `src/app/(public)/relatorios/page.tsx`.

**Checkpoint**: Visitante anônimo consegue consultar e exportar informações públicas usando os dados e filtros da história.

## Phase 4: User Story 2 — Registrar e agrupar uma ocorrência (Priority: P1)

**Objetivo**: Permitir relato mobile-first, participação afetada, detecção transacional de duplicatas e vínculo básico de protocolo.

**Teste independente**: Criar relato, comparar rua com acentos/prefixos/caixa diferentes dentro de 12 horas, aderir a ocorrência existente, adicionar protocolo e verificar que duplicata ou dado privado inválido não é publicado.

### Testes da User Story 2

- [X] T023 [P] [US2] Criar testes unitários de normalização de rua e correspondência por bairro/categoria/status/janela em `tests/unit/incidents/normalize-street.test.ts` e `tests/unit/incidents/find-matches.test.ts`.
- [X] T024 [P] [US2] Criar testes PostgreSQL de concorrência na criação e testes de integração dos Route Handlers em `tests/integration/incidents/create-concurrency.test.ts`, `tests/integration/api/validation-status.test.ts`, `tests/integration/api/route-aliases.test.ts` e `tests/integration/anti-abuse/concurrent-actions.test.ts`: 400 para payload malformado/campos ausentes/tipos incorretos/protocolo fora do regex; 422 para privacidade sem persistência; comparar respostas dos dois prefixos; executar `Promise.all` para a mesma ação/IP garantindo idempotência e que concorrência não excede as quotas de 3 criações ou 5 protocolos/24h; testar Turnstile ausente/inválido em cada POST.
- [X] T025 [P] [US2] Criar testes unitários Vitest das regras Zod/domínio em `tests/unit/incidents/public-fields-validation.test.ts` e `tests/unit/anti-abuse/ip-rate-limiter.test.ts`, cobrindo número residencial, CPF/telefone/e-mail, marcadores de identificação pessoal, mensagem educativa sem eco, classificação 400/422, rotação de `dailySalt`, limites de 3/5 e idempotência por ação.

### Implementação da User Story 2

- [X] T026 [P] [US2] Implementar normalização de rua determinística para acentos, prefixos Rua/R., caixa e espaços em `src/domain/incidents/normalize-street.ts`.
- [X] T027 [P] [US2] Implementar validação de domínio e schemas Zod de entrada em `src/domain/incidents/validate-public-fields.ts` e `src/lib/validation/incidents.ts`: rejeitar imediatamente número residencial em `street_name` e padrões suspeitos de identificação pessoal em `description` com 422 educativo, sem fila, persistência, log ou eco do valor.
- [X] T028 [US2] Implementar repositório transacional de criação/deduplicação com advisory lock e reconsulta de candidatas em `src/infrastructure/db/transactions/incident-write-repository.ts`, aplicando as definições canônicas de [data-model.md](./data-model.md): `incidents.neighborhood_id`, `incidents.category_id`, `incidents.street_name`, `incidents.street_name_normalized`, `incidents.status` e `incidents.created_at`.
- [X] T029 [US2] Implementar casos de uso para encontrar candidatas, criar ocorrência e aderir como afetado em `src/application/incidents/find-matches.ts`, `src/application/incidents/create-incident.ts` e `src/application/incidents/join-incident.ts`, aplicando limite de criação e idempotência `AFFECTED` por `actorHash`/incidente em janela móvel de 24h.
- [X] T030 [P] [US2] Implementar vínculo inicial de protocolo com normalização e rejeição de duplicata no caso de uso `src/application/protocols/add-protocol.ts`, aplicando as definições canônicas de [data-model.md](./data-model.md): `protocols.incident_id`, `protocols.service_contact_id`, `protocols.protocol_number`, `protocols.protocol_number_normalized` e `protocols.created_at`.
- [X] T031 [US2] Implementar GET/POST de ocorrências, busca de correspondências, adesão e vínculo de protocolo nas rotas `/api/...` conforme [contracts/openapi.yaml](./contracts/openapi.yaml), reexportando os mesmos handlers para `/api/v1/...`; validar Turnstile server-side em cada POST em `src/app/api/` e `src/app/api/v1/`.
- [X] T032 [US2] Implementar fluxo de duas etapas para selecionar bairro/rua/categoria, aderir ou criar sem número residencial e informar protocolo opcional no cadastro em `src/app/(public)/nova-ocorrencia/page.tsx` e `src/components/incidents/incident-form.tsx`.

**Checkpoint**: Usuário relata ou adere sem duplicar ocorrências concorrentes; a primeira participação é contada sem identidade pública.

## Phase 5: User Story 3 — Vincular protocolos oficiais (Priority: P2)

**Objetivo**: Validar protocolos por regra canônica/versionada do prestador e apresentá-los na ocorrência e linha do tempo.

**Teste independente**: Associar protocolos válidos de contatos compatíveis, rejeitar formato ou prestador incompatível e confirmar que o mesmo número canônico não é inserido duas vezes.

### Testes da User Story 3

- [X] T033 [P] [US3] Criar testes unitários de regra canônica versionada, normalização, regex mínima `^[A-Z0-9-]{6,30}$` e incompatibilidade de prestador em `tests/unit/protocols/provider-rules.test.ts`.

### Implementação da User Story 3

- [X] T034 [P] [US3] Implementar avaliador puro que primeiro aplica `^[A-Z0-9-]{6,30}$` e depois a regra canônica do prestador em `src/domain/protocols/validate-protocol.ts`, consumindo `service_contacts.protocol_rule_version` e `service_contacts.protocol_pattern` conforme [data-model.md](./data-model.md).
- [X] T035 [US3] Integrar validação do contato pertencente à categoria ao caso de uso `src/application/protocols/add-protocol.ts`, registrando `protocols.validation_rule_version` conforme a definição canônica de [data-model.md](./data-model.md).
- [X] T036 [US3] Atualizar os Route Handlers de protocolo em ambos os prefixos para exigir Turnstile server-side, limitar a 5 protocolos/ator/24h e responder 400 para `protocol_number` fora de `^[A-Z0-9-]{6,30}$` ou 409 para duplicata, com `ProblemDetails`, em `src/app/api/` e `src/app/api/v1/`.
- [X] T037 [US3] Exibir números, quantidade e eventos de protocolos vinculados na página pública em `src/app/(public)/ocorrencia/[id]/protocols-panel.tsx`.
- [X] T038 [P] [US3] Adicionar ao seed somente regras canônicas de protocolos com fonte verificável e versão em `drizzle/seed.ts`.

**Checkpoint**: Vínculos são verificáveis por prestador, únicos por ocorrência e visíveis na linha do tempo pública.

## Phase 6: User Story 4 — Abrir cobrança por e-mail no dispositivo do usuário (Priority: P2)

**Objetivo**: Preparar cobrança neutra via mailto e cópia manual, registrando apenas a ação iniciada pelo usuário.

**Teste independente**: Confirmar `to`/`cc`, assunto/corpo UTF-8, aviso de iniciativa cidadã, fallback de cópia, limite seguro e incremento de pressão sem qualquer afirmação de envio/entrega.

### Testes da User Story 4

- [X] T039 [P] [US4] Criar testes Vitest do builder `mailto:` para acentos, percent-encoding, cabeçalhos, caracteres de controle e fallback acima do limite seguro em `tests/unit/email/mailto-builder.test.ts`.
- [X] T040 [P] [US4] Criar testes de integração de `email-pressure` para Turnstile obrigatório, idempotência `(actorHash, incidentId, actionType)` por 24h, uma única contagem em `Promise.all` concorrente e transição `OPEN` para `IN_COLLECTION`; validar que o acionamento observável termina em menos de 1 segundo e que o painel de fallback aparece imediatamente, inclusive sem cliente de e-mail nativo, com os botões de cópia efetivamente copiando destinatários e texto, em `tests/integration/incidents/email-action.test.ts`.

### Implementação da User Story 4

- [X] T041 [P] [US4] Implementar builder puro de URI `mailto:` UTF-8 com limite seguro e fallback sem truncamento em `src/domain/email/build-mailto.ts`.
- [X] T042 [P] [US4] Implementar assunto e corpo formal com bairro, rua, data/hora, duração, afetados, link e aviso independente em `src/domain/email/format-charge-message.ts`.
- [X] T043 [US4] Implementar caso de uso e transação de pressão de e-mail com idempotência `(actorHash, incidentId, EMAIL_PRESSURE)` de 24h e estado agregado, usando `incidents.status`, `incidents.email_pressure_count`, `incident_events.event_type`, `incident_events.occurred_at`, `incident_events.idempotency_key` e `anti_abuse_events.actor_hash`/`scope_key`/`expires_at` conforme [data-model.md](./data-model.md), em `src/application/incidents/start-email-action.ts` e `src/infrastructure/db/transactions/record-email-action.ts`.
- [X] T044 [US4] Implementar `POST /api/incidents/{incidentId}/email-pressure` com alias v1, validação server-side obrigatória de `X-Turnstile-Token` e respostas 403/409/429 conforme [contracts/openapi.yaml](./contracts/openapi.yaml), em `src/app/api/` e `src/app/api/v1/`.
- [X] T045 [US4] Implementar painel de cobrança com ação explícita, cópia independente de destinatários/corpo e feedback sem afirmar envio em `src/app/(public)/ocorrencia/[id]/email-panel.tsx`.
- [X] T046 [US4] Implementar compartilhamento do resumo público pelo WhatsApp usando texto sem PII em `src/app/(public)/ocorrencia/[id]/share-summary-button.tsx`.

**Checkpoint**: Cobrança e cópia são iniciadas pelo morador, editáveis no cliente externo e contabilizadas como ações, nunca como e-mails enviados.

## Phase 7: User Story 5 — Encerrar uma ocorrência de forma colaborativa (Priority: P3)

**Objetivo**: Contar confirmações anônimas distintas pelo token ativo e encerrar apenas ao atingir o limiar de 70%.

**Teste independente**: Repetir confirmação com o mesmo token não altera contadores; tokens distintos incrementam até o limiar, que define estado `RESOLVED` e uma única data de resolução.

### Testes da User Story 5

- [X] T047 [P] [US5] Criar testes unitários para quórum de 70%, denominador mínimo e repetição do mesmo token em `tests/unit/incidents/resolution-threshold.test.ts`.

### Implementação da User Story 5

- [X] T048 [US5] Implementar regra pura de elegibilidade e transição terminal para resolução em `src/domain/incidents/resolution-eligibility.ts`.
- [X] T049 [US5] Implementar confirmação transacional com idempotência `(actorHash, incidentId, RESOLVE_VOTE)` de 24h, proteção contra repetição e gravação única de `resolved_at`, aplicando `incident_participations.token_digest`, `incident_participations.kind`, `incidents.affected_count`, `incidents.resolution_confirmations`, `incidents.status`, `incidents.resolved_at` e `anti_abuse_events.actor_hash`/`scope_key`/`expires_at` de [data-model.md](./data-model.md), em `src/application/incidents/confirm-resolution.ts` e `src/infrastructure/db/transactions/confirm-resolution.ts`.
- [X] T050 [US5] Implementar `POST /api/incidents/{incidentId}/resolve-vote` com alias v1, validação server-side obrigatória de Turnstile, idempotência de 24h por ator/incidente/ação e `ProblemDetails` em `src/app/api/` e `src/app/api/v1/`.
- [X] T051 [US5] Implementar botão de confirmação, progresso de quórum e estado resolvido na página pública em `src/app/(public)/ocorrencia/[id]/resolution-panel.tsx`.

**Checkpoint**: Uma ocorrência só muda para `RESOLVED` quando a regra transacional de 70% é satisfeita.

## Phase 8: Polish & Cross-Cutting Concerns

**Objetivo**: Validar privacidade, retenção, acessibilidade, limites de custo e execução ponta a ponta.

- [X] T052 [P] Criar testes de retenção/expiração em `tests/unit/retention/resolved-records.test.ts`, cobrindo `incidents.resolved_at`, `incident_participations.expires_at` e `anti_abuse_events.expires_at` de [data-model.md](./data-model.md).
- [X] T053 Implementar comando idempotente de retenção para dados resolvidos e eventos antiabuso expirados em `src/infrastructure/db/retention/purge-expired-data.ts` e `scripts/purge-expired-data.ts`, aplicando `incidents.resolved_at`, `incident_participations.expires_at` e `anti_abuse_events.expires_at` conforme [data-model.md](./data-model.md).
- [X] T054 [P] Criar auditoria de regressão que rejeite PII em payloads públicos, relatórios e logs em `tests/contract/privacy-export.test.ts`.
- [X] T055 Revisar foco, teclado, leitores de tela, estados de carregamento e peso de JavaScript em `src/app/globals.css`, `src/app/(public)/page.tsx` e `src/components/`.
- [X] T056 Documentar operação best-effort, quotas free tier, rotação/segredos, verificação do catálogo e rotina de retenção em `specs/001-community-service-visibility/quickstart.md` e `.env.example`.
- [X] T057 Executar cenários do quickstart, suíte Vitest, typecheck e build; registrar comandos e resultados em `specs/001-community-service-visibility/quickstart.md`.

## Dependências e ordem de execução

### Dependências entre fases

- **Setup (Phase 1)**: T001 primeiro; T002–T004 podem avançar em paralelo após a inicialização.
- **Foundational (Phase 2)**: bloqueia todas as histórias. T006–T011 trabalham em arquivos distintos depois do setup; T012 depende de T005/T009, T013 de T007, T014 de T010, T015 das schemas T005–T009 e T016 de T015.
- **US1 (Phase 3) e US2 (Phase 4)**: ambas P1, independentes entre si após a fundação; US1 pode validar com fixtures mesmo antes de haver ocorrências criadas pela UI.
- **US3 (Phase 5)**: depende de US2 para o vínculo básico de protocolos e de US1 para exibição no detalhe.
- **US4 (Phase 6)**: depende de US1 (detalhe/summary) e US2 (ocorrências e estado); pode executar em paralelo com US3/US5 se cada equipe mantiver seus componentes e arquivos de API separados.
- **US5 (Phase 7)**: depende de US1 e US2 para a página de ocorrência e participação inicial; não depende de US3 nem US4.
- **Polish (Phase 8)**: depende das histórias selecionadas; valida o conjunto integrado antes de publicação.

### Oportunidades de paralelismo

- Após T001: T002, T003 e T004 usam arquivos distintos.
- Na fundação: T006, T007, T008, T009, T010 e T011 podem avançar em paralelo; depois T012/T013/T014 também são independentes entre si.
- US1: T017 e T018 podem ser escritos juntos; após os testes, T019 e T020 são independentes.
- US2: T023, T024 e T025 podem ser escritos juntos antes de T026–T032.
- US3: T034 e T038 usam domínio e seed em arquivos separados; T035 espera ambos.
- US4: T039 e T040 são paralelos; T041 e T042 podem ser implementados juntos antes de T043.
- US5: T047 é o único teste da história e precede T048–T051.
- Final: T052 e T054 podem avançar em paralelo, sem compartilhar arquivos.

### Exemplos por história

- **US1**: começar T017 + T018; depois paralelizar T019 (dashboard) com T020 (relatórios); integrar ambos em T021 e concluir UI em T022.
- **US2**: começar T023 + T024 + T025; depois paralelizar T026, T027 e T030; seguir para T028, então T029, e integrar vínculo/endpoints/UI em T031/T032.
- **US3**: escrever T033; executar T034 e T038 em paralelo; integrar regra no T035, contrato no T036 e UI no T037.
- **US4**: escrever T039 + T040; paralelizar T041 + T042; integrar persistência T043, endpoint T044 e componentes T045/T046.
- **US5**: escrever T047 antes de implementação; depois T048 → T049 → T050 → T051.

## Estratégia de implementação

### MVP

MVP recomendado: **User Story 1** — consulta pública, filtros, KPIs, detalhe/histórico e exportação — após completar Setup e Foundational. Validar com fixtures e catálogo verificado; não apresentar o MVP como alta disponibilidade garantida.

### Entrega incremental

1. Setup + Foundational.
2. US1 e US2 em paralelo; entregar leitura pública e registro/agrupamento como incrementos independentes.
3. US3, US4 e US5 conforme dependências acima; cada história preserva a testabilidade das anteriores.
4. Executar Phase 8 e somente então validar lançamento, quotas e catálogo oficial.

## Validação do formato

Todas as tarefas executáveis usam checkbox, ID sequencial `T001`–`T057`, marcador `[P]` somente quando aplicável, rótulo `[USn]` apenas nas fases de história e caminho de arquivo explícito.
