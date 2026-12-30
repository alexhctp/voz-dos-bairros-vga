# Data Model: Canal de Contato/Sugestões da Comunidade e Rodapé Institucional

**Feature**: `002-community-contact-footer`  
**Date**: 2026-12-30  
**Spec**: [spec.md](./spec.md)

## 1. Novas Entidades e Alterações no Esquema PostgreSQL (Drizzle)

### 1.1 Enum `feedback_category`

Enum fechado de categorias aceitas no formulário de contato/sugestões:

| Valor persistido | Rótulo na interface | Assunto padrão sugerido |
|---|---|---|
| `IMPROVEMENT` | Sugestão de melhoria | Sugestão de melhoria |
| `NEW_NEIGHBORHOOD_OR_SERVICE` | Novo bairro/serviço | Novo bairro ou categoria/serviço |
| `BUG_REPORT` | Reportar erro | Relato de erro na plataforma |
| `OTHER` | Outro | Contato geral |

### 1.2 Tabela `community_feedback` (uso estritamente interno/administrativo)

**Arquivo**: `src/infrastructure/db/schema/feedback.ts`

| Coluna | Tipo PostgreSQL | Restrições | Descrição / Regra LGPD |
|---|---|---|---|
| `id` | `uuid` | `PRIMARY KEY DEFAULT gen_random_uuid()` | Identificador único interno do feedback |
| `category` | `feedback_category` | `NOT NULL` | Assunto/categoria selecionada pelo morador |
| `message` | `text` | `NOT NULL` | Texto da sugestão (10 a 2.000 caracteres após trim; bloqueia CPF, número/endereço residencial e marcadores de endereço pessoal; permite citar canais institucionais de órgãos ao sugerir novos serviços) |
| `return_contact` | `text` | `NULL` | Contato opcional informado voluntariamente para retorno administrativo (máx. 160 caracteres; bloqueia CPF e número residencial; nunca exposto em rotas públicas ou logs) |
| `created_at` | `timestamptz` | `NOT NULL DEFAULT now()` | Instante de criação |
| `contact_expires_at` | `timestamptz` | `NULL` | Definido como `created_at + 180 dias` quando `return_contact IS NOT NULL`; após vencimento, `purgeExpiredData` limpa `return_contact = NULL` e `contact_expires_at = NULL` |
| `expires_at` | `timestamptz` | `NOT NULL` | Definido como `created_at + 365 dias`; após vencimento, `purgeExpiredData` remove o registro |

**Índices**:
- `community_feedback_created_at_idx` em `(created_at DESC)` — facilita leitura administrativa cronológica.
- `community_feedback_expires_at_idx` em `(expires_at)` — otimiza purga anual LGPD.
- `community_feedback_contact_expires_at_idx` em `(contact_expires_at)` — otimiza limpeza de `return_contact` em 180 dias.

**Isolamento de leitura**:
- Nenhuma query de `/api/catalog`, `/api/dashboard`, `/api/incidents`, `/api/reports/*` ou páginas públicas consulta `community_feedback`.
- Não existe endpoint HTTP `GET` para `community_feedback`.

### 1.3 Extensão do Enum `anti_abuse_scope`

**Arquivo**: `src/infrastructure/db/schema/anti-abuse.ts`

Adicionar o valor:
- `FEEDBACK_CREATE`

Utilizado na tabela existente `anti_abuse_events` com `incident_id = NULL`, `actor_hash = HMAC-SHA256(dailySalt, clientIp)` e `expires_at = occurred_at + 24h`, garantindo limite máximo de **3 envios de sugestão por janela móvel de 24 horas** por ator anônimo (com serialização transacional via `pg_advisory_xact_lock`).

## 2. Regras de Validação

### 2.1 Validação estrutural (HTTP `400 Bad Request` — RFC 7807 `ProblemDetails`)
- Payload deve ser JSON válido.
- `category`: obrigatório; deve pertencer a `IMPROVEMENT | NEW_NEIGHBORHOOD_OR_SERVICE | BUG_REPORT | OTHER`.
- `message`: obrigatória; string após `.trim()` com `10 <= length <= 2000`.
- `returnContact`: opcional (`string | null | undefined`); se fornecida após `.trim()`, deve ter `length <= 160` (string vazia é normalizada para `null`).

### 2.2 Validação semântica de privacidade (HTTP `422 Unprocessable Content` — RFC 7807 `ProblemDetails`)
- `message`: passa por `validateFeedbackMessage(message)` — rejeita CPF, número/complemento residencial e marcadores de endereço pessoal, permitindo citar e-mail/telefone institucional de órgãos públicos ao sugerir novos serviços.
- `returnContact` (quando não nulo): passa por `validateOptionalReturnContact(returnContact)` — rejeita padrões de CPF e número/complemento residencial (em cumprimento irrestrito ao Princípio I da Constituição).
- Em qualquer rejeição `422`, a resposta orienta a correção sem ecoar o valor bloqueado e sem gravar na tabela `community_feedback` nem consumir a cota diária em `anti_abuse_events`.

## 3. Ciclo de Vida e Retenção LGPD

```text
[Envio válido POST /api/feedback]
   ├── anti_abuse_events (FEEDBACK_CREATE) ──(24h)──► Excluído por purgeExpiredData
   └── community_feedback
         ├── return_contact (se preenchido) ──(180 dias)──► Redigido para NULL por purgeExpiredData
         └── registro completo              ──(365 dias)──► Excluído por purgeExpiredData
```

### Extensão do contrato `PersistenceStore` (`src/infrastructure/db/store.ts`)

- Novo método: `createFeedbackTx(input: CreateFeedbackTxInput): Promise<CreatedFeedbackDTO>`
  - `CreateFeedbackTxInput`: `{ category, message, returnContact: string | null, clientIp, now?, instance? }`
  - `CreatedFeedbackDTO`: `{ id: string, category: FeedbackCategory, createdAt: string }` (não retorna `returnContact` nem `actorHash`)
- Extensão de `PurgeExpiredResult`:
  - Mantém `deletedAntiAbuseEvents`, `deletedParticipations`, `minimizedIncidents`
  - Adiciona `redactedFeedbackContacts: number` e `deletedFeedback: number`

## 4. Metadados Públicos de Rodapé e Contato (Configuração Estática / Ambiente)

- `FOOTER_CREDIT_TEXT`: `"Voz dos Bairros VGA - Feito com IA, café e indignação"`
- `GITHUB_REPOSITORY_URL`: `https://github.com/alexhctp/voz-dos-bairros-vga` (configurável com fallback para o repositório oficial)
- `NEXT_PUBLIC_CONTACT_EMAIL`: variável pública opcional configurada pelos mantenedores; validada via sanitizador de e-mail (`null` se ausente ou inválida, nunca inventada).
