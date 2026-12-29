# Feature Specification: Voz dos Bairros VGA

**Feature Branch**: `001-community-service-visibility`

**Created**: 2026-12-29

**Status**: Draft

**Input**: User description: "Construir uma plataforma web comunitária para que moradores e vizinhos dos bairros de Varginha (MG) possam registrar, acompanhar e dar visibilidade a problemas de serviços essenciais na comunidade."

## Clarifications

### Session 2026-12-29

- Q: What percentage of affected participants must confirm resolution? → A: 70%
- Q: How long should the platform consider an occurrence when suggesting possible duplicates? → A: 12 hours
- Q: How should repeated resolution confirmations be prevented while keeping resident identities private? → A: Anonymous rotating browser token
- Q: How should the platform validate protocol formats for each official provider? → A: Canonical rule per provider in catalog
- Q: How long should occurrence evidence and protocol records be retained? → A: 2 years after resolution, then minimize

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Consultar problemas públicos sem login (Priority: P1)

Qualquer visitante consegue visualizar o dashboard público, filtrar ocorrências por bairro,
categoria e status, consultar rankings e abrir o histórico de uma rua ou bairro.

**Why this priority**: A visibilidade comunitária e a transparência são a principal proposta
da plataforma e devem funcionar antes de qualquer cadastro.

**Independent Test**: Um visitante sem conta acessa o dashboard, aplica os filtros e abre uma
ocorrência existente ou o histórico de uma rua.

**Acceptance Scenarios**:

1. **Given** que o dashboard está aberto sem autenticação, **When** o visitante filtra por bairro,
   categoria e status, **Then** somente as ocorrências correspondentes são exibidas.
2. **Given** que existem ocorrências cadastradas, **When** o visitante consulta o dashboard,
   **Then** os totais ativos, rankings e tempos médios de resolução são apresentados.
3. **Given** que o visitante visualiza uma rua, **When** solicita o relatório resumido,
   **Then** recebe um resumo sem dados pessoais para compartilhar.

---

### User Story 2 - Registrar e agrupar uma ocorrência (Priority: P1)

Um morador registra rapidamente um problema com bairro, rua sem número, categoria, descrição
e confirmação de que é afetado. Antes de criar um registro duplicado, a plataforma mostra
ocorrências abertas semelhantes nas últimas 12 horas.

**Why this priority**: Concentra relatos relacionados em uma evidência coletiva e evita
duplicações que diluam a cobrança.

**Independent Test**: O usuário cria uma ocorrência, verifica a deduplicação e associa outro
relato ou protocolo à ocorrência coletiva.

**Acceptance Scenarios**:

1. **Given** que o usuário inicia um registro em uma rua, **When** existe ocorrência aberta
   semelhante nas últimas 12 horas, **Then** a plataforma apresenta essa ocorrência antes do
   formulário de criação.
2. **Given** que o usuário confirma ser afetado por uma ocorrência existente,
   **When** informa o próprio número de protocolo, **Then** o número é associado à ocorrência.
3. **Given** que o mesmo número de protocolo já está associado à ocorrência,
   **When** o usuário tenta cadastrá-lo novamente, **Then** a plataforma rejeita a duplicação.
4. **Given** que o usuário conclui o cadastro rápido, **When** envia o relato,
   **Then** nenhuma residência, nome completo, CPF, telefone ou endereço de e-mail é exibido.

---

### User Story 3 - Vincular protocolos oficiais (Priority: P2)

Quando o prestador fornece protocolo, o morador cria uma ocorrência já com o protocolo ou
vincula um ou mais protocolos oficiais a uma ocorrência existente.

**Why this priority**: Protocolos oficiais comprovam a demanda e permitem acompanhar o serviço
por canal verificável.

**Independent Test**: Um usuário valida e vincula múltiplos protocolos a uma ocorrência sem
permitir duplicações.

**Acceptance Scenarios**:

1. **Given** que o usuário informa um protocolo válido, **When** confirma o registro,
   **Then** o protocolo fica visível na ocorrência.
2. **Given** que o usuário vinculou vários protocolos, **When** consulta a ocorrência,
   **Then** o sistema apresenta a quantidade total de protocolos e os registra na linha do tempo.
3. **Given** que um protocolo pertence a outro prestador ou não corresponde ao formato esperado,
   **When** o usuário tenta vinculá-lo, **Then** a plataforma solicita correção.

---

### User Story 4 - Abrir cobrança por e-mail no dispositivo do usuário (Priority: P2)

Para serviços sem protocolo ou quando não houve protocolo aberto, o usuário pode iniciar uma
cobrança por e-mail ao órgão público e ao prestador privado. A plataforma abre o cliente de
e-mail nativo com texto padrão neutro e respeitoso, preenchido com dados da ocorrência.

**Why this priority**: Permite mobilização sem fazer a plataforma enviar e-mails automaticamente
ou assumir a identidade do morador.

**Independent Test**: O usuário escolhe a ação de cobrança e verifica que o dispositivo abre o
cliente de e-mail com destinatários, assunto e conteúdo editáveis.

**Acceptance Scenarios**:

1. **Given** que o serviço não possui protocolo ou o usuário não abriu um,
   **When** escolhe cobrar o responsável,
   **Then** a plataforma prepara uma mensagem com resumo, bairro, rua, data/hora e afetados.
2. **Given** que o destinatário está predefinido no catálogo,
   **When** o usuário inicia a ação,
   **Then** o cliente de e-mail é aberto sem envio automático por parte da plataforma.
3. **Given** que o usuário revisa a mensagem,
   **When** edita ou cancela,
   **Then** o envio permanece sob controle dele.
4. **Given** que não existe cliente de e-mail configurado,
   **When** o usuário inicia a cobrança,
   **Then** a plataforma informa que o dispositivo não pôde abrir o cliente e não afirma envio.
5. **Given** que a mensagem foi preparada,
   **When** é apresentada ao usuário,
   **Then** inclui aviso de iniciativa cidadã independente dos órgãos e prestadores.

---

### User Story 5 - Encerrar uma ocorrência de forma colaborativa (Priority: P3)

Moradores podem sinalizar que um problema foi resolvido. O status muda para resolvido somente
quando pelo menos 70% dos participantes afetados confirmam a resolução.

**Why this priority**: Evita encerramentos prematuros e conserva evidência coletiva sobre a
duração e resolução dos problemas.

**Independent Test**: Diferentes moradores registram confirmações até atingir o limiar e o
sistema altera o status.

**Acceptance Scenarios**:

1. **Given** que uma ocorrência está aberta, **When** um morador confirma a solução,
   **Then** a confirmação é registrada sem dados pessoais.
2. **Given** que pelo menos 70% dos participantes afetados confirmou a resolução,
   **When** ocorre a próxima confirmação válida,
   **Then** o status muda para resolvido.
3. **Given** que uma confirmação é repetida com o mesmo token anônimo de navegador,
   **When** ela é enviada novamente,
   **Then** a plataforma evita contagem duplicada.

---

### Edge Cases

- Uma ocorrência recebe relatos simultaneamente na mesma rua, bairro e categoria.
- O usuário informa rua inexistente, nome incompleto ou identificação ambígua.
- Um número de protocolo é reenviado com espaços, caracteres especiais ou diferença de caixa.
- O usuário tenta cadastrar mais dados pessoais do que o necessário.
- O prestador não possui e-mail oficial verificável ou o endereço está desatualizado.
- O dispositivo não possui aplicativo de e-mail configurado.
- O usuário cancela o compartilhamento ou o relatório exportado.
- A ocorrência não recebe confirmação suficiente e permanece aberta.

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: O sistema DEVE permitir consulta pública do dashboard sem login.
- **FR-002**: O sistema DEVE filtrar ocorrências por bairro, categoria de serviço e status.
- **FR-003**: O dashboard DEVE exigir `protocolCount` no totalizador e em cada resumo de
  ocorrência, `rankings` como array de bairros e ruas ordenados por contagem decrescente de
  ocorrências ativas e
  `averageResolutionHoursByCategory` como array com `categoryId`, `categoryName` e
  `averageHours`; `averageHours` só pode ser nulo quando a categoria não tiver ocorrências
  resolvidas.
- **FR-004**: O sistema DEVE permitir registrar bairro, rua sem número, categoria, descrição
  e quantidade de moradores afetados.
- **FR-005**: O sistema DEVE detectar ocorrências similares abertas na mesma rua, bairro e
  categoria nas últimas 12 horas.
- **FR-006**: O sistema DEVE permitir que o usuário informe "Também estou afetado" em uma
  ocorrência existente.
- **FR-007**: O sistema DEVE impedir cadastro duplicado do mesmo protocolo na mesma ocorrência.
- **FR-008**: O sistema DEVE permitir vincular múltiplos protocolos oficiais a uma ocorrência
  usando uma regra canônica e versionada por prestador ou órgão no catálogo verificável.
- **FR-009**: O sistema DEVE distinguir serviços com protocolo de serviços sem protocolo.
- **FR-010**: O sistema NÃO DEVE enviar e-mail automaticamente em nome de nenhum usuário.
- **FR-011**: O sistema DEVE abrir o cliente de e-mail nativo mediante ação explícita do usuário
  com destinatário oficial, assunto e texto padrão.
- **FR-012**: O texto padrão DEVE incluir resumo da ocorrência, bairro, rua, data/hora,
  quantidade de moradores afetados e uma solicitação clara de providência.
- **FR-013**: O usuário DEVE poder revisar, editar e cancelar o conteúdo antes do envio.
- **FR-014**: O sistema DEVE manter catálogo verificável de destinatários por categoria.
- **FR-015**: O sistema DEVE registrar na linha do tempo apenas ações de cobrança iniciadas pelo
  usuário, sem afirmar entrega ou leitura.
- **FR-016**: O sistema DEVE permitir exportar relatório resumido sem dados pessoais.
- **FR-017**: O sistema DEVE impedir exibição pública de nome completo, CPF, telefone, e-mail
  ou número da residência.
- **FR-018**: O sistema DEVE mostrar aviso visível de iniciativa cidadã independente dos órgãos
  públicos e prestadores privados.
- **FR-019**: Toda mensagem de cobrança DEVE incluir aviso de iniciativa cidadã independente.
- **FR-020**: O sistema DEVE permitir confirmações colaborativas de resolução e impedir contagem
  duplicada por participação repetida usando um token anônimo rotativo no navegador, sem
  coletar nome, conta ou identificador estável do dispositivo.
- **FR-021**: O sistema DEVE alterar uma ocorrência para resolvido somente após pelo menos 70%
  dos participantes afetados confirmarem a resolução.
- **FR-022**: O sistema DEVE manter registros ativos de ocorrências e protocolos enquanto necessário
  para acompanhamento e, após a resolução, reter apenas os dados necessários por até 2 anos,
  seguido de anonimização ou exclusão dos campos desnecessários.

### Key Entities *(include if feature involves data)*

- **Ocorrência**: serviço, bairro, rua, descrição, data/hora, status, quantidade de relatos,
  confirmações de resolução e vínculos com protocolos.
- **Protocolo**: número oficial, prestador ou órgão, ocorrência associada, data de registro e
  regra canônica versionada usada para validação.
- **Morador Afeito**: participação comunitária agregada sem dados pessoais públicos.
- **Categoria de Serviço**: água, energia, infraestrutura/prefeitura, transporte, internet,
  saúde e outras categorias municipais ou privadas.
- **Destinatário de Cobrança**: categoria, canal oficial, órgão ou prestador e origem verificável.
- **Linha do Tempo**: eventos de criação, vínculo de protocolo, confirmação comunitária,
  ação de abertura de e-mail iniciada pelo usuário e resolução.
- **Relatório Resumido**: ocorrência, bairro, rua, categoria, status, protocolo e consolidação
  comunitária preparados para compartilhamento.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: Pelo menos 95% dos visitantes conseguem consultar a ocorrência desejada usando
  bairro, categoria e status em até três interações.
- **SC-002**: Pelo menos 90% dos usuários concluem o cadastro rápido de uma ocorrência em até
  dois minutos.
- **SC-003**: 100% das tentativas de inserir o mesmo protocolo na mesma ocorrência são rejeitadas.
- **SC-004**: O sistema deve registrar o acionamento da ação de cobrança (`mailto:` disparado
  ou cópia de destinatários/texto concluída) em menos de 1 segundo e exibir imediatamente na
  tela o painel de fallback com destinatários e texto prontos para cópia com 1 clique,
  garantindo que 100% dos usuários consigam concluir a cópia ou o disparo mesmo sem cliente de
  e-mail nativo configurado.
- **SC-005**: Nenhuma ocorrência pública expõe número da residência, CPF, telefone, nome completo
  ou e-mail do morador em auditoria.
- **SC-006**: Pelo menos 90% dos usuários conseguem exportar um relatório resumido sem dados
  pessoais na primeira tentativa.
- **SC-007**: Ocorrências semelhantes são apresentadas antes da criação em pelo menos 95% dos
  casos correspondentes dentro da janela definida.
- **SC-008**: Pelo menos 85% dos participantes reconhecem que o texto padrão representa uma
  iniciativa cidadã independente.

## Assumptions

- O dashboard público não exige conta para consulta.
- Relatos e confirmações podem ser registrados sem criar perfil público, desde que sejam adotados
  controles suficientes contra duplicação de participação.
- A janela para sugerir ocorrências semelhantes é de 12 horas.
- O encerramento requer confirmação de pelo menos 70% dos participantes afetados registrados na
  ocorrência.
- A criação da ocorrência não gera envio automático de e-mail.
- Os destinatários oficiais devem ser confirmados por fonte verificável antes da publicação no
  catálogo.
- O relatório exportável pode ser compartilhado em texto ou documento simples sem dados pessoais.
