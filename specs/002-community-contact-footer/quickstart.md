# Quickstart de Validação — Contato/Sugestões da Comunidade e Rodapé Institucional

**Feature**: `002-community-contact-footer`  
**Referências**: [spec.md](./spec.md) | [data-model.md](./data-model.md) | [openapi.yaml](./contracts/openapi.yaml)

## Pré-requisitos

- Ambiente configurado conforme o [README](../../README.md) (Node.js 22.12+, variáveis de Turnstile e segredos server-only).
- Variável pública opcional para o bloco de e-mail direto:
  ```dotenv
  NEXT_PUBLIC_CONTACT_EMAIL=contato@exemplo-institucional.org
  ```
  (Quando omitida, a opção de e-mail direto degrada de forma segura sem exibir endereço fictício.)
- Caso utilize PostgreSQL/Supabase, aplicar a migration incremental antes dos testes de banco:
  ```powershell
  npm run db:migrate
  ```

## Comandos de validação automatizada

```powershell
npm test
npm run typecheck
npm run build
```

## Cenários de validação ponta a ponta

1. **Rodapé global e navegação em todas as páginas**:
   - Abrir `/`, `/nova-ocorrencia`, `/relatorios` e `/contato` em viewport móvel (`320px` e `390px`) e desktop.
   - Confirmar a presença do texto exato `"Voz dos Bairros VGA - Feito com IA, café e indignação"`.
   - Confirmar a manutenção do aviso de iniciativa cidadã independente (sem vínculo com a Prefeitura ou concessionárias), lembrete LGPD e aviso best-effort.
   - Confirmar link do GitHub (`https://github.com/alexhctp/voz-dos-bairros-vga`) com `target="_blank"`, `rel="noopener noreferrer"` e texto acessível para leitores de tela, além do link rápido para `/contato` no rodapé e no menu principal.
   - Verificar ausência de rolagem horizontal em `320px`.

2. **Envio pelo formulário direto (`/contato`)**:
   - Selecionar uma categoria válida (`Sugestão de melhoria`, `Novo bairro/serviço`, `Reportar erro` ou `Outro`), preencher mensagem válida (10–2.000 caracteres) e opcionalmente um contato para retorno.
   - Concluir o desafio Cloudflare Turnstile e enviar.
   - Verificar retorno HTTP `201`, confirmação acessível na tela e ausência da sugestão (e do contato opcional) em `/`, `/api/dashboard`, `/api/incidents` e `/api/reports/*`.
   - Verificar que `GET /api/feedback` não expõe dados (retorna `405`).

3. **Validação estrutural (`400`) e privacidade LGPD (`422`)**:
   - Submeter mensagem vazia ou com menos de 10 caracteres → validar retorno `400 ProblemDetails`.
   - Submeter mensagem contendo CPF ou número/endereço residencial → validar retorno `422 ProblemDetails` com orientação educativa, sem ecoar o dado bloqueado e sem gravar no banco; submeter mensagem sugerindo um órgão com telefone/e-mail institucional → validar aceitação (`201`).
   - Submeter CPF ou número residencial no campo opcional de retorno → validar bloqueio `422 ProblemDetails` sem persistência.

4. **Proteção anti-spam (`403`) e rate limit diário (`429`)**:
   - Enviar `POST /api/feedback` e `POST /api/v1/feedback` sem `X-Turnstile-Token` ou com token inválido → validar retorno `403 ProblemDetails`.
   - Enviar 3 sugestões válidas consecutivas com o mesmo IP lógico e tentar uma 4ª dentro da janela de 24h → validar `201` nas 3 primeiras e `429 ProblemDetails` na 4ª.

5. **E-mail direto e cópia em 1 clique**:
   - Com `NEXT_PUBLIC_CONTACT_EMAIL` definida: verificar exibição do endereço, botão de abrir cliente via `mailto:` com assunto pré-preenchido e botão `"Copiar e-mail"` com confirmação acessível em 1 clique, sem afirmar envio automático.
   - Sem `NEXT_PUBLIC_CONTACT_EMAIL`: verificar degradação graciosa sem endereço inventado, apontando para o formulário direto e o repositório no GitHub.

6. **Retenção LGPD (`db:purge`)**:
   - Executar `purgeExpiredData` com datas simuladas acima de 180 dias e 365 dias (coberto por testes automatizados): confirmar que `return_contact` é redigido para `NULL` após 180 dias, registros de `community_feedback` expiram após 365 dias e `anti_abuse_events` expiram após 24 horas.
