# HBS Engineering v2 — Especificação de implementação

> Documento para o Claude Code implementar a nova arquitetura do HBS Engineering (portal de gestão em https://hbs-portal-gestao.vercel.app).
> Referência visual: arquivo de design "HBS Engineering — Nova arquitetura" (13 telas). Se houver imagens exportadas dele na pasta `docs/design/`, use como referência de layout.

---

## 0. Como trabalhar (leia antes de tudo)

### Regras que não podem ser quebradas
1. **Não apague dados nem tabelas.** Não faça `DROP`, `DELETE` em massa nem renomeie colunas existentes.
2. **Nenhuma migração sem aprovação.** Se precisar de campo ou tabela nova, escreva a migração, explique o motivo e **pare para eu aprovar**.
3. **Não remova funcionalidades.** O que sai da tela principal é **movido ou escondido** (ver seção 11), nunca apagado do código ou do banco.
4. **Trabalhe por fases** (seção 12). Ao fim de cada fase: o build passa, as telas antigas continuam acessíveis e você me mostra o resumo do que mudou.
5. **Faça commits pequenos**, um por componente ou tela. Não faça push nem deploy sem eu pedir.

### Primeiro passo obrigatório: mapear o que já existe
Antes de escrever código, entregue um relatório curto com:
- a stack (provavelmente React + Vite + TypeScript + Tailwind + shadcn/ui + Supabase, porque o app foi criado no Lovable: confirme);
- as rotas e páginas atuais;
- as tabelas e campos de **clientes, imóveis, serviços/trabalhos, etapas, tarefas, documentos, modelos de documento, contratos, parcelas/cobranças, pagamentos, histórico/eventos**;
- como funciona hoje a geração de documentos (biblioteca de PDF, modelos);
- se já existe alguma integração de IA;
- uma tabela "**tela nova → dados que já existem → o que falta**".

Só comece a Fase 1 depois que eu aprovar esse mapeamento.

---

## 1. Princípio do produto

**Cliente → Trabalho → Documentos → Tarefas → Financeiro → Histórico.**

O **Trabalho** é o centro da operação. Tudo que pertence a um serviço é visto e resolvido **dentro da página do trabalho**, sem navegar entre módulos.

Toda tela precisa responder, visualmente:
1. Onde estou? (item ativo no menu + trilha no topo)
2. O que estou vendo? (uma frase curta abaixo do título)
3. O que precisa da minha atenção? (cores de status)
4. Qual é a próxima ação? (faixa "Próximo passo" ou botão na própria linha)
5. Como concluo? (botão com verbo claro)

Critérios obrigatórios:
- nenhuma ação importante leva mais de 3 passos;
- nenhuma informação aparece sem contexto ou sem ação;
- funciona para quem nunca recebeu treinamento;
- não é um ERP genérico: o foco é engenharia, inspeção, laudos, regularização e serviços técnicos.

Na interface, o termo é sempre **"Trabalho"** (não "Serviço"). No banco, mantenha os nomes atuais e traduza só na camada de UI.

---

## 2. Navegação e rotas

### Menu principal (5 itens fixos)
| Item | Rota | Conteúdo |
|---|---|---|
| Início | `/` | Só o que pede ação hoje |
| Clientes | `/clientes`, `/clientes/:id` | Lista e ficha do cliente |
| Trabalhos | `/trabalhos`, `/trabalhos/:id` | Lista e página do trabalho |
| Financeiro | `/financeiro` | Cobranças por situação |
| Comando HBS | abre o painel do Comando (`/comando` como fallback) | Única entrada da IA |

Áreas secundárias, no **rodapé do menu**:
- **Relatórios** (`/relatorios`): fluxo de caixa, despesas, comissões, repasses, lançamentos, histórico geral.
- **Configurações** (`/configuracoes`): modelos de documento, tipos de serviço (etapas, checklist e parcelas padrão), equipe, dados da empresa.
- Usuário logado (avatar, nome e cargo).

Atalho de teclado: **Ctrl/Cmd + K** abre o Comando HBS.

### Rotas antigas
Toda rota antiga continua funcionando com redirect para a equivalente nova (ex.: `/servicos/:id` → `/trabalhos/:id`). Liste os redirects no relatório da Fase 1.

---

## 3. Design system

### Cores
| Token | Hex | Uso |
|---|---|---|
| `navy` | `#0F1B2D` | Menu lateral, faixas de "Próximo passo", texto principal |
| `navy-2` | `#21385C` | Item ativo no menu |
| `blue` | `#1A56A6` | **Somente** ações primárias e links |
| `blue-hover` | `#154887` | Hover do botão primário |
| `bg` | `#F4F6F9` | Fundo das páginas |
| `surface` | `#FFFFFF` | Cartões |
| `border` | `#E3E8EF` | Bordas de cartão |
| `divider` | `#EDF0F4` | Linhas entre itens |
| `muted` | `#566377` | Texto secundário (contraste ≥ 4,5:1) |
| `menu-text` | `#C7D0DD` | Texto do menu |
| `menu-muted` | `#9AA8BC` | Texto secundário do menu |

### Status (um significado só, no sistema inteiro)
| Status | Fundo | Texto | Quando usar |
|---|---|---|---|
| Azul | `#EAF1FB` | `#1A56A6` | Em andamento, informação, vence em breve, enviado |
| Verde | `#E7F6EE` | `#08703F` | Concluído, aprovado, recebido, em dia |
| Amarelo | `#FEF3C7` | `#8A4B00` | Atenção: prazo hoje ou amanhã, parado, em revisão |
| Vermelho | `#FDECEC` | `#B42318` | Atraso, vencido, problema |
| Cinza | `#EEF1F5` | `#4B5768` | Rascunho, arquivado, inativo, programado |

O chip de status é uma pílula de 24 px de altura com bolinha de 6 px na cor do texto. Crie um único componente `<StatusChip tone="blue|green|yellow|red|gray">` e mapeie cada status de domínio para um tom num único arquivo (`statusTone.ts`).

### Tipografia e espaçamento
- Fonte **Inter** (400, 500, 600, 700, 800) e números tabulares (`font-variant-numeric: tabular-nums`).
- Títulos de página: 28–30 px/700. Títulos de seção: 17 px/700. Corpo: 14–15 px. Rótulo de seção: 12 px, maiúsculas, espaçamento 0,06em.
- Cartões com raio de 14 px, borda de 1 px e sem sombra pesada. Itens de lista com 14 px × 20 px de padding.
- Alvos de toque de no mínimo 44 px no celular.
- Ícones de traço com o mesmo peso (1,8). Use **lucide-react**, se já estiver no projeto. Nada de emoji.

### Botões
- **Primário** (azul): no máximo um por bloco, para a ação principal.
- **Secundário** (branco com borda): demais ações.
- O texto do botão é sempre um verbo: Abrir, Resolver, Gerar, Revisar, Aprovar, Enviar, Enviar lembrete, Registrar pagamento, Criar cobrança.

---

## 4. Componentes compartilhados

Crie antes das telas:

- **`AppShell`**: menu lateral azul-marinho de 240 px no desktop e barra inferior no celular (< 768 px).
- **`Sidebar`**: logo HBS, os 5 itens, rodapé com Relatórios, Configurações e usuário.
- **`MobileTabBar`**: Início, Clientes, **Comando (botão redondo central, elevado)**, Trabalhos, Financeiro.
- **`PageHeader`**: trilha (rótulo pequeno), título, frase de contexto e área de ações à direita.
- **`NextStepBanner`**: faixa azul-marinho com rótulo ("Comece por aqui" ou "Próximo passo"), frase, detalhe e um botão primário.
- **`StatusChip`**: ver seção 3.
- **`ActionList` / `ActionRow`**: título, linha de meta, chip e botão de ação à direita.
- **`SectionCard`**: cartão com cabeçalho (título, contador e link "Ver todos").
- **`AnchorNav`**: barra de atalhos que rola até seções da mesma página.
- **`SideDrawer`**: painel lateral de 840 px sobre a página com fundo escurecido. No celular ocupa a tela inteira.
- **`EmptyState`**: frase do que é e botão para criar. Toda lista precisa de um.

---

## 5. Tela: Início (`/`)

**Objetivo:** mostrar só o que exige decisão ou ação hoje.

Estrutura:
1. **PageHeader**: "Início · {dia da semana, data}" / "O que precisa de você hoje". À direita, 4 atalhos secundários: + Cliente, + Trabalho, + Documento, + Cobrança.
2. **NextStepBanner "Comece por aqui"**: o item mais urgente (regra abaixo), com o botão que resolve.
3. **Pendências de hoje**: tarefas e compromissos com data de hoje ou atrasados (hora, título, trabalho e cliente, botão).
4. Duas colunas: **Trabalhos atrasados ou parados** | **Documentos aguardando** (a gerar, em revisão, aguardando assinatura).
5. Duas colunas: **Próximas tarefas** (próximos 7 dias) | **Cobranças** (vencidas e as que vencem em 7 dias).

Regras:
- **Parado** = sem nenhum evento no histórico há mais de N dias (padrão: 10, configurável).
- Prioridade do "Comece por aqui": trabalho atrasado com cobrança vinculada > maior atraso > prazo hoje.
- Cada linha tem exatamente uma ação direta. Nada de cartões com números soltos, gráficos ou saldo.
- Seção vazia: mostrar "Nada pendente aqui" em uma linha, sem esconder a seção.

---

## 6. Telas: Clientes

### Lista (`/clientes`)
- Busca por nome, CPF/CNPJ, telefone, cidade ou matrícula.
- Filtros em pílula com contagem: Todos, Precisam de ação, Com trabalho ativo, Inativos.
- Tabela: **Cliente | Tipo | Cidade | Trabalho atual | Status | Próxima ação | Financeiro**.
- Ordem padrão: quem precisa de ação primeiro.
- "Próxima ação" é um link que executa ou abre a ação. "Financeiro" é um chip (Em dia, R$ X em atraso, R$ X vence dd/mm, Quitado, Sem cobrança).
- Botão primário: **Novo cliente**.

### Ficha (`/clientes/:id`)
Uma página só, **sem abas**, com `AnchorNav`:
1. Cabeçalho: avatar com iniciais, nome, tipo · cidade · cliente desde · nº de trabalhos ativos. Botões: WhatsApp, Ligar e **Novo trabalho** (primário).
2. **NextStepBanner** "Próximo passo com este cliente".
3. Coluna principal: **Trabalhos** (status e botão Abrir), **Documentos** (de todos os trabalhos, com status) e **Comunicação** (registro de WhatsApp, e-mail e ligação, com botão Registrar contato).
4. Coluna lateral: **Valores e cobranças** (barra recebido/contratado, próximas parcelas, botões Registrar pagamento e Enviar lembrete) e **Dados cadastrais** (com Editar).
5. **Histórico** completo no rodapé.

Os dados cadastrais são a fonte única: preenchem automaticamente contratos, cobranças e documentos. Nunca pedir o mesmo dado duas vezes.

---

## 7. Telas: Trabalhos (área principal)

### Lista (`/trabalhos`)
- Busca e filtros: Ativos, Atrasados, Parados, Vencem nesta semana, Meus, Concluídos.
- Tabela: **Trabalho (tipo + código) | Cliente | Status | Etapa (x de y + barra) | Responsável | Prazo | Próximo passo (botão)**.
- Ordem: atrasados, depois parados, depois por prazo.

### Página do trabalho (`/trabalhos/:id`), o coração do sistema
Uma página só, com `AnchorNav`, nesta ordem:
1. **Cabeçalho**: trilha "Trabalhos / {código}", tipo de serviço, chips de status e de prazo. Linha de meta: Cliente (link), Imóvel, Responsável, Prazo final. Botão "+ Documento".
2. **Bloco de 3 colunas**:
   - **Feito**: últimos marcos concluídos (verde).
   - **Pendente**: itens que bloqueiam o próximo passo, cada um com seu botão (Enviar lembrete, Anexar…).
   - **Próximo passo** (fundo azul-marinho): a ação seguinte, quando, e o que a libera.
3. **Etapas**: barra horizontal com todas as etapas, marcadas como feita (verde), atual (azul) ou futura (cinza), com data.
4. **Checklist da etapa atual**: itens obrigatórios da etapa (vêm do tipo de serviço) e contagem "x de y".
5. **Documentos técnicos**: lista com status e ação contextual (Continuar, Revisar, Enviar, Lembrar, Baixar). O botão "+ Novo documento" abre o `SideDrawer` (seção 8).
6. **Tarefas**: responsável, data e chip. Botão "+ Adicionar tarefa".
7. **Valores e pagamentos** (coluna lateral): barra recebido/contratado, parcelas com status, repasses e custos do trabalho, botão Registrar pagamento.
8. **Linha do tempo** (coluna lateral): eventos gerados automaticamente.

Regras:
- O **próximo passo** vem da etapa atual: primeiro item pendente do checklist ou da tarefa mais próxima. Se houver pendências bloqueando, elas aparecem em "Pendente".
- Concluir todos os itens obrigatórios do checklist habilita "Avançar etapa".
- Toda ação (documento aprovado, pagamento, etapa concluída, contato) gera evento na linha do tempo do trabalho **e** no histórico do cliente.

### Tipos de serviço (em Configurações)
Cada tipo de serviço (ex.: Usucapião extrajudicial, Laudo de inspeção predial, Retificação de área, Habite-se, Georreferenciamento, Vistoria cautelar) define as etapas, o checklist por etapa, os modelos de documento sugeridos e o plano de parcelas padrão. Criar um trabalho a partir de um tipo já traz tudo isso, e o usuário pode ajustar.
> Se isso não existir no banco hoje, proponha o modelo de dados e **pare para aprovação**.

---

## 8. Documentos técnicos (sempre dentro do trabalho)

Abrem num `SideDrawer` sobre a página do trabalho. **Não existe tela separada de documentos** (a biblioteca de modelos fica em Configurações).

### Fluxo em 6 passos (stepper clicável no topo do painel)
1. **Modelo**: modelos sugeridos para o tipo de serviço e a etapa, mais "outros modelos".
2. **Dados**: lista dos campos preenchidos automaticamente, cada um com a origem ("do cliente", "do imóvel", "da vistoria", "do trabalho"). Campos faltantes ficam destacados em amarelo.
3. **Gerar**: cria o rascunho.
4. **Revisar**: prévia do documento com os pontos a conferir destacados e edição no texto.
5. **Aprovar**: checklist de conferência, depois "Aprovar e assinar" pelo responsável técnico. Depois de aprovado, o documento não pode mais ser editado (para mudar, cria-se nova versão).
6. **Enviar**: destinatário preenchido pelo cliente, com opções Enviar por e-mail, Enviar por WhatsApp e Baixar PDF.

### Status e transições
`rascunho → em_revisao → aprovado → enviado → arquivado`
- rascunho: criado no passo 3;
- em_revisao: ao abrir o passo 4;
- aprovado: somente pelo usuário responsável técnico do trabalho (registrar quem e quando);
- enviado: ao enviar, guardar canal, destinatário e data;
- arquivado: manual ou quando o trabalho é concluído e arquivado;
- "Devolver para ajuste" volta de em_revisao para rascunho.

O status aparece no cabeçalho do painel e na lista de documentos do trabalho, com as cores da seção 3 (rascunho cinza, em revisão amarelo, aprovado verde, enviado azul, arquivado cinza).

---

## 9. Financeiro (`/financeiro`)

**Objetivo:** cobrar, receber e acompanhar. Não é painel contábil.

1. **PageHeader** com os botões **Criar cobrança** (primário) e Registrar pagamento.
2. **4 abas de situação** (cada uma mostra valor e quantidade, e ao clicar filtra a lista):
   - **Em atraso**: vencimento < hoje e não pago (aba padrão se houver itens);
   - **Próximas cobranças**: vencimento nos próximos 7 dias;
   - **A receber**: tudo em aberto, incluindo as atrasadas;
   - **Recebido no mês**: pagamentos do mês corrente.
3. **Lista de cobranças**: cliente (link), trabalho e parcela (link), chip de vencimento, valor e ações na linha:
   - em aberto: **Enviar lembrete** e **Registrar pagamento**;
   - recebido: **Ver histórico**.
4. Na aba Em atraso: botão **Enviar lembrete para todos**.
5. Rodapé discreto: "Fluxo de caixa, despesas, comissões e repasses ficam em Relatórios →".

Regras:
- Toda cobrança está ligada a um cliente e, sempre que possível, a um trabalho.
- As parcelas do contrato viram cobranças automaticamente ao criar o trabalho.
- Lembrete por WhatsApp ou e-mail com valor, vencimento e dados de pagamento, registrado no histórico.

---

## 10. Comando HBS (IA)

### Uma única entrada
Item do menu, Ctrl/Cmd+K e botão central da barra no celular abrem **o mesmo painel**. Não criar outros assistentes, agentes ou painéis de IA.

### Comportamento
1. Mostra o **contexto** atual (Início, Cliente X ou Trabalho Y), herdado da tela de onde foi aberto.
2. O usuário escreve ou escolhe uma sugestão. No celular há também botão de voz.
3. A IA identifica a área sozinha, sem pedir que o usuário escolha módulo.
4. A resposta mostra: chip da **área**, uma frase de resumo, a lista de itens (cada um com botão de ação, quando cabe) e o rodapé com a nota de segurança e o botão de confirmação.
5. **Nada é salvo ou enviado sem confirmação.** Depois de executar: mensagem "Feito", link para o resultado e **Desfazer**.

### Pedidos que precisam funcionar
| Pedido | Ação |
|---|---|
| "O que está atrasado?" | Lista trabalhos e cobranças atrasados, com botões, e oferece enviar os lembretes |
| "Crie uma cobrança para este cliente." | Monta a cobrança da próxima parcela, confirma, cria e envia |
| "Gere o documento deste trabalho." | Escolhe o modelo da etapa, preenche e abre o rascunho no painel do documento |
| "Quais trabalhos precisam de atenção?" | Lista com ação por item (só consulta) |
| "Priorize minha semana." | Propõe a agenda dia a dia e salva só com confirmação |
| "Resuma a situação financeira." | Resumo com números e ação para as vencidas |

### Implementação
- A IA chama **funções do próprio sistema** (tools), não escreve no banco diretamente: `listar_atrasados`, `listar_trabalhos_atencao`, `criar_cobranca`, `enviar_lembrete`, `gerar_documento_rascunho`, `propor_agenda`, `salvar_agenda`, `resumo_financeiro`.
- Toda função que altera dados recebe um `confirmado: true` vindo do clique do usuário e grava log (quem, quando, o quê) para permitir Desfazer.
- A chave da API fica no servidor (edge function ou backend), nunca no front.
- Se já houver integração de IA no projeto, reaproveite e me diga qual é.

---

## 11. O que sai da tela principal e para onde vai

| Antes | Depois |
|---|---|
| Barra de busca do Comando no topo | Removida (o Comando fica no menu e no Ctrl+K) |
| Cartões de números e gráficos no Início | Removidos. Os números ficam nas abas do Financeiro, com contexto |
| Saldo e resumo financeiro no Início | Financeiro e Relatórios |
| Abas da ficha do serviço | Uma página com AnchorNav |
| Tela separada de Documentos | Painel dentro do trabalho. A biblioteca de modelos vai para Configurações |
| Item "Gestão" no menu | Relatórios e Configurações, no rodapé do menu |
| Fluxo de caixa, comissões e lançamentos na 1ª tela do Financeiro | Relatórios |
| Sino de notificações | Pendências do Início |
| Alternância Lista/Por etapa em Trabalhos | Removida (só lista) |

**Nada disso é apagado do código ou do banco:** só sai da navegação principal. O que existir hoje continua acessível pela nova rota.

---

## 12. Fases de entrega

| Fase | Entrega | Pronto quando |
|---|---|---|
| 0 | Relatório de mapeamento (seção 0) | Eu aprovar |
| 1 | Design tokens, `StatusChip`, `AppShell`, `Sidebar`, `MobileTabBar`, rotas novas e redirects | Todas as telas antigas abrem dentro do novo layout |
| 2 | Página do trabalho e lista de Trabalhos | Feito, Pendente e Próximo passo corretos com dados reais |
| 3 | Documentos no `SideDrawer`, com os 6 passos e os status | Gerar, revisar, aprovar e enviar um documento real |
| 4 | Clientes (lista e ficha) | Ficha sem abas, com histórico unificado |
| 5 | Financeiro | Abas filtram, lembrete e pagamento na linha |
| 6 | Início | Todas as seções com dados reais e uma ação por linha |
| 7 | Comando HBS | Os 6 pedidos funcionam, com confirmação e Desfazer |
| 8 | Celular | Início, Trabalho e Comando revisados em 390 px |

Se uma fase precisar de migração, a migração vira uma subfase separada com aprovação.

---

## 13. Checklist de qualidade (rodar ao fim de cada fase)

- [ ] Cada tela responde: onde estou, o que vejo, o que pede atenção, qual a próxima ação.
- [ ] Nenhuma ação importante leva mais de 3 cliques.
- [ ] As cores de status seguem a tabela da seção 3, sem exceções.
- [ ] Todo botão tem texto com verbo, e há no máximo um primário por bloco.
- [ ] Toda lista tem estado vazio.
- [ ] Contraste de texto ≥ 4,5:1, e foco visível no teclado.
- [ ] No celular (390 px) nada estoura a largura e os alvos de toque têm ≥ 44 px.
- [ ] Nenhum dado foi apagado e nenhuma migração rodou sem aprovação.
- [ ] Build e lint passam, e o TypeScript não tem erros.

---

## 14. Fora do escopo agora
- Integração real de assinatura digital (por ora: aprovação interna registrada).
- Emissão de boleto ou Pix por banco (por ora: dados de pagamento no texto da cobrança).
- Contabilidade, DRE e notas fiscais.

Se algum desses já existir no sistema, mantenha funcionando como está.
