# Pesquisa técnica — Voz dos Bairros VGA

**Data de consulta**: 2026-12-29

## Decisões

### Aplicação web e cache público

- **Decisão**: Next.js App Router com SSR/cache para leitura pública, Route Handlers para API e Server Actions apenas como adaptadores de UI. Executar operações Drizzle em runtime Node.js server-side.
- **Racional**: Mantém frontend e BFF no mesmo deploy, possibilita renderização pública cacheável e centraliza regras de escrita sem expor credenciais do PostgreSQL ao navegador. A documentação atual do Next.js descreve revalidação temporal e sob demanda por tags para dados não obtidos por `fetch`.
- **Alternativas consideradas**: SPA com API separada (mais deploys e tráfego cliente); consultas Supabase diretamente do browser (maior exposição de regras/credenciais e divisão do domínio).
- **Referências**: [Next.js — Caching and Revalidating](https://nextjs.org/docs/app/guides/caching-without-cache-components), [Vercel Hobby](https://vercel.com/docs/plans/hobby).

### Supabase Free e disponibilidade

- **Decisão**: Supabase PostgreSQL Free no lançamento, com cache público, limite de custo e operação best-effort; não declarar SLA nem garantia de alta disponibilidade.
- **Racional**: A página oficial informa 500 MB de banco, 5 GB de egress e pausa de projetos após uma semana de inatividade. A checklist de produção também informa que backups não podem ser baixados no Free. Portanto, “custo zero” e “alta disponibilidade garantida” são incompatíveis nesta opção. O usuário aceitou explicitamente best-effort sem SLA em 2026-12-29.
- **Alternativas consideradas**: Plano pago/backup e redundância (descartado no escopo inicial de custo zero); outro provedor gratuito (não remove a falta de SLA garantida).
- **Referências**: [Supabase Pricing](https://supabase.com/pricing), [Supabase Production Checklist](https://supabase.com/docs/guides/deployment/going-into-prod#free-plan-restrictions), [Vercel Hobby](https://vercel.com/docs/plans/hobby).

### ORM e migrations

- **Decisão**: Drizzle ORM com esquema TypeScript e `drizzle-kit generate`/`migrate`; migrações SQL revisadas e versionadas. Usar pooler compatível com transações serverless.
- **Racional**: A documentação do Drizzle descreve schema tipado, APIs SQL-like e suporte a PostgreSQL/connection poolers; migrações geradas permitem auditar DDL e isolar o SQL necessário para `pg_advisory_xact_lock`.
- **Alternativas consideradas**: Prisma (válido, mas adiciona camada de abstração/codegen e menos controle direto das queries usadas nas transações); SQL manual por toda a aplicação (duplicaria schema/types e espalharia acesso ao banco).
- **Referências**: [Drizzle PostgreSQL](https://orm.drizzle.team/docs/get-started-postgresql), [Drizzle ORM overview](https://orm.drizzle.team/docs/overview), [Drizzle migrations](https://orm.drizzle.team/docs/migrations).

### Proteção anti-spam e minimização

- **Decisão**: Turnstile Managed/Invisible em mutações comunitárias, sempre validado pelo Route Handler via Siteverify. Aplicar rate limit atômico compartilhado no PostgreSQL usando HMAC-SHA-256 de IP obtido de cabeçalho confiável do proxy, segredo server-only e expiração curta; nunca persistir IP bruto. Escritas falham explicitamente se a verificação de abuso não puder ser feita.
- **Racional**: Cloudflare exige validação server-side; tokens expiram em 5 minutos e são de uso único. Middleware sem armazenamento compartilhado não é rate limiter autoritativo em funções serverless. O HMAC impede lookup trivial dos IPs e o TTL limita a retenção, mas o digest ainda deve ser tratado como dado pseudonimizado.
- **Alternativas consideradas**: somente middleware (estado inconsistente entre instâncias); IP bruto persistido (desnecessário e incompatível com minimização); serviço KV externo (custo/operador adicional).
- **Referências**: [Cloudflare Turnstile — server-side validation](https://developers.cloudflare.com/turnstile/get-started/server-side-validation/), [Cloudflare Turnstile](https://developers.cloudflare.com/turnstile/).

### Deduplicação e concorrência PostgreSQL

- **Decisão**: Normalizar rua para uma chave canônica e serializar a criação por `(neighborhood_id, category_id, normalized_street)` com lock transacional advisory; dentro da mesma transação, consultar status `OPEN`/`IN_COLLECTION` na janela de 12 horas antes de inserir. Protocolo usa constraint única no valor canônico por ocorrência.
- **Racional**: Duas requests simultâneas não podem depender somente de “SELECT e depois INSERT”; o lock e a reconsulta no banco preservam a regra. O lock é transacional e permanece no PostgreSQL; a query específica fica isolada no repositório.
- **Alternativas consideradas**: índice parcial com `created_at > now() - interval ...` (predicado temporal móvel não é apropriado para índice único); deduplicação somente em memória (não coordena instâncias serverless).
- **Referência**: [PostgreSQL — Advisory Locks](https://www.postgresql.org/docs/current/explicit-locking.html#ADVISORY-LOCKS).

### `mailto:` e cópia de mensagem

- **Decisão**: Builder puro de domínio; UTF-8 percent-encoded conforme RFC 6068, com `to`, `cc`, `subject` e `body` montados por componente. Sanitizar CR/LF e caracteres de controle nos dados do catálogo. Limite de URI conservador de 1.800 caracteres; se exceder, oferecer cópia de destinatários/corpo em vez de truncar informação essencial. Gravar evento antes de disparar a navegação/cópia.
- **Racional**: RFC 6068 define codificação UTF-8, mas não garante um limite universal de comprimento nem que exista cliente padrão. O cliente web registra a ação observável em menos de 1 segundo e mostra imediatamente o painel de fallback com cópia de destinatários/texto em um clique; não depende de confirmação de abertura externa nem afirma envio, entrega ou leitura.
- **Alternativas consideradas**: enviar e-mail no servidor (proibido pela especificação/constituição); truncar corpo (perde contexto); inferir sucesso por timeout (não confiável).
- **Referência**: [RFC 6068 — The `mailto` URI Scheme](https://www.rfc-editor.org/rfc/rfc6068).

### Testes

- **Decisão**: Vitest para testes unitários de domínio, com PostgreSQL de teste para constraints/transações e casos concorrentes. Node.js mínimo 22.12+ conforme guia atual do Vitest.
- **Racional**: Vitest executa TypeScript e oferece modo de execução única via `vitest run`; as regras puras permanecem testáveis sem Next.js nem rede.
- **Alternativas consideradas**: testes manuais (não reproduzíveis); testes somente por interface (lentos e incapazes de isolar as regras).
- **Referência**: [Vitest — Getting Started](https://vitest.dev/guide/).

### Catálogo e seed

- **Decisão**: O seed insere categorias e bairros com referências de origem e só inclui e-mails funcionais verificados. Endereço ausente fica nulo; não copiar e-mails pessoais de servidores como canal público genérico. Cada entrada mantém `source_url`, `verified_at` e estado ativo.
- **Racional**: O portal municipal publica diretório de secretarias/departamentos e páginas de setores. A página da SOSUB identifica, por exemplo, `limpezaurbana@varginha.mg.gov.br`, `demutran@varginha.mg.gov.br` e `sosub@varginha.mg.gov.br`; iluminação pública informa telefone, não e-mail. A lista definitiva de bairros e os canais das concessionárias precisam ser validados individualmente antes de publicação.
- **Alternativas consideradas**: fabricar e-mails por convenção de domínio ou tratar contatos individuais como canal institucional (risco de erro e exposição).
- **Referências**: [Prefeitura de Varginha — Secretarias/Departamentos](https://www.varginha.mg.gov.br/portal/secretarias/), [SOSUB — setores e contatos](https://www.varginha.mg.gov.br/portal/secretarias/13/secretaria-de-obras-e-servicos-urbanos---sosub/), [Dados Abertos de Varginha](https://www.varginha.mg.gov.br/portal/dados-abertos), [Cemig — Atendimento](https://www.cemig.com.br/atendimento/).

## Questões resolvidas

- Persistência escolhida: PostgreSQL via Drizzle; princípio de provider trocável respeitado pela fronteira de repositório.
- Revalidação de ocorrência similar: 12 horas, conforme esclarecimento registrado na especificação.
- Resolução: pelo menos 70% dos participantes afetados, conforme esclarecimento registrado na especificação.
- Disponibilidade: best-effort sem SLA, conforme aceite do usuário; não declarar “alta disponibilidade garantida”.
- Destinatários: somente contatos institucionais verificáveis; ausência de endereço não impede relatório/cópia, mas não permite gerar destinatário fictício.
