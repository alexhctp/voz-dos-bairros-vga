# Modelo de dados — Voz dos Bairros VGA

Banco: PostgreSQL (Supabase). IDs UUID; timestamps UTC; nomes e textos em UTF-8. A aplicação usa repositórios Drizzle e constraints no banco para integridade concorrente.

## Entidades

### `neighborhoods`

| Campo | Tipo/Regra |
|---|---|
| `id` | UUID, PK |
| `name` | texto obrigatório, nome público normalizado sem número residencial |
| `zone` | texto/enumerado opcional (Norte, Sul, Centro etc.) |
| `active` | booleano, padrão `true` |
| `source_url` | URL da fonte municipal/verificável |
| `verified_at` | instante da última verificação da fonte |
| `created_at`, `updated_at` | timestamps |

Nome deve ser único após normalização. A carga inicial só publica bairros com fonte verificável; não inferir limites ou nomes oficiais.

### `service_categories`

| Campo | Tipo/Regra |
|---|---|
| `id` | UUID, PK |
| `slug` | texto obrigatório, único e estável |
| `name` | texto obrigatório |
| `requires_protocol` | booleano |
| `active` | booleano |
| `created_at`, `updated_at` | timestamps |

Categorias iniciais incluem água, energia, iluminação pública, limpeza/lixo, vias, saúde e transporte. O catálogo pode abranger outras categorias municipais/privadas relevantes, sem representar serviço como oficial sem fonte.

### `service_contacts`

Representa fornecedor, órgão, departamento e canal de contato sem colocar um único par de e-mails na categoria.

| Campo | Tipo/Regra |
|---|---|
| `id` | UUID, PK |
| `category_id` | FK para `service_categories` |
| `provider_name` | texto obrigatório |
| `department_name` | texto opcional |
| `email` | texto opcional, só endereço institucional verificado |
| `channel_type`, `channel_value` | e-mail, telefone, URL ou canal de atendimento; valor opcional |
| `protocol_rule_version` | versão opcional da regra canônica do prestador |
| `protocol_pattern` | formato/validador opcional; não aceitar padrão sem fonte |
| `source_url`, `verified_at` | proveniência e data de verificação |
| `active` | booleano; preservar contatos descontinuados como inativos |

Índice por categoria e `active`. Não registrar dados de servidores individuais como contato genérico sem validação do canal institucional.

### `incidents`

| Campo | Tipo/Regra |
|---|---|
| `id` | UUID, PK |
| `neighborhood_id` | FK para `neighborhoods` |
| `category_id` | FK para `service_categories` |
| `street_name` | texto público sem número de residência |
| `street_name_normalized` | chave calculada pela regra versionada de normalização |
| `description` | texto simples de 10 a 1000 caracteres; validar privacidade antes de persistir |
| `status` | enum `OPEN`, `IN_COLLECTION`, `RESOLVED` |
| `affected_count` | contador agregado; incremento transacional por participação anônima |
| `email_pressure_count` | contador de ações de cobrança iniciadas, não de e-mails enviados |
| `resolution_confirmations` | contador agregado de confirmações válidas |
| `created_at`, `resolved_at` | timestamps; `resolved_at` nulo enquanto não resolvida |

Índices para filtros e deduplicação (`neighborhood_id`, `category_id`, `street_name_normalized`, `created_at`, `status`). Antes de criar, serializar a chave no PostgreSQL e verificar ocorrências `OPEN`/`IN_COLLECTION` na janela de 12 horas.

Descrição livre passa por validação semântica antes de qualquer persistência. No
MVP não há moderação humana assíncrona nem fila de revisão: padrões suspeitos de
identificação pessoal, inclusive número residencial, CPF, telefone, e-mail ou
nome próprio isolado após marcadores como “meu nome é”, “sou o/a” e “falar com”,
rejeitam imediatamente a requisição com HTTP 422 `ProblemDetails`. A mensagem
orienta reescrever o relato de forma impessoal, sem repetir o valor detectado.
O texto bloqueado não é persistido, registrado em log nem incluído em eventos.
O resumo público usa somente dados estruturados permitidos.

### `protocols`

| Campo | Tipo/Regra |
|---|---|
| `id` | UUID, PK |
| `incident_id` | FK para `incidents` |
| `service_contact_id` | FK para prestador/órgão que emitiu o protocolo |
| `protocol_number` | texto canônico em maiúsculas; deve corresponder a `^[A-Z0-9-]{6,30}$` antes da validação específica do prestador |
| `protocol_number_normalized` | valor normalizado para comparação única |
| `validation_rule_version` | versão da regra usada na validação |
| `created_at` | timestamp |

Constraint `UNIQUE (incident_id, protocol_number_normalized)` impede duplicação mesmo com diferenças de caixa/espaços normalizadas. Regra deve corresponder ao contato/provedor da categoria.

### `incident_participations`

| Campo | Tipo/Regra |
|---|---|
| `id` | UUID, PK |
| `incident_id` | FK para `incidents` |
| `token_digest` | HMAC do token anônimo rotativo; token bruto nunca persistido |
| `digest_key_version` | versão da chave HMAC |
| `kind` | `AFFECTED` ou `RESOLUTION` |
| `created_at`, `expires_at` | controle de retenção/expiração |

Constraint única `(incident_id, token_digest, kind)`. O token é aleatório, rotativo e não equivale a uma identidade verificada; a regra impede repetição pelo mesmo token ativo, não prova que cada token represente uma pessoa distinta. A retenção/digest também deve ser tratada como dado pseudonimizado.

### `incident_events`

| Campo | Tipo/Regra |
|---|---|
| `id` | UUID, PK |
| `incident_id` | FK para `incidents` |
| `event_type` | criação, participação, protocolo adicionado, cobrança iniciada, confirmação ou resolução |
| `occurred_at` | timestamp |
| `idempotency_key` | opcional, único por ocorrência para evitar incremento duplicado em retry |
| `safe_metadata` | JSON allowlistado, sem IP, token bruto ou PII |

Eventos produzem linha do tempo pública. `EMAIL_ACTION_STARTED` registra apenas uma ação explícita e pode incrementar `email_pressure_count`; nunca representa envio, entrega ou leitura.

### `anti_abuse_events`

| Campo | Tipo/Regra |
|---|---|
| `id` | UUID, PK |
| `actor_hash` | HMAC-SHA256 efêmero; nunca armazenar IP bruto |
| `scope_key` | `INCIDENT_CREATE`, `PROTOCOL_CREATE`, `AFFECTED`, `EMAIL_PRESSURE` ou `RESOLVE_VOTE` |
| `incident_id` | FK opcional; obrigatório para ações de engajamento |
| `occurred_at` | instante UTC usado para contar a janela móvel |
| `expires_at` | `occurred_at + 24 horas`; apagar registro expirado |

`actorHash = HMAC-SHA256(key=dailySalt, message=clientIp)`. O `dailySalt` é
derivado em memória de segredo server-only e da data local em
`America/Sao_Paulo`; rotaciona às 00:00 e nunca é persistido em tabela permanente.
O banco armazena somente `actor_hash`, escopo e timestamps, sem IP bruto, salt ou
material de derivação. Para verificar janela móvel ou idempotência através da
virada de dia, o servidor rederiva em memória os hashes da data atual e anterior.

Limites em janela móvel de 24 horas: até 3 `INCIDENT_CREATE` e 5
`PROTOCOL_CREATE` por ator. `AFFECTED`, `EMAIL_PRESSURE` e `RESOLVE_VOTE` permitem
uma ação por `(actor_hash, incident_id, scope_key)` a cada 24 horas. A consulta
e inclusão do evento são atômicas sob lock transacional; excesso de quota retorna
429 e repetição de engajamento retorna 409, sem alterar agregados.

## Relações e consistência

- Um bairro e uma categoria têm muitas ocorrências.
- Uma categoria tem vários contatos de fornecedores/departamentos.
- Uma ocorrência tem muitos protocolos, participações e eventos.
- Protocolo duplicado é bloqueado por constraint, não somente por validação de UI.
- Agregados são alterados na mesma transação que registra participação/evento correspondente.
- Criação concorrente de incidente usa advisory lock transacional pela chave canônica e reconsulta a janela de 12 horas.

## Transições de estado

| De | Para | Regra |
|---|---|---|
| `OPEN` | `IN_COLLECTION` | Primeira ação válida de cobrança iniciada pelo usuário. |
| `OPEN` | `RESOLVED` | Confirmações válidas satisfazem `resolution_confirmations * 100 >= affected_count * 70`. |
| `IN_COLLECTION` | `RESOLVED` | Mesma regra de 70%; `resolved_at` definido uma única vez. |
| `RESOLVED` | — | Estado terminal no escopo inicial; reabertura requer mudança futura de requisito. |

Participante inicial é contado como afetado. `affected_count` deve ser pelo menos 1 antes de avaliar o quórum. Duração de indisponibilidade é `resolved_at - created_at`; médias excluem ocorrências não resolvidas.

## Retenção e exportação

Ocorrências ativas permanecem enquanto necessárias ao acompanhamento. Até 2 anos após resolução, conservar somente campos necessários; depois anonimizar ou excluir conteúdo/digests dispensáveis conforme política LGPD. Exportações contêm bairro, rua sem número, categoria, estado, datas, agregados e protocolos/canais permitidos; nunca token, IP, descrição que revele dados pessoais ou dados identificadores de morador.
