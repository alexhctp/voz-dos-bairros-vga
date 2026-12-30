# Research & Technical Decisions: Canal de Contato/Sugestões da Comunidade e Rodapé Institucional

**Feature**: `002-community-contact-footer`  
**Date**: 2026-12-30  
**Spec**: [spec.md](./spec.md)

## Decision 1: Persistência isolada para sugestões internas com provider trocável

- **Decision**: Adicionar a tabela `community_feedback` no esquema Drizzle (`src/infrastructure/db/schema/feedback.ts`), estender a interface `PersistenceStore` (`src/infrastructure/db/store.ts`) com `createFeedbackTx` e atualizar `purgeExpiredData`, implementando ambos os providers (`createPostgresStore` e `createInMemoryStore`).
- **Rationale**: Preserva integralmente o Princípio V (persistência com provider trocável), mantém paridade entre testes em memória e PostgreSQL/Supabase real, e garante isolamento total das sugestões internas em relação às consultas de dashboard, ocorrências e relatórios públicos (zero endpoints `GET` públicos para `community_feedback`).
- **Alternatives considered**:
  - Salvar sugestões em tabela genérica de eventos (`incident_events`): rejeitado porque acopla feedback da plataforma a ocorrências de bairros e aumenta o risco de vazamento em queries públicas.
  - Usar serviço externo de formulário (Formspree/Tally/Google Forms): rejeitado porque introduz dependência de terceiros fora do controle LGPD da plataforma, quebra o princípio de zero dependências extras e não integra com o rate limiting e bloqueio semântico próprios.

## Decision 2: Reaproveitamento da infraestrutura de anti-abuso (`X-Turnstile-Token` + `actorHash`)

- **Decision**: Estender o enum PostgreSQL `anti_abuse_scope` com o valor `'FEEDBACK_CREATE'` e adicionar `FEEDBACK_CREATE: 3` em `RATE_LIMIT_QUOTAS` (`src/infrastructure/anti-abuse/ip-rate-limiter.ts`), reutilizando `enforceQuotaInTransaction` (com `pg_advisory_xact_lock` e janela móvel de 24h na virada `America/Sao_Paulo`) e `requireTurnstile` (`X-Turnstile-Token`, fail-closed com HTTP `403`).
- **Rationale**: Reaproveita um mecanismo já auditado, transacional, resistente a concorrência (`Promise.all`) e compatível com LGPD (nenhum IP em texto puro armazenado; `dailySalt` efêmero apenas em memória).
- **Alternatives considered**:
  - Criar tabela separada de rate limit para contato: rejeitado por duplicar lógica transacional e rotina de purga de `anti_abuse_events`.
  - Limitar apenas em memória no servidor: rejeitado porque funções serverless da Vercel são stateless e não compartilham memória entre instâncias.

## Decision 3: Validação de privacidade (400 vs. 422) com campo opcional de retorno sob LGPD

- **Decision**:
  - Validar estrutura/tamanhos com Zod (`POST /api/feedback` e alias `/api/v1/feedback`): assunto obrigatório dentro do enum fechado, `message` obrigatória entre 10 e 2.000 caracteres, `returnContact` opcional até 160 caracteres → erros retornam `400 Bad Request` (`ProblemDetails`).
  - Validar privacidade semântica em `src/domain/feedback/validate-feedback.ts`:
    - `message`: aplica validação semântica focada em dados sensíveis proibidos (bloqueia CPF, número/endereço residencial e marcadores de endereço pessoal) → `422 Unprocessable Content` (`ProblemDetails`, mensagem educativa sem ecoar o valor bloqueado), permitindo citar telefone ou e-mail institucional de órgãos ao sugerir novos serviços (já que a sugestão é estritamente interna e nunca exibida publicamente).
    - `returnContact` (quando informado): bloqueia explicitamente padrões de CPF e número de residência (em obediência estrita ao Princípio I da Constituição: *"Número de casa e CPF NÃO DEVEM ser coletados, solicitados, armazenados, exportados ou registrados em logs"*), permitindo voluntariamente um meio de contato (e-mail, telefone ou perfil social) para retorno administrativo, com consentimento explícito na interface e retenção limitada de 180 dias.
- **Rationale**: Atende simultaneamente o pedido funcional do campo opcional de retorno e a proibição absoluta de CPF e endereço residencial na Constituição (Princípios I e VII), sem registrar `returnContact` em logs e sem retorná-lo em nenhuma resposta pública.
- **Alternatives considered**:
  - Aplicar bloqueio de e-mail/telefone no campo `returnContact`: rejeitado porque inviabilizaria o próprio objetivo do campo opcional de retorno.
  - Não validar `returnContact` contra CPF/endereço residencial: rejeitado porque violaria o Princípio I da Constituição.

## Decision 4: E-mail direto oficial configurável via ambiente + `mailto:` + cópia em 1 clique

- **Decision**: Adicionar variável pública opcional `NEXT_PUBLIC_CONTACT_EMAIL` em `src/lib/env.ts` e `.env.example`, validada pelo sanitizador RFC 6068 já existente (`buildMailtoUri` em `src/domain/email/build-mailto.ts`). Exibir o endereço oficial, botão de abrir cliente de e-mail pré-preenchido (`mailto:`) e botão `"Copiar e-mail"` com 1 clique (`navigator.clipboard.writeText` com fallback seguro). Quando `NEXT_PUBLIC_CONTACT_EMAIL` não estiver configurada, degradar o card de e-mail de forma transparente sem exibir endereço fictício.
- **Rationale**: Cumpre o Princípio XI (ação de e-mail iniciada pelo usuário, nunca enviada automaticamente nem afirmando entrega) e o Princípio I/X (nunca inventar endereço institucional não verificado no código-fonte).
- **Alternatives considered**:
  - Hardcodar um e-mail fictício no código: rejeitado por violar as regras de proveniência/verificação do projeto e poder redirecionar mensagens de moradores para um endereço inexistente.

## Decision 5: Rodapé global em Server Component leve com acessibilidade e zero JS extra

- **Decision**: Extrair um componente dedicado `src/components/layout/site-footer.tsx` (Server Component puro, sem `"use client"`) renderizado em `src/app/layout.tsx`, exibindo:
  - o texto exato `"Voz dos Bairros VGA - Feito com IA, café e indignação"`;
  - o aviso constitucional de iniciativa cidadã independente (sem vínculo com a Prefeitura ou concessionárias), o lembrete LGPD e o aviso best-effort;
  - link clicável para o GitHub (`https://github.com/alexhctp/voz-dos-bairros-vga`) com `target="_blank" rel="noopener noreferrer"`, ícone SVG inline leve (`aria-hidden="true"`) e indicação acessível para leitores de tela (`"(abre em nova aba)"`);
  - link rápido para `/contato` (`Contato e sugestões`).
  Adicionar também o item `Contato` no menu `<nav aria-label="Principal">` em `src/app/layout.tsx`.
- **Rationale**: Mantém o orçamento mínimo de JavaScript nas páginas públicas (`/` e `/relatorios` continuam Server Components puros sem impacto de bundle client-side), cumpre Princípio IV (mobile-first, 320 px sem rolagem horizontal, alvos de toque >= 44–48 px) e garante presença uniforme em 100% das páginas.
- **Alternatives considered**:
  - Usar biblioteca de ícones (`lucide-react`): rejeitado pelo Princípio VIII (dependência nova desnecessária para um único ícone SVG de ~300 bytes).

## Decision 6: Política de retenção LGPD integrada à rotina `db:purge`

- **Decision**: Integrar a higienização de `community_feedback` à rotina idempotente `purgeExpiredData` (`src/infrastructure/db/retention/purge-expired-data.ts` + `scripts/purge-expired-data.ts`):
  - `return_contact`: zerado (`NULL`) automaticamente após **180 dias** (`contact_expires_at <= now`);
  - `community_feedback`: removido automaticamente após **365 dias** (`expires_at <= now`);
  - `anti_abuse_events` (incluindo `FEEDBACK_CREATE`): removidos automaticamente após **24 horas** (`expires_at <= now`).
- **Rationale**: Cumpre integralmente a seção *Minimização de Dados e Conformidade com a LGPD* da Constituição para dados de contato e sugestões internas, com rotina idempotente testável tanto em memória quanto em PostgreSQL.
- **Alternatives considered**:
  - Reter `return_contact` indefinidamente: rejeitado por violar minimização de dados e retenção limitada (LGPD).
