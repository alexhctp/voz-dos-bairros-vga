# Voz dos Bairros VGA

Plataforma comunitária para registrar, acompanhar e dar visibilidade a problemas
de serviços públicos em bairros de Varginha (MG). A aplicação oferece consulta
pública, participação anônima, protocolos vinculados, cobrança iniciada pelo
morador e relatórios sem dados pessoais.

## Funcionalidades

- Dashboard público com filtros, indicadores, rankings e tempos de resolução.
- Registro e agrupamento de ocorrências semelhantes por bairro, categoria e rua.
- Participação de moradores, protocolos e confirmação colaborativa de resolução.
- Mensagens de cobrança preparadas no dispositivo do usuário; a plataforma não
  envia e-mails.
- Exportação de CSV e resumo textual com metadados de escopo e emissão.
- Validação de privacidade, proteção Turnstile e controles antiabuso.

## Stack

- Next.js App Router, React e TypeScript estrito.
- Drizzle ORM e PostgreSQL (Supabase Free no ambiente hospedado).
- Tailwind CSS, Zod e Vitest.
- Cloudflare Turnstile para proteção das operações de escrita.

## Requisitos

- Node.js 22.12 ou superior.
- npm.
- PostgreSQL apenas para persistência local; sem `DATABASE_URL`, o modo local
  usa um catálogo e armazenamento em memória, cujos dados são perdidos ao
  reiniciar o servidor.

## Executar localmente

Instale as dependências:

```powershell
npm ci
```

Para uma demonstração sem PostgreSQL, crie `.env.local` com valores locais:

```dotenv
NEXT_PUBLIC_APP_URL=http://localhost:3000
NEXT_PUBLIC_TURNSTILE_SITE_KEY=1x00000000000000000000AA
TURNSTILE_SECRET_KEY=1x0000000000000000000000000000000AA
PARTICIPANT_TOKEN_SECRET=local-dev-participant-secret-32chars
PARTICIPANT_TOKEN_KEY_VERSION=v1
IP_HASH_SECRET=local-dev-ip-hash-secret-32-characters
```

As chaves Turnstile acima são chaves públicas de teste; use-as somente em
desenvolvimento. Para testar com chaves próprias ou configurar PostgreSQL,
consulte [.env.example](./.env.example) e o
[quickstart detalhado](./specs/001-community-service-visibility/quickstart.md).
Não versione `.env.local` nem use segredos de produção no ambiente local.

Inicie o servidor:

```powershell
npm run dev
```

Abra <http://localhost:3000>. Rotas principais:

- `/` — dashboard;
- `/nova-ocorrencia` — registrar ou aderir a uma ocorrência;
- `/ocorrencia/<id>` — detalhes e ações comunitárias;
- `/relatorios` — relatórios;
- `/contato` — canal de contato e sugestões da comunidade (formulário protegido e e-mail direto);
- `/api/catalog` — catálogo usado pela aplicação;
- `POST /api/feedback` (e `/api/v1/feedback`) — registro interno de sugestões comunitárias (sem leitura pública).

### Persistência PostgreSQL local

Configure `DATABASE_URL` em `.env.local` para uma instância PostgreSQL de
desenvolvimento e execute:

```powershell
npm run db:migrate
npm run db:seed
```

O seed é idempotente. Nunca aponte comandos de desenvolvimento para um banco de
produção sem revisar o destino.

## Testes e validação

```powershell
npm test
npm run typecheck
npm run build
```

## Publicação

A arquitetura prevista usa Vercel Hobby para a aplicação, Supabase Free para
PostgreSQL e Cloudflare Turnstile. A publicação requer configurar no provedor:
`DATABASE_URL`, `NEXT_PUBLIC_APP_URL`, `NEXT_PUBLIC_TURNSTILE_SITE_KEY`,
`TURNSTILE_SECRET_KEY`, `PARTICIPANT_TOKEN_SECRET`,
`PARTICIPANT_TOKEN_KEY_VERSION` e `IP_HASH_SECRET`. Opcionalmente, defina
`NEXT_PUBLIC_CONTACT_EMAIL` para exibir o endereço oficial de sugestões com
`mailto:` e cópia em 1 clique na página `/contato` (contatos opcionais de
retorno enviados no formulário são removidos automaticamente após 180 dias e
sugestões internas após 365 dias via `npm run db:purge`).

Configure o domínio de produção no Turnstile, aplique as migrations e execute o
seed no banco de produção antes de liberar o site. Configure segredos somente
nos painéis dos provedores; nunca os publique no repositório.

Os planos gratuitos têm limites operacionais e não oferecem SLA de alta
disponibilidade. Em particular, projetos Supabase Free podem ser pausados após
inatividade. Consulte o [quickstart](./specs/001-community-service-visibility/quickstart.md)
para detalhes de operação e retenção.

## Licença

Licenciado sob a GNU General Public License v3.0 only. Consulte [LICENSE](./LICENSE).
