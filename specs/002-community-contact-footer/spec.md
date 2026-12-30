# Feature Specification: Canal de Contato/Sugestões da Comunidade e Rodapé Institucional

**Feature Branch**: `002-community-contact-footer`

**Created**: 2026-12-30

**Status**: Draft

**Input**: User description: "Adicionar canal de contato/sugestões da comunidade e rodapé institucional com crédito do projeto e link para o GitHub na plataforma Voz dos Bairros VGA: Permitir que os moradores de Varginha enviem sugestões de melhoria, novos bairros/categorias ou relatos de problemas na própria plataforma, além de adicionar um rodapé institucional fixo/global que reforce a transparência, a natureza comunitária do projeto e dê acesso direto ao código-fonte aberto no GitHub."

## Clarifications

### Session 2026-12-30

- Q: Qual mecanismo deve ser adotado para o canal de contato e sugestões? → A: Duas opções claras na mesma área: (1) formulário direto na plataforma com Assunto/Categoria, Mensagem obrigatória e Contato opcional para retorno (armazenado internamente de forma restrita, nunca exibido publicamente, com verificação anti-spam e limite de 3 envios por dia por origem anônima) e (2) envio por e-mail direto iniciado pelo usuário exibindo o endereço oficial de sugestões, botão para abrir o aplicativo de e-mail pré-preenchido e botão de copiar e-mail com 1 clique.
- Q: Qual texto/autoria de crédito institucional deve constar no rodapé? → A: Exibir o texto exato `"Voz dos Bairros VGA - Feito com IA, café e indignação"`, acompanhado do link para o repositório oficial no GitHub (`https://github.com/alexhctp/voz-dos-bairros-vga`), link rápido para Contato/Sugestões e manutenção do aviso de iniciativa cidadã independente.
- Q: Onde o canal de contato e sugestões deve ficar acessível? → A: Em uma página dedicada de Contato e Sugestões acessível tanto pelo menu principal quanto pelo rodapé global.
- Q: Quais padrões de dados pessoais devem ser bloqueados automaticamente no campo Mensagem do formulário de sugestões? → A: Bloqueio focado em dados sensíveis proibidos: rejeitar CPF e endereço/número residencial (incluindo marcadores de endereço pessoal), permitindo citar e-mail ou telefone institucional de órgãos ao sugerir novos serviços, já que as sugestões são internas e nunca exibidas publicamente.
- Q: Qual formato o campo Contato opcional para retorno deve aceitar quando preenchido pelo morador? → A: Texto curto flexível (até 160 caracteres) aceitando e-mail, telefone/WhatsApp ou perfil social do interessado, mantendo o bloqueio de CPF e endereço/número residencial.
- Q: Qual prazo de retenção LGPD deve ser aplicado para limpar automaticamente o Contato opcional para retorno e as Sugestões internas? → A: 180 dias para limpar o contato opcional de retorno e 365 dias (1 ano) para excluir a sugestão interna completa, mantendo a janela curta de 24 horas para os registros efêmeros anti-abuso.

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Visualizar rodapé institucional global com crédito e acesso ao GitHub (Priority: P1)

Qualquer visitante, em qualquer página pública da plataforma, visualiza um rodapé
institucional fixo/global que apresenta o crédito oficial do projeto
(`"Voz dos Bairros VGA - Feito com IA, café e indignação"`), mantém o aviso constitucional de
iniciativa cidadã independente (sem vínculo com a Prefeitura ou concessionárias), exibe os
avisos de privacidade e disponibilidade, e oferece links claros para o repositório aberto no
GitHub e para a área de Contato e Sugestões.

**Why this priority**: Reforça a transparência, a identidade comunitária e o caráter aberto e
auditável da plataforma em todas as telas, aumentando a confiança dos moradores de Varginha.

**Independent Test**: Um visitante acessa qualquer página pública em celular ou computador,
rola até o rodapé, confirma a presença do texto exato de crédito, do aviso de iniciativa
cidadã independente, do link funcional para Contato/Sugestões e do link acessível para o
repositório público no GitHub abrindo em nova aba com segurança.

**Acceptance Scenarios**:

1. **Given** que um visitante acessa qualquer página pública da plataforma, **When** visualiza
   o rodapé global, **Then** encontra o texto exato `"Voz dos Bairros VGA - Feito com IA, café e indignação"`,
   o aviso de iniciativa cidadã independente (sem vínculo com a Prefeitura ou concessionárias),
   os avisos de privacidade (LGPD) e operação best-effort, o link para Contato/Sugestões e o
   link para o repositório oficial do projeto no GitHub.
2. **Given** que o visitante aciona o link do GitHub no rodapé, **When** o destino é aberto,
   **Then** o repositório público (`https://github.com/alexhctp/voz-dos-bairros-vga`) abre em
   uma nova aba de forma segura, sem substituir a página atual, e possui rótulo compreensível
   para leitores de tela.
3. **Given** que o visitante navega em uma tela pequena de celular, **When** visualiza o rodapé
   global, **Then** todos os textos e links permanecem legíveis, bem organizados, sem rolagem
   horizontal e com áreas de toque confortáveis.

---

### User Story 2 - Enviar sugestão ou relato da plataforma pelo formulário comunitário (Priority: P1)

Um morador de Varginha acessa a área dedicada de Contato e Sugestões (pelo menu principal ou
pelo rodapé), seleciona o assunto/categoria da contribuição (Sugestão de melhoria, Novo
bairro/serviço, Reportar erro ou Outro), escreve sua mensagem obrigatória e, se desejar
receber resposta, informa opcionalmente um meio de contato sabendo explicitamente que ele não
será divulgado publicamente. Após concluir a verificação anti-spam, a sugestão é registrada de
forma segura para leitura interna dos mantenedores, sem aparecer no painel público nem em
relatórios.

**Why this priority**: Permite que qualquer morador contribua com novos bairros, categorias,
melhorias e relatos de problemas da própria plataforma sem precisar de conta nem aplicativo de
e-mail configurado.

**Independent Test**: Um visitante sem login acessa a página de Contato e Sugestões, preenche
assunto e mensagem válida (com ou sem contato opcional), conclui a verificação anti-spam,
submete o formulário e recebe confirmação clara de recebimento, verificando que a sugestão
não aparece no painel público nem em exportações.

**Acceptance Scenarios**:

1. **Given** que um visitante acessa a área de Contato e Sugestões pelo menu principal ou pelo
   rodapé, **When** visualiza o formulário direto, **Then** encontra os campos de
   Assunto/Categoria (`Sugestão de melhoria`, `Novo bairro/serviço`, `Reportar erro`, `Outro`),
   Mensagem obrigatória, Contato opcional para retorno (com aviso explícito de que não será
   divulgado) e aviso claro orientando a não informar CPF, endereço residencial completo ou
   dados sensíveis.
2. **Given** que o visitante preenche assunto válido, mensagem dentro do tamanho permitido e
   conclui a verificação anti-spam, **When** envia o formulário, **Then** a sugestão é salva
   internamente para leitura administrativa, o visitante recebe confirmação clara e a sugestão
   não é exposta no painel público nem em relatórios ou consultas públicas.
3. **Given** que o visitante omite um campo obrigatório ou informa uma mensagem curta demais ou
   longa demais, **When** tenta enviar o formulário, **Then** a plataforma recusa o envio e
   exibe mensagem objetiva indicando o ajuste necessário de formato.
4. **Given** que o visitante inclui CPF ou número/endereço residencial na
   mensagem, **When** tenta enviar o formulário, **Then** a plataforma bloqueia o registro sem
   armazenar os dados e exibe orientação educativa para remover a informação pessoal, sem
   repetir o valor bloqueado; se o morador citar apenas telefone ou e-mail institucional de um
   órgão ao sugerir um novo serviço, o envio é aceito normalmente.
5. **Given** que o visitante não conclui a verificação anti-spam ou ultrapassa o limite de 3
   envios de sugestão por dia a partir da mesma origem anônima, **When** tenta enviar outra
   sugestão, **Then** o envio é recusado com aviso claro e respeitoso sobre a verificação ou o
   limite diário atingido.

---

### User Story 3 - Entrar em contato por e-mail direto iniciado pelo morador (Priority: P2)

Um morador que prefere enviar uma mensagem diretamente pelo seu próprio aplicativo de e-mail
encontra, na mesma área de Contato e Sugestões, o endereço oficial de sugestões do projeto,
um botão para abrir seu aplicativo de e-mail já com destinatário e assunto pré-preenchidos, e
um botão de "Copiar e-mail" com 1 clique para uso imediato caso não tenha cliente de e-mail
configurado no dispositivo.

**Why this priority**: Oferece uma alternativa prática e transparente que respeita integralmente
o princípio de e-mail iniciado pelo usuário, sem envio automático pela plataforma e com
alternativa imediata em celulares ou computadores sem aplicativo de e-mail configurado.

**Independent Test**: Um visitante acessa a página de Contato e Sugestões, visualiza o endereço
oficial de e-mail do projeto, aciona o botão de abrir o aplicativo de e-mail pré-preenchido e
testa o botão "Copiar e-mail", recebendo feedback claro de cópia sem qualquer afirmação de
envio automático.

**Acceptance Scenarios**:

1. **Given** que o visitante está na área de Contato e Sugestões com o endereço oficial de
   e-mail configurado, **When** visualiza a opção de envio por e-mail direto, **Then** vê o
   endereço oficial exibido claramente, um botão para abrir o aplicativo de e-mail do
   dispositivo pré-preenchido (destinatário e assunto editáveis) e um botão "Copiar e-mail"
   com 1 clique.
2. **Given** que o visitante aciona o botão "Copiar e-mail", **When** a ação é executada,
   **Then** o endereço de e-mail é copiado para a área de transferência e uma confirmação visual
   e acessível é exibida na tela.
3. **Given** que o visitante aciona o botão de abrir o aplicativo de e-mail, **When** o cliente
   do dispositivo é acionado (ou não existe cliente configurado), **Then** a plataforma nunca
   afirma que o e-mail foi enviado, entregue ou lido, mantendo visível a opção de cópia manual.

---

### Edge Cases

- **Morador confundindo sugestão da plataforma com ocorrência de serviço público**: A página de
  Contato e Sugestões deve destacar de forma amigável que reclamações sobre água, buracos,
  iluminação ou outros serviços públicos dos bairros devem ser registradas no fluxo de
  ocorrências (com atalho direto), e que o canal não substitui atendimento de emergência nem
  canais oficiais da Prefeitura ou concessionárias.
- **Endereço oficial de e-mail não configurado no ambiente**: A plataforma não pode exibir um
  endereço inventado nem um botão quebrado; quando o endereço institucional não estiver
  configurado, o bloco de e-mail direto deve informar que o contato por e-mail está
  temporariamente indisponível e orientar o uso do formulário direto ou do repositório oficial
  no GitHub.
- **Dispositivo sem suporte a cópia automática ou sem cliente de e-mail**: O endereço oficial
  deve permanecer visível em texto selecionável para cópia manual caso a cópia automática não
  seja suportada pelo navegador.
- **Tentativa de preenchimento com dados sensíveis proibidos na mensagem**: Mensagens contendo
  CPF ou número/endereço residencial devem ser bloqueadas com orientação educativa e sem
  repetição do conteúdo bloqueado; referências a telefone ou e-mail institucional de órgãos
  públicos/prestadores (por exemplo, ao sugerir um novo serviço) são permitidas porque a
  sugestão é estritamente interna e nunca exibida publicamente. O campo de retorno opcional
  também rejeita CPF e número residencial.
- **Limite diário de envios (anti-abuso)**: A 4ª tentativa de envio no mesmo dia a partir da
  mesma origem anônima deve ser recusada com mensagem clara informando o limite de 3 envios por
  dia, preservando o anonimato diário da origem sem armazenar endereço IP em texto puro.
- **Reenvio consecutivo após erro ou sucesso**: Após cada tentativa de envio do formulário, o
  desafio anti-spam deve ser reiniciado para evitar reutilização de comprovação expirada ou já
  consumida.
- **Conexões lentas ou telas muito estreitas (320 px)**: O rodapé global, os links externos, o
  endereço de e-mail e o formulário devem continuar legíveis e operáveis sem cortes nem
  sobreposição.

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: A plataforma MUST disponibilizar uma página dedicada de **Contato e Sugestões**,
  acessível a partir do menu principal de navegação e do rodapé global em todas as páginas
  públicas.
- **FR-002**: A página de Contato e Sugestões MUST apresentar claramente duas opções de
  contato: (1) formulário direto na plataforma e (2) envio por e-mail direto iniciado pelo
  morador.
- **FR-003**: A página de Contato e Sugestões MUST orientar claramente a finalidade do canal
  (sugestões de melhoria, novos bairros ou categorias/serviços, relatos de problemas na
  plataforma e outros contatos sobre o projeto), incluir atalho visível para registrar
  ocorrências de serviços públicos e esclarecer que o canal não substitui atendimento de
  emergência nem canais oficiais da Prefeitura ou concessionárias.
- **FR-004**: O formulário direto na plataforma MUST conter os campos:
  - **Assunto/Categoria** (obrigatório, selecionável entre: `Sugestão de melhoria`,
    `Novo bairro/serviço`, `Reportar erro`, `Outro`);
  - **Mensagem** (obrigatória, com validação de comprimento mínimo de 10 caracteres e máximo de
    2.000 caracteres);
  - **Contato opcional para retorno** (opcional, texto curto flexível de até 160 caracteres —
    podendo conter e-mail, telefone/WhatsApp ou perfil social do próprio interessado — com
    aviso explícito junto ao campo informando que o dado é usado exclusivamente para eventual
    retorno dos mantenedores e nunca será divulgado publicamente).
- **FR-005**: As sugestões válidas enviadas pelo formulário MUST ser persistidas internamente
  em armazenamento separado para leitura administrativa, e NEVER exibidas no painel público,
  em páginas públicas de ocorrências ou em exportações e resumos públicos.
- **FR-006**: O envio pelo formulário direto MUST exigir verificação anti-spam obrigatória e
  aplicar limite de frequência por origem anônima diária de no máximo **3 envios por dia**,
  rejeitando solicitações sem verificação válida ou acima do limite com feedback claro e
  acionável.
- **FR-007**: O formulário direto MUST validar formato e privacidade antes de persistir:
  - Campos obrigatórios ausentes, assunto inválido ou mensagem/contato fora dos limites de
    tamanho MUST ser rejeitados com erro de validação de formato claro e acionável;
  - A página MUST exibir aviso explícito orientando o morador a não informar CPF, endereço
    residencial completo ou dados sensíveis na sugestão;
  - Mensagens que contenham CPF ou número/endereço residencial (incluindo marcadores de
    endereço pessoal) — bem como qualquer tentativa de informar CPF ou número residencial no
    campo de contato opcional — MUST ser bloqueadas por regra semântica de privacidade, com
    mensagem educativa orientando a correção sem armazenar nem ecoar o valor bloqueado;
    citações a e-mail ou telefone institucional de órgãos públicos/prestadores no campo
    Mensagem são permitidas para viabilizar sugestões de novos serviços;
  - Quando o campo opcional de retorno for preenchido, o valor MUST ser restrito apenas à
    leitura administrativa, sujeito a política documentada de retenção e eliminação periódica
    (LGPD), e jamais registrado em logs públicos ou exposto externamente.
- **FR-008**: A opção de envio por e-mail direto MUST exibir o endereço de e-mail oficial de
  sugestões configurado pelos mantenedores, oferecer um botão para abrir o aplicativo de
  e-mail do dispositivo do morador com destinatário e assunto pré-preenchidos (editáveis pelo
  usuário) e um botão **"Copiar e-mail"** com 1 clique e feedback acessível de cópia. A
  plataforma NEVER deve enviar e-mails automaticamente nem afirmar envio, entrega ou leitura.
- **FR-009**: Quando o endereço de e-mail oficial de sugestões não estiver configurado no
  ambiente, a opção de e-mail direto MUST ocultar ou desativar o acionamento de forma limpa,
  sem exibir endereço fictício, orientando o visitante a utilizar o formulário direto ou o
  repositório no GitHub.
- **FR-010**: A plataforma MUST exibir em todas as páginas públicas um **rodapé institucional
  global**, projetado em formato mobile-first, responsivo e legível em telas pequenas, contendo:
  - o texto exato **`"Voz dos Bairros VGA - Feito com IA, café e indignação"`**;
  - o aviso constitucional de iniciativa cidadã independente (sem vínculo com a Prefeitura de
    Varginha, órgãos públicos ou concessionárias), o lembrete de privacidade (LGPD) e o aviso
    de operação em modo best-effort;
  - link clicável para a página oficial do projeto no **GitHub**
    (`https://github.com/alexhctp/voz-dos-bairros-vga`), abrindo em nova aba de forma segura e
    com texto/descrição acessível para leitores de tela;
  - link rápido para a área de **Contato e Sugestões**.
- **FR-011**: Todos os registros de sugestões internas e eventos de controle de frequência
  associados ao formulário MUST respeitar minimização de dados e retenção limitada conforme a
  LGPD, eliminando automaticamente dados expirados de controle anti-abuso após 24 horas,
  removendo o contato opcional de retorno após **180 dias** e excluindo a sugestão interna
  completa após **365 dias (1 ano)** (ou antes, mediante solicitação).

### Key Entities *(include if feature involves data)*

- **Sugestão Comunitária**: Registro interno enviado por um morador pelo formulário de Contato
  e Sugestões. Possui identificador único, assunto/categoria (`Sugestão de melhoria`,
  `Novo bairro/serviço`, `Reportar erro`, `Outro`), texto da mensagem sanitizado e validado
  contra dados proibidos, contato opcional para retorno (estritamente restrito à leitura
  administrativa, opcional e sujeito à retenção limitada), data de criação e prazo de
  expiração/minimização. Nunca é exposto em telas ou relatórios públicos.
- **Registro Efêmero de Controle Anti-Abuso de Sugestões**: Evento temporário vinculado apenas
  a um identificador diário anônimo derivado da origem da requisição, utilizado exclusivamente
  para fazer cumprir o limite de 3 envios por dia sem armazenar endereços IP em texto puro,
  com expiração automática ao final da janela de retenção curta.
- **Metadados Institucionais e de Contato**: Informações públicas exibidas no rodapé global e
  na página de Contato e Sugestões — texto de crédito institucional, avisos de independência,
  privacidade e disponibilidade, link do repositório oficial no GitHub e endereço de e-mail
  oficial de sugestões configurável pelos mantenedores.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: 100% das páginas públicas exibem o rodapé global com o texto exato
  `"Voz dos Bairros VGA - Feito com IA, café e indignação"`, o aviso de iniciativa cidadã
  independente, o link funcional para o GitHub em nova aba e o link para Contato e Sugestões.
- **SC-002**: Um morador consegue acessar a área de Contato e Sugestões a partir do menu
  principal ou do rodapé e concluir o envio de uma sugestão (pelo formulário ou copiando o
  e-mail oficial) em menos de 1 minuto, sem precisar criar conta.
- **SC-003**: 100% das tentativas de envio do formulário sem verificação anti-spam válida,
  acima do limite de 3 envios por dia por origem anônima ou contendo CPF/número residencial na
  mensagem são bloqueadas com mensagem clara e sem persistência dos dados rejeitados.
- **SC-004**: 0% das sugestões registradas e 0% dos contatos opcionais para retorno aparecem em
  páginas públicas, rankings, consultas públicas ou relatórios exportados.
- **SC-005**: 100% dos controles do rodapé global e da página de Contato e Sugestões são
  legíveis e operáveis em dispositivos móveis a partir de 320 px de largura sem rolagem
  horizontal, com feedback imediato de cópia em 1 clique no botão "Copiar e-mail".
- **SC-006**: 0% das interações realizam envio automático de e-mail pela plataforma ou afirmam
  entrega/leitura de mensagem aberta no cliente de e-mail do usuário.

## Assumptions

- O repositório oficial do projeto no GitHub é `https://github.com/alexhctp/voz-dos-bairros-vga`
  (licença `GPL-3.0-only`).
- O endereço de e-mail oficial de sugestões do projeto será informado via configuração de
  ambiente dos mantenedores (nunca inventado no código-fonte); quando ausente, a opção de
  e-mail direto degrada de forma transparente sem quebrar a página.
- A consulta das sugestões armazenadas internamente será feita pelos mantenedores diretamente
  no armazenamento restrito do projeto nesta primeira entrega; um painel administrativo
  autenticado não faz parte deste escopo.
- Como o campo "Contato opcional para retorno" é explicitamente opcional e fornecido pelo
  próprio morador para receber resposta sobre sua sugestão, a validação semântica de
  privacidade bloqueia estritamente CPF e número/endereço residencial (incluindo marcadores de
  endereço pessoal) tanto na **Mensagem** quanto no **Contato opcional**, permitindo que a
  **Mensagem** cite canais institucionais (e-mail/telefone de órgãos) ao sugerir novos serviços
  e que o **Contato opcional** aceite voluntariamente um meio de retorno do interessado sob
  aviso transparente de uso exclusivo para resposta administrativa, base legal de consentimento
  e retenção limitada pela LGPD (180 dias).
- O mecanismo de verificação anti-spam e o controle de limite diário anônimo reutilizam os
  mesmos princípios de privacidade e falha fechada já adotados no restante da plataforma.
