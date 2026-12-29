<!--
Relatório de Impacto da Sincronização:
- Mudança de versão: 3.1.0 -> 3.1.1
- Princípios modificados: nenhum
- Seções adicionadas: nenhuma
- Seções removidas: nenhuma
- Metadados atualizados:
  - Data de ratificação definida como 2026-12-29, conforme solicitação dos mantenedores.
- Itens pendentes: nenhum
-->

# Constituição Voz dos Bairros VGA

## Princípios Fundamentais

### I. Privacidade e LGPD desde o Projeto

O projeto DEVE coletar e processar somente os dados pessoais necessários para a
finalidade informada, documentar uma base legal e garantir tratamento seguro,
controle de acesso, retenção, correção e exclusão. Número de casa e CPF NÃO
DEVEM ser coletados, solicitados, armazenados, exportados ou registrados em logs.
Qualquer localização DEVE ser limitada ao bairro ou a uma área geral que não
revele uma residência específica. Esses controles são obrigatórios porque a
confiança dos moradores e a conformidade com a LGPD são fundamentais ao serviço.

### II. Integridade dos Registros de Serviços

Todo serviço público ou privado disponível em Varginha DEVE ser registrado com
categoria, prestador, bairro ou área geral, canal de atendimento, situação,
protocolo ou identificador quando aplicável e fonte verificável. Protocolo da
Copasa ou de qualquer outro serviço público DEVE ser validado antes da aceitação
conforme o formato canônico e as regras da organização responsável. A plataforma
DEVE impedir registros duplicados do mesmo serviço ou ocorrência, inclusive em
submissões concorrentes, e preservar proveniência suficiente para identificar se
foi aceito, rejeitado, mesclado ou atualizado. Falhas de validação e deduplicação
DEVEM retornar orientação clara e acionável, sem expor dados sensíveis.

### III. Relatórios Prontos para Órgãos Reguladores

O sistema DEVE produzir relatórios descarregáveis para organizações reguladoras,
governamentais, prestadores de serviço ou órgãos competentes em formatos
aprovados e auditáveis. As exportações DEVEM usar esquemas documentados, conter
somente campos necessários à finalidade declarada e registrar o escopo, a data,
o emissor e a versão da exportação.
Campos sensíveis DEVEM ser mascarados ou omitidos conforme a política de
exportação e os requisitos aplicáveis da LGPD.

### IV. Interface Mobile-First e Leve

A interface DEVE ser projetada primeiro para dispositivos móveis comuns, continuar
utilizável em telas pequenas e com navegação por toque e preservar os fluxos
centrais sem exigir dispositivos grandes ou especializados. A implementação
DEVE evitar frameworks, ativos, scripts, transferências e processos desnecessários
e DEVE fornecer feedback legível em conexões lentas ou instáveis.

### V. Persistência com Provider Trocável

A persistência DEVE usar uma abstração compatível com troca de provider sem
exigir alterações espalhadas pela aplicação. A tecnologia de persistência DEVE
ser escolhida e documentada no plano de implementação conforme as necessidades
do projeto. Consultas específicas de um provider NÃO DEVEM ser espalhadas em
serviços, controladores ou componentes; quando inevitáveis, DEVEM ficar isoladas
em uma implementação de infraestrutura substituível e coberta por testes de
contrato. Essa flexibilidade evita acoplamento desnecessário sem abrir mão da
capacidade de migração e validação.

### VI. Todas as Regras de Negócio Precisam de Teste Unitário

Toda regra de negócio DEVE possuir pelo menos um teste unitário que demonstre seu
comportamento esperado. Casos válidos, limites, entradas inválidas e falhas
DEMONSTRÁVEIS DEVERÃO estar cobertos por testes focados. O teste DEVE validar o
resultado da regra independentemente da interface, do banco de dados e de
integrações externas.

### VII. Erros de Validação com 400/422 e ProblemDetails

Entrada malformada ou inválida quanto ao formato DEVE retornar HTTP 400 Bad
Request. Quando a entrada for sintaticamente válida, mas violar uma regra
semântica de privacidade que bloqueie conteúdo pessoal proibido, a API DEVE
retornar HTTP 422 Unprocessable Content e uma mensagem educativa que oriente a
correção sem repetir nem expor o conteúdo bloqueado. Ambos os casos DEVEM usar
RFC 7807 `ProblemDetails`, identificando tipo do problema, título estável,
status e descrição acionável. Outros erros de autorização, conflito ou limite
DEVEM usar seus status HTTP documentados e o mesmo formato `ProblemDetails`.

### VIII. Dependências Novas Exigem Justificativa no Plano

Nenhuma dependência nova pode entrar no projeto sem justificativa escrita no
plano de implementação. A justificativa DEVE explicar a necessidade, alternativas
descartadas, impacto de manutenção e segurança, licença aplicável e estratégia
de substituição ou remoção. Se não houver justificativa registrada, a dependência
DEVE ser rejeitada na revisão.

### IX. Commits com Identificador do Registro

Todo commit DEVE seguir o formato `tipo(escopo): descrição #<identificador>`, em
que `tipo` identifica a natureza da mudança, `escopo` identifica o componente
afetado e `#<identificador>` referencia o registro rastreável da demanda. Exemplos:
`feat(protocolos): validar formato da Copasa #123`; `fix(exportacao): corrigir
campos LGPD #124`. Commits sem o identificador do registro NÃO DEVEM ser aceitos.

### X. Cobertura dos Serviços de Varginha

A plataforma DEVE representar todos os serviços públicos e privados relevantes
para Varginha sem restringir o escopo funcional à Copasa ou à água. Cada serviço
DEVE indicar seu tipo, prestador, área atendida, forma de contato, fase de
funcionamento e fonte oficial ou verificável. Dados de terceiros NÃO PODEM ser
apresentados como confirmação oficial sem origem identificada. A adição ou
remoção de uma categoria exige atualização documentada dos requisitos, testes,
modelos de dados e relatórios afetados.

### XI. Ação de E-mail Iniciada pelo Usuário

A plataforma NÃO DEVE enviar e-mails em nome do usuário. Ela DEVE, mediante ação
explícita do usuário, abrir o cliente de e-mail configurado no dispositivo com
destinatário, assunto e corpo predefinidos. O texto padrão DEVE cobrar do órgão
responsável uma resposta ou providência clara, sem ameaças, difamação, dados
privados desnecessários ou afirmações não comprovadas. O usuário DEVE poder
revisar, editar e cancelar o conteúdo antes do envio no próprio cliente.
A plataforma pode registrar apenas o fato de que a ação foi iniciada, nunca
garantir entrega, confirmar leitura ou afirmar que o e-mail foi enviado.

## Minimização de Dados e Conformidade com a LGPD

O sistema DEVE manter inventário e política de retenção para todo campo pessoal
ou potencialmente identificável. Coleta e registro em logs DEVEM seguir
limitação de finalidade e minimização de dados. Precisão de localização DEVE
ficar limitada ao necessário para encaminhar e analisar uma ocorrência de
serviço público. Acesso e exportação DEVEM usar permissões por função e serem
revisados periodicamente. Dados pessoais DEVEM ser protegidos em trânsito e em
repouso. Endereços de e-mail DEVEM integrar o inventário com finalidade,
consentimento ou base legal, retenção e preferência de revogação documentados.
O endereço do cliente de e-mail não autoriza a plataforma a agir como remetente;
a entrega permanece sob controle do usuário e do provedor escolhido por ele.
Incidentes ou exceções de conformidade DEVEM seguir resposta documentada.

## Governança de Protocolos e Relatórios

Formatos e regras dos serviços públicos e privados de Varginha, chaves de
deduplicação, esquemas de exportação e mapeamentos regulatórios DEVEM ser
versionados e testáveis. Isso inclui regras da Copasa e de água, sem limitar o
alcance a elas. Mudanças nessas regras exigem justificativa documentada,
migração compatível ou período de descontinuação e verificação antes da
publicação. Relatórios DEVEM ser reproduzíveis a partir dos registros
preservados, sem reter dados pessoais desnecessários.

## Cobertura Municipal de Serviços

O catálogo DEVE cobrir serviços públicos e privados relevantes para Varginha,
incluindo água, energia, saneamento, saúde, transporte, educação, segurança,
comércio, assistência social e demais categorias definidas e aprovadas pelos
mantenedores. Toda categoria DEVE possuir responsável, fonte de dados, validade,
regras de atualização e procedimento para correção de informações incorretas.
Serviços indisponíveis ou descontinuados DEVEM ser marcados como tais em vez de
removidos silenciosamente. Informações temporárias ou emergenciais DEVEM indicar
data de início, vigência e fonte.

## Abertura do Cliente de E-mail pelo Usuário

A plataforma DEVE fornecer um modelo padrão de cobrança, neutro e respeitoso,
identificando o serviço afetado, a ocorrência ou protocolo, o órgão responsável
e a providência solicitada. O destinatário deve apontar para o canal oficial
verificável do órgão ou prestador. O acionamento DEVE usar o mecanismo nativo
do dispositivo e NÃO PODE tentar enviar silenciosamente nem adicionar anexos ou
conteúdo oculto. Quando o dispositivo não tiver cliente de e-mail configurado,
a interface DEVE informar essa condição sem alegar que a mensagem foi enviada.
Assunto, corpo e destinatário DEVEM minimizar dados pessoais e permitir edição
pelo usuário antes da confirmação no aplicativo de e-mail.

## Fluxo de Desenvolvimento

1. Toda mudança DEVE identificar os requisitos afetados de privacidade,
   cobertura municipal de serviços, protocolos, exportação e persistência,
   validação, e-mails e experiência móvel.
2. Pull requests DEVEM incluir testes unitários focados e uma avaliação breve
   do impacto de conformidade em dados, relatórios ou abertura do cliente de e-mail.
3. A revisão DEVE rejeitar coleta, armazenamento, registro em log ou exportação
   de número de casa ou CPF.
4. Nenhuma dependência pode ser adicionada sem justificativa escrita no plano.
5. Erros de formato/estrutura de API DEVEM usar 400 `ProblemDetails`; bloqueios
   semânticos de privacidade DEVEM usar 422 `ProblemDetails`, com mensagem
   educativa e sem repetir o conteúdo bloqueado.
6. Regras de privacidade, integridade dos registros de serviços e ações de
   e-mail iniciadas pelo usuário DEVEM ser revalidadas antes da publicação.
7. Se um plano contradisser esta constituição, o plano DEVE ser alterado; esta
   constituição prevalece e NÃO pode ser relaxada para acomodar o plano.

## Governança

Esta constituição prevalece sobre práticas conflitantes do projeto. Alterações
exigem justificativa escrita, atualização da versão, revisão desta constituição
e aprovação dos mantenedores. Toda alteração DEVE incluir orientação de migração
e impacto de conformidade quando dados, regras ou interfaces existentes forem
afetados.

A aplicação da política de versionamento semântica é obrigatória:

- MAJOR: remoção ou redefinição incompatível de um princípio fundamental ou
  requisito obrigatório de privacidade, protocolo, exportação, persistência,
  validação, interface ou governança.
- MINOR: novo princípio ou expansão material de uma seção ou regra obrigatória.
- PATCH: esclarecimento ou refinamento não semântico.

Os mantenedores DEVEM realizar uma revisão de conformidade ao menos anualmente
e após mudanças no escopo da LGPD, no tratamento de serviços públicos ou
privados de Varginha, no acionamento de e-mails pelo usuário, nos requisitos de
relatórios ou nos fluxos de dados pessoais. Qualquer conclusão que contrarie uma
regra obrigatória bloqueia a entrega até a correção ou a alteração formal desta
constituição.

**Versão**: 3.1.1 | **Ratificada**: 2026-12-29 | **Última alteração**: 2026-12-29
