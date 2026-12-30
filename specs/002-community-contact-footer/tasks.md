---

description: "Actionable dependency-ordered task list for Canal de Contato/Sugestões da Comunidade e Rodapé Institucional"
---

# Tasks: Canal de Contato/Sugestões da Comunidade e Rodapé Institucional

**Input**: Design documents from `/specs/002-community-contact-footer/`

**Prerequisites**: `plan.md` (required), `spec.md` (required for user stories), `research.md`, `data-model.md`, `contracts/openapi.yaml`, `quickstart.md`

**Tests**: Incluídos conforme Constituição v3.1.1 (Princípio V — testes de contrato de persistência; Princípio VI — testes unitários obrigatórios para todas as regras de negócio; Princípio VII — validação HTTP `400`/`422`/`403`/`429` em `ProblemDetails`).

**Organization**: Tasks are grouped by user story to enable independent implementation and testing of each story.

## Format: `[ID] [P?] [Story] Description`

- **[P]**: Can run in parallel (different files, no dependencies)
- **[Story]**: Which user story this task belongs to (`US1`, `US2`, `US3`)
- Include exact file paths in descriptions

## Path Conventions

- **Single project (Next.js App Router modular)**: `src/`, `drizzle/`, `tests/` at repository root.

---

## Phase 1: Setup (Shared Configuration)

**Purpose**: Configurar variáveis públicas opcionais e metadados institucionais compartilhados pelas histórias de usuário.

- [X] T001 Documentar `NEXT_PUBLIC_CONTACT_EMAIL` e `NEXT_PUBLIC_GITHUB_REPO_URL` em `.env.example` conforme `data-model.md` (`Metadados Públicos de Rodapé e Contato`)
- [X] T002 Estender `src/lib/env.ts` com validação opcional de `NEXT_PUBLIC_CONTACT_EMAIL` e exportar `FOOTER_CREDIT_TEXT`, `getPublicGithubRepoUrl()` e `getPublicContactEmail()` conforme `data-model.md` (§4 — `FOOTER_CREDIT_TEXT`, `GITHUB_REPOSITORY_URL`, `NEXT_PUBLIC_CONTACT_EMAIL`)

---

## Phase 2: Foundational (Blocking Prerequisites)

**Purpose**: Esquema de banco de dados, cota anti-abuso `FEEDBACK_CREATE` e extensão da abstração trocável `PersistenceStore` (PostgreSQL e memória).

**⚠️ CRITICAL**: As tarefas de persistência de US2 dependem desta fase; US1 pode iniciar imediatamente após Phase 1, e US2/US3 após esta fase.

- [X] T003 [P] Criar enum `feedback_category` e tabela `community_feedback` com índices em `src/infrastructure/db/schema/feedback.ts` (`community_feedback.id`, `community_feedback.category`, `community_feedback.message`, `community_feedback.return_contact`, `community_feedback.created_at`, `community_feedback.contact_expires_at`, `community_feedback.expires_at` conforme `data-model.md` §1.1–1.2) e exportar em `src/infrastructure/db/schema/index.ts`
- [X] T004 [P] Adicionar `FEEDBACK_CREATE` ao `antiAbuseScopeEnum` em `src/infrastructure/db/schema/anti-abuse.ts` e configurar cota `FEEDBACK_CREATE: 3` com mensagem específica em `src/infrastructure/anti-abuse/ip-rate-limiter.ts` (`anti_abuse_events.scope_key`, `anti_abuse_events.actor_hash`, `anti_abuse_events.incident_id`, `anti_abuse_events.expires_at` conforme `data-model.md` §1.3)
- [X] T005 Gerar migration incremental Drizzle em `drizzle/migrations/` via `npm run db:generate` refletindo `feedback_category`, `community_feedback` e `anti_abuse_scope += FEEDBACK_CREATE` (depende de T003 e T004)
- [X] T006 Estender `PersistenceStore`, `CreateFeedbackTxInput`, `CreatedFeedbackDTO` e `PurgeExpiredResult` em `src/infrastructure/db/store.ts` e declarar constantes de retenção LGPD (`180` dias para `community_feedback.contact_expires_at` e `365` dias para `community_feedback.expires_at` conforme `data-model.md` §3) em `src/infrastructure/db/retention/purge-expired-data.ts` (depende de T003 e T004)
- [X] T007 [P] Implementar `createFeedbackTx` e purga LGPD (`community_feedback.return_contact`, `community_feedback.contact_expires_at`, `community_feedback.expires_at` conforme `data-model.md` §3) em `src/infrastructure/db/memory-store.ts` (depende de T006)
- [X] T008 [P] Implementar `createFeedbackTx` transacional (com `enforceQuotaInTransaction` para `FEEDBACK_CREATE`) e purga LGPD (`community_feedback.return_contact`, `community_feedback.contact_expires_at`, `community_feedback.expires_at` conforme `data-model.md` §3) em `src/infrastructure/db/postgres-store.ts` (depende de T006)

**Checkpoint**: Fundação pronta — persistência trocável, migration e cota diária `FEEDBACK_CREATE` disponíveis.

---

## Phase 3: User Story 1 - Visualizar rodapé institucional global com crédito e acesso ao GitHub (Priority: P1) 🎯 MVP

**Goal**: Exibir em todas as páginas públicas um rodapé institucional global mobile-first com o texto exato `"Voz dos Bairros VGA - Feito com IA, café e indignação"`, aviso constitucional de iniciativa cidadã independente, link seguro e acessível para o GitHub e link rápido para `/contato`, além do item `"Contato"` no menu principal.

**Independent Test**: Acessar qualquer página pública (`/`, `/nova-ocorrencia`, `/relatorios`, `/contato`) em telas de `320px` e desktop, confirmar o texto exato de crédito, os avisos constitucionais (independência, LGPD e best-effort), o link do GitHub abrindo em nova aba com `rel="noopener noreferrer"` e texto acessível, e a navegação direta para `/contato` pelo menu e pelo rodapé sem rolagem horizontal.

### Tests for User Story 1

- [X] T009 [P] [US1] Criar testes unitários do rodapé institucional (texto exato de crédito, aviso de independência cidadã, link GitHub com `target="_blank"` e `rel="noopener noreferrer"`, acessibilidade para leitores de tela e link `/contato`) em `tests/unit/site-footer.test.ts`

### Implementation for User Story 1

- [X] T010 [P] [US1] Criar Server Component mobile-first `SiteFooter` em `src/components/layout/site-footer.tsx` exibindo `FOOTER_CREDIT_TEXT`, avisos constitucionais (iniciativa independente, LGPD, best-effort), link acessível para o GitHub com ícone SVG inline (`GITHUB_REPOSITORY_URL` conforme `data-model.md` §4) e link rápido para `/contato` (depende de T002)
- [X] T011 [US1] Atualizar `src/app/layout.tsx` para incluir o link `"Contato"` (`/contato`) no `<nav aria-label="Principal">` e substituir o `<footer>` inline por `<SiteFooter />` (depende de T010)

**Checkpoint**: User Story 1 funcional e validável independentemente em todas as páginas públicas.

---

## Phase 4: User Story 2 - Enviar sugestão ou relato da plataforma pelo formulário comunitário (Priority: P1)

**Goal**: Disponibilizar em `/contato` o formulário comunitário direto com Assunto/Categoria, Mensagem obrigatória e Contato opcional para retorno, protegido por `X-Turnstile-Token`, rate limit de 3 envios/24h por `actorHash`, validação estrutural (`400`) e privacidade semântica LGPD focada (`422`), persistindo em `community_feedback` sem qualquer exposição pública.

**Independent Test**: Submeter sugestões válidas em `/contato` e via `POST /api/feedback` e `POST /api/v1/feedback` verificando `201`, rejeição `400` para payload/tamanhos inválidos, bloqueio `422` para CPF e endereço residencial (sem ecoar o dado bloqueado) enquanto aceita citação a canais institucionais de órgãos, bloqueio `403` sem Turnstile, limite `429` na 4ª tentativa/24h, `405` em `GET /api/feedback` e ausência total de sugestões/contatos em `/api/dashboard`, `/api/incidents` e `/api/reports/*`.

### Tests for User Story 2

- [X] T012 [P] [US2] Criar testes unitários de validação de categorias e privacidade semântica LGPD (`validateFeedbackMessage` bloqueando CPF e endereço residencial mas permitindo e-mail/telefone institucional de órgão; `validateOptionalReturnContact` aceitando contato curto flexível e bloqueando CPF e endereço residencial) em `tests/unit/validate-feedback.test.ts`
- [X] T013 [P] [US2] Estender `tests/unit/ip-rate-limiter.test.ts` com testes unitários da cota `FEEDBACK_CREATE` (3 envios por janela móvel de 24h e erro `429 ProblemDetails` na 4ª tentativa)
- [X] T014 [P] [US2] Criar testes de contrato HTTP de `POST /api/feedback` e alias `POST /api/v1/feedback` (`201`, `400`, `403`, `422`, `429`, `405` em `GET`, não exposição de `returnContact` e paridade entre rotas) em `tests/contract/feedback-api.test.ts`
- [X] T015 [P] [US2] Estender `tests/integration/retention-and-privacy-audit.test.ts` para validar redação de `community_feedback.return_contact` após 180 dias, exclusão de `community_feedback` após 365 dias e ausência de sugestões/contatos nas rotas públicas (`/api/dashboard`, `/api/incidents`, `/api/reports/export`, `/api/reports/summary`)

### Implementation for User Story 2

- [X] T016 [P] [US2] Implementar `FEEDBACK_CATEGORIES`, `validateFeedbackMessage` e `validateOptionalReturnContact` em `src/domain/feedback/validate-feedback.ts` aplicando as regras semânticas de `community_feedback.category`, `community_feedback.message` e `community_feedback.return_contact` conforme `data-model.md` §1.1 e §2.2
- [X] T017 [P] [US2] Criar schema Zod `createFeedbackRequestSchema` em `src/lib/validation/feedback.ts` aplicando as restrições estruturais de `community_feedback.category`, `community_feedback.message` e `community_feedback.return_contact` conforme `data-model.md` §2.1 e `contracts/openapi.yaml`
- [X] T018 [US2] Implementar caso de uso `submitFeedbackUseCase` em `src/application/feedback/submit-feedback.ts` integrando validação semântica (`422 ProblemDetails` sem ecoar dado bloqueado) e `PersistenceStore.createFeedbackTx` (depende de T007, T008 e T016)
- [X] T019 [US2] Implementar handler `POST` em `src/app/api/feedback/route.ts` com `verifySameOriginMutation`, `requireTurnstile`, `parseJsonBody`, `submitFeedbackUseCase` e resposta `201` com `Cache-Control: no-store` (sem handler `GET`) conforme `contracts/openapi.yaml` (depende de T017 e T018)
- [X] T020 [P] [US2] Criar alias versionado em `src/app/api/v1/feedback/route.ts` reexportando `POST` de `src/app/api/feedback/route.ts` conforme `contracts/openapi.yaml` (depende de T019)
- [X] T021 [US2] Criar componente cliente mobile-first `ContactFeedbackForm` em `src/components/feedback/contact-feedback-form.tsx` com seleção de categoria, contador de caracteres da mensagem, campo de contato opcional com aviso explícito de sigilo/LGPD, aviso visível contra CPF/endereço residencial/dados sensíveis, `TurnstileField` com `resetSignal`, exibição de erros `ProblemDetails` e confirmação acessível (depende de T016 e T019)
- [X] T022 [US2] Criar página dedicada `/contato` em `src/app/(public)/contato/page.tsx` com orientação de finalidade, atalho amigável para `/nova-ocorrencia`, aviso de que não é canal de emergência nem da Prefeitura e renderização de `<ContactFeedbackForm />` (depende de T021)

**Checkpoint**: User Stories 1 e 2 funcionam e podem ser validadas de forma independente.

---

## Phase 5: User Story 3 - Entrar em contato por e-mail direto iniciado pelo morador (Priority: P2)

**Goal**: Oferecer em `/contato` o bloco de envio por e-mail direto exibindo o endereço oficial configurável (`NEXT_PUBLIC_CONTACT_EMAIL`), botão `mailto:` pré-preenchido e editável, e botão `"Copiar e-mail"` com 1 clique e feedback acessível, degradando de forma transparente quando o e-mail não estiver configurado.

**Independent Test**: Acessar `/contato` com `NEXT_PUBLIC_CONTACT_EMAIL` definida verificando exibição do endereço selecionável, link `mailto:` pré-preenchido e botão `"Copiar e-mail"` com confirmação acessível sem afirmar envio automático; testar também sem `NEXT_PUBLIC_CONTACT_EMAIL` confirmando fallback seguro sem endereço inventado.

### Tests for User Story 3

- [X] T023 [P] [US3] Criar testes unitários de `buildFeedbackMailto` (geração de `mailto:` RFC 6068 com destinatário/assunto/corpo sanitizados e degradação graciosa para `available: false` quando `NEXT_PUBLIC_CONTACT_EMAIL` estiver ausente ou inválida) em `tests/unit/build-feedback-mailto.test.ts`

### Implementation for User Story 3

- [X] T024 [P] [US3] Implementar `buildFeedbackMailto` em `src/domain/email/build-feedback-mailto.ts` reutilizando `buildMailtoUri` (`src/domain/email/build-mailto.ts`) para `NEXT_PUBLIC_CONTACT_EMAIL` conforme `data-model.md` §4 (depende de T002)
- [X] T025 [US3] Criar componente cliente mobile-first `DirectEmailCard` em `src/components/feedback/direct-email-card.tsx` exibindo endereço oficial selecionável, botão `mailto:` pré-preenchido, botão `"Copiar e-mail"` com 1 clique (`navigator.clipboard.writeText` + status acessível `role="status"`), aviso de que a plataforma não envia e-mails automaticamente e fallback seguro quando indisponível (depende de T024)
- [X] T026 [US3] Integrar `<DirectEmailCard />` em `src/app/(public)/contato/page.tsx` passando `getPublicContactEmail()` e `getPublicGithubRepoUrl()` ao lado de `<ContactFeedbackForm />` (depende de T022 e T025)

**Checkpoint**: Todas as 3 histórias de usuário (rodapé global, formulário comunitário e e-mail direto) completas e testáveis independentemente.

---

## Phase 6: Polish & Cross-Cutting Concerns

**Purpose**: Documentação, validação automatizada completa e preparação para publicação.

- [X] T027 [P] Atualizar `README.md` documentando a rota `/contato`, `POST /api/feedback`, a variável opcional `NEXT_PUBLIC_CONTACT_EMAIL` e a retenção LGPD de sugestões/contatos
- [X] T028 Executar suíte completa de validação (`npm test`, `npm run typecheck`, `npm run build`) e conferir todos os cenários de `specs/002-community-contact-footer/quickstart.md`
- [X] T029 Aplicar migration incremental no banco Supabase (`npm run db:migrate`) e validar publicação de produção na Vercel (`/`, `/contato`, `POST /api/feedback` e rodapé global) quando autorizado pelo mantenedor

---

## Dependencies & Execution Order

### Phase Dependencies

- **Setup (Phase 1)**: Sem dependências — inicia imediatamente (`T001` → `T002`).
- **Foundational (Phase 2)**: Depende de Phase 1 para o fluxo geral; `T003` e `T004` rodam em paralelo, seguidos por `T005` e `T006`, e então `T007` e `T008` em paralelo. Bloqueia US2.
- **User Story 1 (Phase 3 — P1 🎯 MVP)**: Depende apenas de `T002` (Phase 1) — pode ser entregue imediatamente sem aguardar a migration de banco.
- **User Story 2 (Phase 4 — P1)**: Depende da conclusão de Phase 2 (`T003`–`T008`).
- **User Story 3 (Phase 5 — P2)**: `T023`, `T024` e `T025` dependem apenas de `T002`; a integração `T026` depende de `T022` e `T025`.
- **Polish (Phase 6)**: Depende da conclusão das fases US1, US2 e US3.

### User Story Dependencies

- **US1 (P1)**: Independente — entrega o rodapé institucional global e o link de navegação.
- **US2 (P1)**: Independente de US1 no backend; complementa o destino `/contato` linkado por US1.
- **US3 (P2)**: Independente na lógica de domínio (`buildFeedbackMailto`) e no card de UI; compõe a segunda opção da página `/contato` de US2.

### Parallel Opportunities

- **Phase 2**: `T003` (schema feedback) || `T004` (enum + cota rate limiter); depois `T007` (`memory-store.ts`) || `T008` (`postgres-store.ts`).
- **US1**: `T009` (testes do rodapé) || `T010` (`SiteFooter`).
- **US2**: `T012` || `T013` || `T014` || `T015` (todos os testes) e `T016` (domínio) || `T017` (schema Zod).
- **US3**: `T023` (testes unitários) || `T024` (`buildFeedbackMailto`).

---

## Parallel Example: User Story 2

```text
# Rodar em paralelo a camada de testes e validação de domínio/entrada de US2:
- T012 [P] [US2] tests/unit/validate-feedback.test.ts
- T013 [P] [US2] tests/unit/ip-rate-limiter.test.ts
- T014 [P] [US2] tests/contract/feedback-api.test.ts
- T015 [P] [US2] tests/integration/retention-and-privacy-audit.test.ts
- T016 [P] [US2] src/domain/feedback/validate-feedback.ts
- T017 [P] [US2] src/lib/validation/feedback.ts
```

---

## Implementation Strategy

### MVP First (User Story 1 Only)

1. Concluir Phase 1 (`T001`–`T002`).
2. Concluir Phase 3 (`T009`–`T011`) — rodapé institucional global com crédito exato e link GitHub já pronto e testado.
3. Avançar imediatamente para US2 (`T003`–`T008` + `T012`–`T022`) e US3 (`T023`–`T026`) para entregar `/contato` completo com formulário protegido e e-mail direto antes do deploy.

### Incremental Delivery

1. **Setup + Foundational** → Schema Drizzle, migration, rate limit `FEEDBACK_CREATE` e `PersistenceStore` prontos.
2. **US1** → Rodapé global + navegação atualizados e validados.
3. **US2** → Formulário `/contato`, `POST /api/feedback` + `/api/v1/feedback`, Turnstile, `400`/`422`/`403`/`429` e purga LGPD validados.
4. **US3** → Card de e-mail direto com `mailto:` + botão `"Copiar e-mail"` em 1 clique + fallback seguro.
5. **Polish** → `README.md`, `npm test`, `npm run typecheck`, `npm run build` e validação final.

---

## Notes

- `[P]` indica tarefas em arquivos distintos sem dependência direta entre si.
- Todas as tarefas seguem a Constituição v3.1.1 (zero dependências novas; sem envio automático de e-mail; sem coleta/log de CPF ou endereço residencial; persistência trocável; `ProblemDetails` RFC 7807).
- Commits devem seguir o Princípio IX (`tipo(escopo): descrição #<identificador>`).
