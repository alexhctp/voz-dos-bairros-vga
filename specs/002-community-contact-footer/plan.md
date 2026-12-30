# Implementation Plan: Canal de Contato/Sugestões da Comunidade e Rodapé Institucional

**Branch**: `002-community-contact-footer` | **Date**: 2026-12-30 | **Spec**: [spec.md](./spec.md)

**Note**: This plan follows the `/speckit-plan` workflow and aligns with Constitution v3.1.1.

## Summary

Adicionar à plataforma Voz dos Bairros VGA uma página dedicada de **Contato e Sugestões da Comunidade** (`/contato`), acessível pelo menu principal e pelo rodapé global, oferecendo duas vias complementares: (1) formulário direto protegido por Cloudflare Turnstile (`X-Turnstile-Token`), validação estrutural (`400`) e semântica LGPD (`422`), rate limiting diário por `actorHash` efêmero (máximo de 3 envios/24h, retornando `429`) e persistência interna isolada em `community_feedback` (sem qualquer exposição pública); e (2) card de envio por e-mail direto exibindo o endereço oficial configurável (`NEXT_PUBLIC_CONTACT_EMAIL`), link `mailto:` pré-preenchido e botão `"Copiar e-mail"` com 1 clique. Em paralelo, extrair e evoluir o **rodapé institucional global** (`SiteFooter`, Server Component mobile-first) exibindo o texto exato `"Voz dos Bairros VGA - Feito com IA, café e indignação"`, link seguro e acessível para o repositório oficial no GitHub (`https://github.com/alexhctp/voz-dos-bairros-vga`), link rápido para `/contato` e manutenção integral dos avisos constitucionais.

## Technical Context

**Language/Version**: TypeScript estrito (`strict: true`); Node.js 22.12+ (compatível com runtime Vercel e Vitest).

**Primary Dependencies**: Next.js 15.5 App Router, React 19, Drizzle ORM (`0.45.x`) + Drizzle Kit (`0.31.x`), Zod (`4.x`), Tailwind CSS (`4.x`), Vitest (`3.x`) e Cloudflare Turnstile. **Nenhuma dependência nova será adicionada.**

**Storage**: PostgreSQL (Supabase Free em produção via pooler transacional; `InMemoryStore` em dev local sem `DATABASE_URL` e em testes rápidos), acessado exclusivamente pela abstração trocável `PersistenceStore` (`src/infrastructure/db/store.ts`).

**Testing**: Vitest (`npm test`) cobrindo testes unitários de regras de domínio (`validate-feedback`, `build-feedback-mailto`, rate limit `FEEDBACK_CREATE`), testes de contrato/rota HTTP (`POST /api/feedback` e alias `POST /api/v1/feedback`, `400`/`422`/`403`/`429`, `405` em `GET`), testes de retenção LGPD (`purgeExpiredData`) e validação de build/typecheck (`npm run typecheck`, `npm run build`).

**Target Platform**: Vercel Hobby (Next.js App Router + Node.js functions) + Supabase Free + Cloudflare Turnstile; navegadores móveis modernos a partir de `320px`.

**Project Type**: Aplicação web fullstack modular (Next.js App Router com camadas `domain`, `application`, `infrastructure`, `lib`, `components`, `app`).

**Performance Goals**: Rodapé global implementado como Server Component puro (zero JavaScript client-side adicional em `/` e `/relatorios`); `/contato` com client islands mínimos (apenas formulário Turnstile e botão de copiar e-mail); layout responsivo sem rolagem horizontal em telas de `320px`.

**Constraints**:
- Zero envio automático de e-mail pela plataforma (Princípio XI); o card de e-mail usa exclusivamente `mailto:` editável pelo usuário + cópia em 1 clique.
- Proibição absoluta de coleta/armazenamento/log de CPF e número/endereço residencial (Princípio I), com bloqueio semântico focado tanto em `message` quanto em `returnContact` (permitindo em `message` citar telefone ou e-mail institucional de órgãos ao sugerir novos serviços, já que as sugestões são internas e nunca exibidas publicamente).
- `returnContact` aceita texto curto flexível opcional (até 160 caracteres: e-mail, telefone/WhatsApp ou perfil social), restrito à leitura administrativa, nunca logado nem exposto em endpoints públicos, páginas públicas ou relatórios exportados.
- Erros de API sempre em RFC 7807 `ProblemDetails`: `400` (formato/tamanho/campos obrigatórios), `422` (bloqueio semântico LGPD sem ecoar valor bloqueado), `403` (Turnstile/origem), `429` (limite de 3 envios/24h por `actorHash`).
- Retenção LGPD automática em `purgeExpiredData`: `anti_abuse_events` em 24h, `return_contact` redigido em 180 dias, `community_feedback` excluído em 365 dias.
- Nenhuma dependência nova no `package.json`.

**Scale/Scope**: Uma nova página pública (`/contato`), um novo componente global (`SiteFooter`), um novo par de rotas POST (`/api/feedback` e `/api/v1/feedback`), uma nova tabela interna (`community_feedback`) e extensão do enum `anti_abuse_scope` (`FEEDBACK_CREATE`).

## Constitution Check

*GATE: Must pass before Phase 0 research. Re-check after Phase 1 design.*

| Princípio | Status | Verificação pré-design e pós-design |
|---|---|---|
| **I. Privacidade e LGPD desde o Projeto** | PASS | Aviso visível na tela contra CPF/endereço/dados sensíveis; bloqueio semântico de CPF e número/endereço residencial (e marcadores de endereço pessoal) tanto em `message` quanto em `returnContact` (permitindo citar canais institucionais de órgãos em `message`); `returnContact` opcional em texto curto flexível (<=160 chars), restrito a leitura administrativa, nunca logado nem exposto publicamente, com consentimento explícito e purga em 180 dias; sugestão interna expira em 365 dias; `actorHash` efêmero sem IP bruto (24h). |
| **II. Integridade dos Registros de Serviços** | PASS | Sugestões ficam isoladas em `community_feedback` e nunca alteram automaticamente o catálogo ou ocorrências públicas; `/contato` exibe atalho claro para `/nova-ocorrencia` evitando mistura de fluxos. |
| **III. Relatórios Prontos para Órgãos Reguladores** | PASS | Nenhuma alteração nos esquemas de exportação; `community_feedback` e `return_contact` permanecem estritamente fora de `/api/reports/*`. |
| **IV. Interface Mobile-First e Leve** | PASS | `SiteFooter` é Server Component puro; ícone GitHub em SVG inline leve; layout 320px+ sem rolagem horizontal e alvos de toque confortáveis (`min-h-11`/`min-h-12`). |
| **V. Persistência com Provider Trocável** | PASS | Operações isoladas em `PersistenceStore` (`createFeedbackTx`, `purgeExpiredData`), implementadas em `postgres-store.ts` e `memory-store.ts`, sem SQL em rotas ou componentes. |
| **VI. Todas as Regras de Negócio Precisam de Teste Unitário** | PASS | Testes unitários dedicados para validação de feedback/privacidade, geração de `mailto:` institucional, cota `FEEDBACK_CREATE` (3/24h) e caso de uso `submitFeedbackUseCase`. |
| **VII. Erros de Validação com 400/422 e ProblemDetails** | PASS | Mapeamento estrito em `ProblemDetails` RFC 7807: `400` formato/obrigatoriedade/tamanho, `422` privacidade semântica sem ecoar dado bloqueado, `403` Turnstile/origem, `429` cota diária. |
| **VIII. Dependências Novas Exigem Justificativa no Plano** | PASS | Zero novas dependências no `package.json`. |
| **IX. Commits com Identificador do Registro** | PASS | Formato `tipo(escopo): descrição #<id>` será seguido na fase de implementação. |
| **X. Cobertura dos Serviços de Varginha** | PASS | Categoria `Novo bairro/serviço` permite à comunidade sugerir inclusões/correções no catálogo para verificação manual dos mantenedores, sem publicar dados não verificados. |
| **XI. Ação de E-mail Iniciada pelo Usuário** | PASS | Card de e-mail usa `mailto:` pré-preenchido (editável) + botão `"Copiar e-mail"` em 1 clique; plataforma nunca envia e-mails nem afirma entrega/leitura. |

**Gate Result**: **APPROVED** (pré-design e pós-design — 11/11 princípios atendidos sem violações).

## Project Structure

### Documentation (this feature)

```text
specs/002-community-contact-footer/
├── spec.md                       # Especificação validada (/speckit-specify)
├── checklists/
│   └── requirements.md           # Checklist de qualidade da especificação
├── plan.md                       # Este plano (/speckit-plan)
├── research.md                   # Decisões técnicas e alternativas avaliadas
├── data-model.md                 # Modelo de dados, validações e retenção LGPD
├── quickstart.md                 # Guia de validação ponta a ponta
└── contracts/
    └── openapi.yaml              # Contrato HTTP de POST /api/feedback e /api/v1/feedback
```

### Source Code (repository root)

```text
drizzle/
└── migrations/
    └── 0001_*.sql                                  # Migration incremental: feedback_category, community_feedback, anti_abuse_scope += FEEDBACK_CREATE

src/
├── domain/
│   ├── email/
│   │   ├── build-mailto.ts                         # Reutilizado (existente)
│   │   └── build-feedback-mailto.ts                # [NOVO] Constrói mailto institucional seguro para sugestões
│   └── feedback/
│       └── validate-feedback.ts                    # [NOVO] Categorias, regras semânticas LGPD de message e returnContact
├── application/
│   └── feedback/
│       └── submit-feedback.ts                      # [NOVO] Caso de uso de submissão de sugestão comunitária
├── infrastructure/
│   ├── anti-abuse/
│   │   └── ip-rate-limiter.ts                      # [ATUALIZAR] Adicionar FEEDBACK_CREATE: 3 em RATE_LIMIT_QUOTAS
│   └── db/
│       ├── schema/
│       │   ├── anti-abuse.ts                       # [ATUALIZAR] Adicionar FEEDBACK_CREATE em antiAbuseScopeEnum
│       │   ├── feedback.ts                         # [NOVO] Tabela community_feedback e enum feedback_category
│       │   └── index.ts                            # [ATUALIZAR] Exportar schema feedback
│       ├── store.ts                                # [ATUALIZAR] Estender PersistenceStore e PurgeExpiredResult
│       ├── memory-store.ts                         # [ATUALIZAR] Implementar createFeedbackTx e purga de feedback
│       ├── postgres-store.ts                       # [ATUALIZAR] Implementar createFeedbackTx e purga de feedback
│       └── retention/
│           └── purge-expired-data.ts               # [ATUALIZAR] Exportar constantes de retenção (180d contato / 365d feedback)
├── lib/
│   ├── env.ts                                      # [ATUALIZAR] Adicionar NEXT_PUBLIC_CONTACT_EMAIL e getters institucionais
│   └── validation/
│       └── feedback.ts                             # [NOVO] Schema Zod de entrada de POST /api/feedback
├── components/
│   ├── layout/
│   │   └── site-footer.tsx                         # [NOVO] Rodapé institucional global (Server Component)
│   └── feedback/
│       ├── contact-feedback-form.tsx               # [NOVO] Formulário cliente com TurnstileField e feedback acessível
│       └── direct-email-card.tsx                   # [NOVO] Card de e-mail direto com mailto: + botão "Copiar e-mail"
└── app/
    ├── layout.tsx                                  # [ATUALIZAR] Link "Contato" no menu principal e uso de <SiteFooter />
    ├── (public)/
    │   └── contato/
    │       └── page.tsx                            # [NOVO] Página dedicada /contato
    └── api/
        ├── feedback/
        │   └── route.ts                            # [NOVO] Handler POST /api/feedback
        └── v1/
            └── feedback/
                └── route.ts                        # [NOVO] Alias reexportando POST /api/feedback

tests/
├── unit/
│   ├── validate-feedback.test.ts                   # [NOVO] Testes unitários de categorias e bloqueio LGPD
│   ├── build-feedback-mailto.test.ts               # [NOVO] Testes unitários do mailto institucional e fallback
│   └── ip-rate-limiter.test.ts                     # [ATUALIZAR] Cobertura da cota FEEDBACK_CREATE (3/24h)
├── contract/
│   └── feedback-api.test.ts                        # [NOVO] Contratos POST /api/feedback vs /api/v1/feedback (201/400/403/422/429) e 405 em GET
└── integration/
    └── retention-and-privacy-audit.test.ts         # [ATUALIZAR] Verificar purga de return_contact (180d), feedback (365d) e isolamento público
```

**Structure Decision**: Manter exatamente a arquitetura modular já existente em `src/` (domínio puro em `src/domain`, casos de uso em `src/application`, persistência trocável em `src/infrastructure/db`, validação HTTP em `src/lib`, UI em `src/components` e rotas Next.js App Router em `src/app`), acrescentando os módulos de `feedback` e `layout` sem introduzir camadas ou dependências extras.

## Complexity Tracking

Nenhuma violação constitucional identificada; tabela não aplicável.
