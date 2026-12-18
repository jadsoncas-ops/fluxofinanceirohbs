# Croquio: auditoria de facilidade de uso

Data: 17/12/2026. Base: código em `main` (commit b2d0dc2). Complementa a `auditoria-saas.md` (15/12), que trata de segurança, multiempresa e planos. Esta trata de **quão fácil é preencher e entender**.

Limite: a análise foi feita lendo o código. As telas não foram vistas logadas (o login pede a sua senha). Os pontos de celular e de visual precisam de uma passada com o sistema aberto.

## Progresso

| Item | Situação |
|------|----------|
| 1. Restante sem cliente | Feito em 17/12 (código + 2 registros corrigidos em produção) |
| 2. "HBS" fora da interface | Feito em 17/12 |
| 3. `CampoDinheiro` | Feito em 17/12: 24 campos de valor (áreas, dias e % continuam numéricos) |
| 4. Vocabulário do financeiro | Feito em 17/12: telas de fluxo; Categorias e importação ainda dizem "lançamento" |
| 5. Repasse como regra do trabalho | Feito em 18/12: regra no Novo trabalho e na ficha, repasse preso a cada parcela, "Paguei Fulano" no recebimento. Repasses antigos lançados à mão continuam como estavam |
| 7. Conta no recebimento e saldo calculado | Feito em 19/12: ao registrar dinheiro que já entrou ou saiu (pagamento da parcela, formulário único, edição, extrato), o sistema pergunta a conta e sugere a última usada. O saldo da conta = saldo informado + entradas − saídas ligadas a ela. Registros antigos não mudam nenhum saldo |
| 6. Porta única para dinheiro | Feito em 18/12: um formulário ("Vou receber / Vou pagar", "Já aconteceu?", parcelado) para tudo que é novo; os formulários paralelos da ficha do trabalho e do cliente saíram. Editar continua no formulário de edição |
| 8. Desfazer e lixeira | Feito em 20/12: toda exclusão feita pela pessoa (lançamento, cliente, trabalho, tarefa, conta, parceiro, documento, proposta, compromisso, avaliação e "Apagar todo o financeiro") mostra "Desfazer" por 8 s e vai para a Lixeira por 30 dias, com o que sumiu junto (parcelas, tarefas). Lixeira no rodapé do menu e em Mais. Excluir contrato continua direto (mexe na proposta e no trabalho) |
| 9. Cliente em dois níveis | Feito em 20/12: cliente novo abre no cadastro rápido (tipo, CPF/CNPJ, nome e WhatsApp) com "Completar o cadastro agora" para endereço, qualificação e donos; editar abre completo. WhatsApp num campo só com máscara, também no Novo trabalho. CNPJ completo busca nome, telefone e endereço na Receita (BrasilAPI) e só preenche o que está vazio. Falta ainda: o documento pedir na hora o que falta da qualificação (o contrato já avisa) |
| 10. Pessoas do imóvel | Feito em 20/12: "Outros proprietários" e "Participantes" viraram uma lista só, "Pessoas envolvidas", no cadastro (3º passo) e na ficha do cliente. Um botão "+ Pessoa" pergunta quem é (dono do imóvel, procurador ou representante, paga o serviço, assina os documentos, outro); dono abre a qualificação completa, os demais só nome e CPF. Papéis com nomes do dia a dia; os dados gravados não mudaram. No Novo trabalho continua "Quem são os donos deste imóvel?", que escolhe os donos daquele trabalho |
| 11. Ficha do trabalho | Feito em 20/12: em Valores, custos do trabalho e repasses ficam sempre à vista, com "+ Custo" e a linha "Fica para você, descontados repasses e custos"; "Mais detalhes" guarda só valor contratado, a receber e lucro até agora. Um modelo de navegação só: o componente de abas antigo (AbasDoTrabalho) e a lista de âncoras de 8 seções saíram. Criar trabalho só pelo assistente em 3 passos, inclusive no quadro; o diálogo antigo ficou só para editar |
| 12. Registrar pagamento | Feito em 20/12: formulário no padrão novo (rótulos em frase, campos e botões do tamanho de toque, Cancelar e Registrar). Título e perguntas mudam para pagamento quando é conta a pagar. O restante: mesma data, daqui a 1 mês ou outra data livre. "Sem data" ficou de fora: todo lançamento precisa de vencimento, senão aparece como atrasado |
| 13. Relatórios e Financeiro | Feito em 20/12: Relatórios mora só em /relatorios (rodapé do menu, Mais e busca); o endereço antigo leva para lá. O Financeiro ficou num nível só: Hoje, Resumo, A receber, A pagar, Movimentações, Contas e Parceiros, sem seletor dentro da aba |
| 14. Telas sob demanda | Feito em 20/12: 33 telas carregam só quando abertas; no primeiro acesso vêm o login e o Início. O arquivo principal caiu de 2,1 MB para 0,9 MB. Enquanto uma tela chega aparece "Carregando…" dentro do app, sem sumir o menu |
| 15. Passada no celular | Feito em 20/12 com o sistema aberto em 375 px: 22 telas conferidas, nenhuma passa da largura. A lista de Clientes (tabela de 7 colunas) ganhou cartões no celular, como a de Trabalhos. As abas dos módulos rolam até a aba atual e têm 44 px de altura para o dedo |

## Rodada 5 (18/12/2026): auditoria final

Base: código em `main` (commit 761fb16). 21 telas abertas no computador e 15 no celular (375 px), medindo rolagem, largura, áreas de toque e erros. Nenhuma tela deu erro, e nenhuma passa da largura no computador.

### Notas

| Área | Rodada 4 | Agora | O que ainda pesa |
|------|------:|------:|------------------|
| Registrar pagamento | 8,5 | **9,5** | Nada relevante. |
| Ficha do trabalho | 9,0 | **9,5** | 5,3 telas no celular; é a tela mais completa, aceitável. |
| Navegação geral | 9,0 | **9,5** | Nada relevante. |
| Cobrança pelo WhatsApp | 9,0 | **9,0** | Nada relevante. |
| Propostas | 9,0 | **9,0** | Na lista, Imprimir, Editar, Ver trabalho e Criar trabalho são links de 19 px. O detalhe da proposta ainda abre no meio da tela, com 7 botões antigos. |
| Documentos técnicos | 9,0 | **9,0** | O diálogo da Produção e o "Preencher de arquivo" ainda abrem no meio da tela. |
| Segurança das ações | 9,0 | **9,0** | Nada relevante. |
| Consistência visual | 8,5 | **9,0** | 5 janelas de formulário no meio da tela; cartões de número antigos em 7 telas; 52 textos abaixo de 12 px. |
| Repasse a parceiro | 8,5 | **9,0** | Nada relevante. |
| Lançar no financeiro | 8,5 | **9,0** | Em Cobranças e A pagar o nome é um link de 23 px; no celular o dedo erra. |
| Início | 7,5 | **9,0** | 2,5 telas no computador e 4,2 no celular. |
| Primeiro acesso | 8,0 | **9,0** | Nada relevante. |
| Agenda e tarefas | 8,5 | **8,5** | O calendário tem botões de 28 px e o evento abre no meio da tela. |
| Novo trabalho | 8,5 | **8,5** | Nada novo. |
| Clientes (lista e ficha) | 8,5 | **8,5** | A ficha melhorou (4,4 telas), mas a lista mostra os 81 clientes de uma vez: 9,5 telas no celular. A ficha passa 10 px da largura no celular. |
| Configurações | 8,0 | **8,0** | 4,3 telas no celular, tudo aberto. |
| Desempenho percebido | 8,0 | **8,0** | Arquivo principal com 0,94 MB; o gráfico do Resumo pesa 397 KB e carrega com a tela. |

**Média: 8,5 → 8,9.** O app é útil (resolve o dia: cobrar, lançar, documentar, acompanhar o trabalho), fácil (uma ação principal por tela, formulários iguais no painel lateral, desfazer em toda exclusão) e intuitivo (vocabulário do dia a dia, próximos passos sugeridos). O que resta é acabamento em telas de menor uso, não mais problema de fluxo.

### Lista final (fecha o ciclo)

Esta é a última lista de acabamento. Depois dela, as próximas melhorias vêm do uso real (o que clientes travam, pedem ou não usam), não de nova auditoria de tela.

| # | Melhoria | Esforço |
|---|----------|---------|
| 1 | **Listas longas no celular.** Clientes (81 cartões, 9,5 telas) e Trabalhos (5,8 telas): busca no topo, 20 por vez com "Mostrar mais", mais recentes primeiro. | meio dia |
| 2 | **Áreas de toque que sobraram.** Ações da lista do Comercial (19 px), linhas de Cobranças e A pagar (a linha inteira abre, não só o nome) e botões do calendário (28 px). | meio dia |
| 3 | **Últimas janelas de formulário no painel lateral.** Detalhe da proposta, diálogo da Produção, Preencher de arquivo, migração de clientes e evento do calendário. Confirmações curtas continuam no meio. | 1 dia |
| 4 | **Acabamento visual.** Os 52 textos abaixo de 12 px sobem para 12 px. Os cartões de número antigos viram a linha de resumo do topo. A ficha do cliente para de passar da largura no celular. Configurações recolhidas por seção no celular. | meio dia |
| 5 | **Gráfico do Resumo sob demanda.** Carrega só quando a tela abre o gráfico. | 1 hora |

Nota esperada depois da lista: **9,3 a 9,5**. Acima disso, só com teste de gente usando.

**Feito em 18/12, foco no computador.** Conferido em 20 telas: nenhum alvo de clique menor que 32 px (fora as caixas de marcar, que ganharam área invisível de 34 px), nenhum erro, nenhum formulário no meio da tela.
1. Áreas de clique: contratos do Comercial com botões de verdade; nomes e trabalho nas linhas de Cobranças com 32 px; links do Início, da ficha do cliente e da ficha do trabalho com 32 px; Lista/Relatório e o seletor do Quadro com 36 px; calendário com botões de 34 px.
2. Ações de linha (excluir, tirar da lista) sempre à vista no computador, discretas, acendendo ao passar o mouse.
3. Detalhe da proposta, "Para qual trabalho?" da Produção, "Conferir o que a IA leu", ligar movimentações antigas e o dia do calendário no painel lateral. No meio da tela só ficam confirmações curtas.
4. Cartões de número no padrão novo (rótulo de 13 px, valor em negrito, cores de tom), o Quadro de Trabalhos com o topo padrão, Clientes e Trabalhos mostrando 20 por vez. Letras abaixo de 12 px só nos documentos de impressão.
5. O assistente de Novo trabalho foi conferido aberto e já estava no padrão. As telas de entrada não foram vistas abertas (é preciso sair da conta).
6. O gráfico do Resumo só carrega quando a análise é aberta: a tela caiu de 397 KB para 15 KB. O eixo do gráfico mostra "R$ 30 mil" em vez de números cortados.
Extra: linhas clicáveis que não eram botão (Comercial, A pagar, Movimentações, Quadro, calendário) agora abrem pelo teclado, com contorno visível.

## Rodada 4 (18/12/2026): depois dos 9 itens da rodada 3

Base: código em `main` (commit fdb0a94). Telas vistas abertas no computador (15 telas) e no celular (Início, Financeiro, Movimentações, ficha do cliente e ficha do trabalho).

### Notas novas

| Área | Rodada 3 | Agora | O que mudou ou ainda pesa |
|------|------:|------:|---------------------------|
| Cobrança pelo WhatsApp | 9,0 | **9,0** | Sem mudança. |
| Propostas | 8,0 | **9,0** | A lista vem logo abaixo do topo; contrato e "criar trabalho" no painel lateral. |
| Documentos técnicos | 8,5 | **9,0** | Requerimento de averbação no padrão novo. |
| Ficha do trabalho | 8,5 | **9,0** | Cartório no painel lateral, um pedido só ao cliente. Pesa: 6,4 telas de rolagem no celular. |
| Navegação geral | 8,5 | **9,0** | Um "A receber" só. Pesa: o menu ainda tem "Comando Croquio", a IA central que não é usada. |
| Segurança das ações | 8,5 | **9,0** | "Excluir contrato" com texto e área de toque. |
| Agenda e tarefas | 7,5 | **8,5** | Topo padrão, filtro único, sem a faixa colorida. Pesa: botões de 28 px no calendário. |
| Consistência visual | 7,5 | **8,5** | Topo único em 8 páginas, sem rótulos em caixa alta miúda. Pesa: as 5 abas internas do Financeiro (A pagar, Movimentações, Resumo, Contas, Parceiros) seguem com o topo antigo e botões de 28 px; 14 janelas centradas. |
| Repasse a parceiro | 8,5 | **8,5** | Sem mudança. Pesa: Parceiros com botões de 28 px. |
| Lançar no financeiro | 8,5 | **8,5** | Editar movimentação no painel lateral. Pesa: Movimentações e A pagar com o topo antigo e ações de 28 px ("Pagar", "Ver trabalho", "Editar", "Excluir"). |
| Registrar pagamento | 8,5 | **8,5** | Sem mudança. Pesa: é a última janela centrada do uso diário. |
| Novo trabalho | 8,5 | **8,5** | Sem mudança. |
| Cadastro de cliente | 8,5 | **8,5** | Sem mudança. Pesa: a ficha do cliente tem 5 telas no celular, 4 campos antigos e ações que só aparecem com o mouse. |
| Configurações | 8,0 | **8,0** | Sem mudança. |
| Primeiro acesso | 6,5 | **8,0** | Campos no padrão novo. Pesa: cadastro, login e senha ainda usam o campo antigo (10 campos). |
| Desempenho percebido | 7,5 | **8,0** | 16 arquivos sem uso a menos; arquivo principal com 0,94 MB. |
| Início | 7,5 | **7,5** | Sem mudança. Pesa: 5,7 telas de rolagem no celular; cada seção mostra 8 itens. |

**Média: 8,1 → 8,5.** As telas do dia a dia estão no padrão novo. O que segura a nota agora é rolagem no celular (Início, ficha do trabalho, ficha do cliente) e as abas internas do Financeiro que ficaram no estilo antigo.

### O que vale a pena melhorar, em ordem

| # | Melhoria | Por que | Esforço |
|---|----------|---------|---------|
| 1 | **Início mais curto.** Cada seção mostra 3 itens e "Ver todos (8)". | No celular são 5,7 telas; o que importa some na rolagem. É a primeira tela do dia. | meio dia |
| 2 | **Abas do Financeiro no padrão novo.** A pagar, Movimentações, Resumo, Contas e Parceiros com o topo padrão e ações de 34 a 40 px. | Uso semanal, e são os últimos topos antigos. | 1 dia |
| 3 | **Registrar pagamento no painel lateral.** | Última janela centrada do uso diário; fica igual ao resto. | meio dia |
| 4 | **Ficha do trabalho no celular.** Linha do tempo e "Feito" recolhidos por padrão; atalhos das seções fixos no topo. | 6,4 telas de rolagem no celular. | 1 dia |
| 5 | **Ficha do cliente.** Campos novos, ações sempre visíveis, seções recolhidas no celular. | 5 telas no celular e ações que só aparecem com o mouse. | 1 dia |
| 6 | **Tirar "Comando Croquio" do menu.** O atalho Ctrl+K continua. | A IA central não é usada e ocupa um lugar fixo no menu. | 1 hora |
| 7 | **Entrada no padrão novo.** Cadastro, login, definir e esqueci a senha. | É o que quem compra vê primeiro. | meio dia |
| 8 | **Janelas centradas restantes.** Novo repasse, detalhe da movimentação, importar extrato, lixeira e trocar senha passam para o painel lateral. | Fecha a consistência. | 1 dia |

Sugestão de ordem: 1, 3 e 6 são rápidos e de efeito imediato. Depois 2, 4 e 5. Os itens 7 e 8 quando houver folga.

**Feito em 18/12, os 8 itens.** Rolagem no celular (375 px): Início 5,7 → 4,2 telas, ficha do trabalho 6,4 → 5,3, ficha do cliente 5 → 4,4.
1. Início: cada seção mostra 3 itens e "Mostrar mais N"; "Registrar contato" e "Novo documento" abrem no painel lateral.
2. Financeiro: A pagar, Movimentações, Resumo, Contas e Parceiros com o topo padrão (rótulo "Financeiro", título e uma frase), busca no campo novo, ações com 34 a 40 px e a mesma largura das outras telas.
3. Registrar pagamento abre no painel lateral, com Cancelar e Registrar no rodapé fixo.
4. Ficha do trabalho: no checklist os itens feitos ficam recolhidos ("Mostrar os feitos"), a coluna "Feito" do resumo some no celular, a linha do tempo mostra 4 eventos e documentos ficam numa linha só. Os atalhos das seções já eram fixos no topo. Títulos de página menores no celular (24 px).
5. Ficha do cliente: campos novos, lixeira das tarefas com 40 px, "Registrar contato" e "Boas-vindas" no painel lateral, valores em aberto e a pagar mostram 3, histórico mostra 6 e no celular os dados cadastrais e as pessoas ficam recolhidos.
6. "Comando Croquio" saiu do menu; Ctrl+K continua abrindo a busca e os comandos.
7. Cadastro, login, definir e esqueci a senha com os campos e o botão do padrão novo.
8. Novo repasse, detalhe da movimentação, importar extrato, lixeira e trocar senha no painel lateral. Ficam centradas só as confirmações (excluir, apagar de vez) e as janelas grandes que não são formulário (assistente, calendário, migração, proposta, preencher de arquivo, produção).

## Rodada 3 (18/12/2026): depois dos 9 itens da rodada 2

Base: código em `main` (commit ac6246c). Telas vistas abertas, com o tamanho de um celular grande: Início, Clientes, Trabalhos, ficha de um trabalho, Propostas e contratos, Financeiro, Tarefas, Agenda, Documentos técnicos, Avaliações, Cartório e Mais. O primeiro acesso foi avaliado só pelo código.

### Notas novas

| Área | Rodada 2 | Agora | O que mudou ou ainda pesa |
|------|------:|------:|---------------------------|
| Cobrança pelo WhatsApp | 7,0 | **9,0** | "Cobrar os atrasados" passa cliente por cliente, com a mensagem conferida e o contato registrado. Avisa quem já foi cobrado. |
| Documentos técnicos | 8,0 | **8,5** | Pede na hora o que falta de quem assina, e os dados técnicos estão no padrão novo. Pesa: o requerimento de averbação ainda tem 29 campos no formulário antigo. |
| Repasse a parceiro | 7,0 | **8,5** | Repasses antigos viram regra do trabalho. |
| Lançar no financeiro | 7,5 | **8,5** | Vocabulário acertado. Pesa: "Editar movimentação" (clicar num valor) ainda abre o formulário antigo. |
| Ficha do trabalho | 8,0 | **8,5** | Ações à vista no celular, parceiros e proposta no mesmo painel. Pesa: as janelas do cartório (protocolo, exigência, prorrogação, matrícula, anexar) estão no formulário antigo; "Enviar lembrete" aparece 4 vezes e "Gerar" 5; a página tem 3.700 px. |
| Navegação geral | 8,5 | **8,5** | Sem mudança. Pesa: "A receber" existe duas vezes (aba do Financeiro e a tela antiga /caixa/cobranca). |
| Novo trabalho | 8,5 | **8,5** | Sem mudança. |
| Cadastro de cliente | 8,5 | **8,5** | Sem mudança. |
| Registrar pagamento | 8,5 | **8,5** | Sem mudança. |
| Segurança das ações | 8,5 | **8,5** | Desfazer e lixeira. Pesa: "Excluir contrato" no Comercial é um ícone de 14 px, fácil de tocar sem querer. |
| Propostas | 6,0 | **8,0** | Um painel só, valor primeiro e cálculo como opção. Pesa: antes da lista há o "Trilho do negócio", 6 números, 3 jeitos de ver e o botão "Via Cérebro"; editar contrato e "virar trabalho" ainda usam o formulário antigo. |
| Configurações | 7,0 | **8,0** | Campos no padrão novo. Pesa: continua uma página longa. |
| Agenda e tarefas | 6,0 | **7,5** | Formulários no painel lateral, clique na tarefa abre ela. Pesa: o topo das duas páginas é do estilo antigo (faixa colorida "Centro do dia", frase "Uma fila simples…"), e Tarefas tem filtro duas vezes (números e etiquetas). |
| Consistência visual | 6,5 | **7,5** | Letra mínima de 12 px e os formulários do dia a dia no padrão novo. Pesa: há 3 estilos de topo de página (Financeiro novo; Comercial, Tarefas e Agenda antigos), 41 arquivos com rótulo em caixa alta miúda, 20 janelas centradas e cerca de 30 arquivos com campo antigo, quase todos em telas secundárias. |
| Início | 7,5 | **7,5** | Sem mudança. Responde "o que fazer hoje", mas tem 3.400 px de altura. |
| Desempenho percebido | 7,5 | **7,5** | Não medido nesta rodada. Há código sem uso (o Início antigo, sem rota, e as telas de rascunho do redesenho). |
| **Primeiro acesso** (nova) | — | **6,5** | É a primeira tela de quem compra, e está no formulário antigo (12 campos). Avaliado pelo código. |

**Média: 7,5 → 8,2** nas 16 áreas da rodada 2 (8,1 contando o primeiro acesso). O dia a dia está bom. O que segura a nota agora são as telas secundárias que ficaram no padrão antigo e o excesso de coisa antes do conteúdo em Comercial, Início e ficha do trabalho.

### O que vale a pena melhorar, em ordem

| # | Melhoria | Por que | Esforço |
|---|----------|---------|---------|
| 1 | **Cartório no padrão novo.** Protocolo, exigência, prorrogação, matrícula e anexar documento passam para o painel lateral. | É uso semanal na fase que mais trava o trabalho, e são as últimas janelas antigas da ficha. | 1 dia |
| 2 | **Comercial direto ao ponto.** A lista de propostas vem primeiro; "Trilho do negócio" e os 6 números viram uma linha; sai "Via Cérebro" (a IA central não é usada); "Excluir contrato" vai para o menu da proposta. | Hoje é preciso rolar uma tela inteira para chegar na primeira proposta. | 1 dia |
| 3 | **Editar movimentação, editar contrato e "virar trabalho" no padrão novo.** | São os três formulários antigos que ainda aparecem no caminho do dinheiro. | 1 dia |
| 4 | **Primeiro acesso no padrão novo.** Ver a tela aberta e passar os 12 campos para o padrão novo. | É a primeira impressão de quem compra. | meio dia a 1 dia |
| 5 | **Um "A receber" só.** A tela antiga /caixa/cobranca some; "Importar extrato" vai para a aba A receber do Financeiro. | Tira a segunda porta para a mesma coisa. | meio dia |
| 6 | **Topo de página único.** Comercial, Tarefas, Agenda, Trabalhos, Clientes e Documentos com o mesmo cabeçalho do Financeiro; saem a faixa "Centro do dia", a frase "Uma fila simples…" e o filtro repetido de Tarefas; rótulos em caixa alta miúda viram rótulos normais. | Fecha a consistência visual. | 1 dia |
| 7 | **Ficha do trabalho mais curta.** Juntar os "Enviar lembrete" do que falta num só, e os "Gerar" dos documentos numa lista com uma ação por linha. | Menos rolagem e menos botões iguais. | 1 dia |
| 8 | **Requerimento de averbação no padrão novo.** | É o maior formulário antigo que sobrou (29 campos). | 1 dia |
| 9 | **Limpeza.** Apagar o Início antigo (sem rota) e as telas de rascunho do redesenho. | Código menor, build mais rápido, menos confusão. | meio dia |

Sugestão de ordem: 1, 2 e 5 dão o maior ganho no uso diário. Depois 3 e 4, que fecham o padrão antigo no que importa. Os itens 6 a 9 entram quando houver folga.

**Feito em 18/12/2026 (os 9 itens):** cartório, anotações, boas-vindas e anexar no painel lateral; Comercial com a lista logo abaixo do topo (trilho, 6 números e "Via Cérebro" saíram; "Excluir" com texto e área de toque); editar movimentação, editar contrato e criar trabalho no painel lateral; primeiro acesso com os campos novos; /caixa/cobranca redireciona para a aba A receber do Financeiro, que ganhou busca e "Importar extrato" (a primeira aba passou a se chamar Cobranças); topo único (`CabecalhoPagina`) em Comercial, Tarefas, Calendário, Documentos, Avaliações, Cartório, Relatórios e painel de Clientes, sem rótulos em caixa alta miúda; na ficha do trabalho, o que depende do cliente vira um pedido só ("Pedir tudo ao cliente") e a lista de documentos abre pela linha; requerimento de averbação nos campos novos e empilhando no celular; 16 arquivos sem uso apagados (Início antigo, rascunhos do redesenho e componentes soltos).

## Rodada 2 (18/12/2026): depois dos 15 itens

Base: código em `main` (commit eee8d38) e as telas vistas abertas nesta semana (clientes, trabalho, financeiro, pagamento, 22 telas no celular). Proposta, documentos técnicos, agenda e configurações foram avaliados pelo código.

### Notas novas

| Área | Antes | Agora | O que mudou ou ainda pesa |
|------|------:|------:|---------------------------|
| Navegação geral | 7,0 | **8,5** | Financeiro num nível, Relatórios num lugar, nenhuma tela escondida. |
| Novo trabalho | 7,5 | **8,5** | Um caminho só (assistente em 3 passos). |
| Cadastro de cliente | 6,5 | **8,5** | Rápido em dois níveis, WhatsApp num campo, CNPJ automático, pessoas envolvidas numa lista. |
| Registrar pagamento | 6,5 | **8,5** | Padrão novo, restante com data livre, conta e repasse no mesmo lugar. |
| Segurança das ações | 5,0 | **8,5** | Desfazer em toda exclusão e lixeira de 30 dias. |
| Ficha do trabalho | 6,5 | **8,0** | Valores à vista. Pesa: ações dos documentos só aparecem com o mouse por cima (somem no celular). |
| Documentos técnicos | 8,0 | **8,0** | Fluxo bom. Pesa: o que falta (RG, estado civil) só aparece como aviso; é preciso sair para o cadastro e voltar. O formulário de dados técnicos é o maior no padrão antigo (29 campos). |
| Lançar no financeiro | 4,5 | **7,5** | Porta única, conta no recebimento, saldo calculado. Pesa: 12 telas ainda dizem "lançamento". |
| Desempenho percebido | 6,0 | **7,5** | Telas sob demanda, arquivo principal de 2,1 para 0,9 MB. |
| Início | 7,5 | **7,5** | Sem mudança. |
| Repasse a parceiro | 3,5 | **7,0** | Regra no trabalho, pago junto com a parcela. Pesa: repasses antigos, lançados à mão, não viram regra, e a ficha diz "Adicionar parceiro" mesmo com repasse. |
| Cobrança pelo WhatsApp | 7,0 | **7,0** | Mensagem pronta com Pix. Pesa: um cliente por vez, e o botão de cobrar é um ícone de 28 px. |
| Configurações | 7,0 | **7,0** | Organizada. Pesa: formulário antigo (25 campos), letras de 10 a 11 px. |
| Consistência visual | 6,0 | **6,5** | Melhorou nas telas mexidas. Ainda 32 arquivos no formulário antigo e 403 textos com 11 px ou menos. |
| **Propostas** (nova) | — | **6,0** | Dois jeitos de fazer proposta: a "Nova proposta" do Comercial (cálculo por etapas, visitas, horas, margem, impostos e comissão, no formulário antigo) e a "Proposta do trabalho" (valor direto, padrão novo). Quem só quer mandar um valor cai no formulário de cálculo. |
| **Agenda e tarefas** (nova) | — | **6,0** | Formulário antigo; editar e excluir tarefa só aparecem com o mouse por cima, então no celular não existem. |

**Média: 6,4 → 7,5.** O dinheiro deixou de ser o problema. O que segura a nota agora é o que ficou no padrão antigo (propostas, agenda, configurações) e alguns detalhes de celular.

### O que vale a pena melhorar, em ordem

| # | Melhoria | Por que | Esforço |
|---|----------|---------|---------|
| 1 | **O documento pede na hora o que falta.** Onde hoje aparece "Falta: RG, estado civil", abrir os campos ali mesmo e gravar no cadastro da pessoa. | É o que trava a entrega do documento, o ponto mais forte do app. Fecha o que ficou pendente do item 9. | 1 dia |
| 2 | **Proposta num caminho só.** "Nova proposta" começa por valor direto (como a do trabalho), com "Calcular pelo custo" (etapas, horas, margem) como opção. Formulário no padrão novo. | Quem só quer mandar um valor não precisa passar pelo cálculo. Some a segunda porta. | 1 a 2 dias |
| 3 | **Nada escondido atrás do mouse.** Editar e excluir tarefa, tirar documento da lista, excluir documento e avaliação: sempre visíveis no celular. Botões de 24 a 28 px (cobrar, contas, parceiros, movimentações) passam para 40 px. | No celular essas ações hoje não existem ou são difíceis de acertar. São 5 telas com ações ocultas e cerca de 10 com botões pequenos. | 1 dia |
| 4 | **Agenda e tarefas no padrão novo.** Criar e editar tarefa e compromisso com o mesmo formulário dos outros. | Tarefa é uso diário; hoje é a tela mais antiga do dia a dia. | 1 dia |
| 5 | **Cobrar vários de uma vez.** Em A receber, "Cobrar os atrasados": passa cliente por cliente com a mensagem pronta, abre o WhatsApp e já registra o contato. | Hoje é um por um, procurando o ícone. Cobrança é dinheiro entrando. | 1 dia |
| 6 | **Repasses antigos.** Mostrar "Parceiros" quando o trabalho já tem repasse lançado e oferecer transformar em regra. | Tira a contradição da ficha ("Adicionar parceiro" com repasse na lista). | meio dia |
| 7 | **Vocabulário que sobrou.** Trocar "lançamento" por "cobrança", "conta a pagar" ou "movimentação" nas 12 telas restantes (categorias, importação, edição). | Fecha o item 4 da primeira rodada. | meio dia |
| 8 | **Letra mínima de 12 px.** Os 403 textos de 9 a 11 px (concentrados no Comercial, Agenda, Trabalhos e Configurações) sobem para 12 a 13 px. | Leitura no celular e para quem usa óculos. | 1 dia |
| 9 | **Formulários antigos restantes.** Dados técnicos, Configurações, Avaliação, Contas e Parceiros passam para o padrão novo. | Fecha a consistência visual. Fazer junto com o que já for mexer (itens 2 e 4). | 2 a 3 dias |

Sugestão de ordem: 1, 3 e 6 são rápidos e de efeito imediato. Depois 2 e 4, que trazem junto parte do 9. Os itens 5, 7 e 8 a qualquer momento.

Limite: proposta, documentos, agenda e configurações não foram vistos abertos nesta rodada (o navegador pedia login de novo). Valem uma olhada com o sistema aberto antes de começar o item 2.

## 1. Notas por área (0 a 10)

| # | Área | Nota | Em uma frase |
|---|------|------|--------------|
| 1 | Documentos técnicos | **8,0** | O ponto mais forte: Dados → Revisar → Aprovar → Enviar, preenchimento a partir de arquivo, numeração. |
| 2 | Início | **7,5** | Responde "o que fazer hoje", com cartões numerados e links. |
| 3 | Novo trabalho (assistente de 3 passos) | **7,5** | Bom fluxo; perde força porque existem outros caminhos paralelos para a mesma coisa. |
| 4 | Navegação geral | **7,0** | 4 módulos claros; dentro do Financeiro há dois níveis (abas + seletor) e Relatórios aparece em dois lugares. |
| 5 | Cobrança pelo WhatsApp | **7,0** | Mensagem pronta com Pix; uma pessoa por vez. |
| 6 | Configurações e primeiro acesso | **7,0** | Organizado em grupos; ainda há exemplos com "HBS Engenharia" e "Limpar tudo" muito à mão. |
| 7 | Ficha do trabalho | **6,5** | Completa, mas longa (8 seções), e o dinheiro de verdade fica escondido em "Mais detalhes". |
| 8 | Cadastro de cliente | **6,5** | O CEP preenche o endereço. Mas DDD separado, sem busca por CNPJ e a qualificação jurídica no mesmo formulário do cadastro rápido. |
| 9 | Registrar pagamento | **6,5** | "Recebeu o valor todo?" é ótimo. O restante só pode ir para os próximos 3 meses, e há um bug (item 2.5). |
| 10 | Consistência visual dos formulários | **6,0** | Dois sistemas de formulário convivendo (o novo `Campo`/`Botao` e o antigo `Label`/`Input`), com rótulos em estilos diferentes. |
| 11 | Desempenho percebido | **6,0** | 5,2 MB de arquivos, nenhuma tela carregada sob demanda. |
| 12 | Segurança das ações (desfazer, excluir) | **5,0** | Só 3 ações em todo o app têm "Desfazer". |
| 13 | **Lançar no financeiro** | **4,5** | Muitas portas, muitas palavras, e o saldo das contas não conversa com os recebimentos. |
| 14 | **Repasse a parceiro** | **3,5** | Dois modelos diferentes por baixo, escondido, formulário pesado, e o novo repasse não é pago junto com a parcela. |

**Média: 6,4.** O que puxa para baixo é exatamente o que você sentiu: dinheiro e repasse.

## 2. Financeiro e repasse (o que mais pesa)

### 2.1 Há pelo menos 7 portas para registrar dinheiro, cada uma com um formulário diferente

| Por onde | Componente | Palavras que a tela usa |
|----------|-----------|-------------------------|
| + Novo › Nova cobrança | `NovoRecebimentoDialog` | Cobrança, Valor total, Forma, Vencimento |
| + Novo › Conta a pagar / Movimentações | `TransactionForm` | Entrada, Saída, Já recebi, A receber, Status |
| Trabalho › Mais detalhes › + Lançamento | formulário dentro da página | Receita, Despesa, Já recebi |
| Trabalho › Mais detalhes › Repasse a parceiro | `NovoRepasseDialog` | Repasse, Parcelas, % |
| Novo trabalho, passo 2 | `NovoServicoWizard` | Valor do trabalho, Parcelas |
| Financeiro › Importar extrato | `ImportarExtratoDialog` | — |
| Contas › Aporte/Retirada | `ContasPage` | Aporte, Retirada, Saldo |

Quem usa não sabe qual escolher, e cada uma pede os campos numa ordem diferente.

### 2.2 Nove palavras para dois conceitos

Na tela aparecem: Entrada, Saída, Receita, Despesa, A Receber, A Pagar, Cobrança, Lançamento, Movimentação. No banco, o "tipo" e a "situação" se repetem (`tipo: 'A Receber'` + `status: 'Pendente'`), e o código precisa de `statusParaTipo` para manter os dois em acordo.

**Regra proposta:** na tela só existem **A receber → Recebido** e **A pagar → Pago**. O que se cria é uma **Cobrança** ou uma **Conta a pagar**. "Lançamento", "Entrada/Saída" e "Receita/Despesa" saem da interface.

### 2.3 O saldo das contas é digitado à mão

`ContasPage` diz, no próprio código: "saldo mantido manualmente, sem vínculo com lançamentos". Ao registrar um recebimento, o saldo do banco não muda. O usuário tem que lançar duas vezes, e o número nunca bate. Para quem compra o sistema, "meu saldo está errado" é a primeira reclamação.

**Proposta:** ao marcar como recebido ou pago, perguntar "Em qual conta?" (já vem a conta principal). O saldo passa a ser calculado: saldo inicial + recebidos − pagos ± aportes e retiradas. Precisa de migração (`conta_id` no lançamento).

### 2.4 Repasse: dois modelos que não se falam

1. **Modelo antigo, amarrado à parcela** (`parentId`): quando o cliente paga, o modal de recebimento mostra "Repasses vinculados" e paga junto. É o comportamento certo.
2. **Modelo novo, amarrado ao parceiro** (`partnerId`, criado pelo `NovoRepasseDialog`): nunca grava `parentId`. Resultado: o repasse novo **não aparece** no recebimento da parcela e precisa ser lembrado e pago à parte, com datas próprias digitadas.

Além disso:
- fica escondido em Trabalho › Valores › **Mais detalhes**;
- se o parceiro não existe, o link manda para outra tela e **perde o que já foi preenchido**;
- cada parcela pede 4 campos (descrição, %, valor, data), mais um "valor total (ajuda a dividir)";
- a categoria é sempre "Comissão", mesmo quando é despachante ou ART.

**Como deveria ser:** o repasse é uma **regra do trabalho**, não uma lista de lançamentos.
- No Novo trabalho (passo 2, opcional) ou na ficha: "Tem parceiro neste trabalho?" → nome do parceiro (cria ali mesmo, só nome e Pix) → "10% de cada parcela" ou "R$ 500 no total".
- O sistema cria a conta a pagar de cada parcela, já amarrada a ela.
- Quando o cliente paga, o modal mostra uma linha: "Pagar R$ 150 ao Fulano agora? ☑". Um toque.
- No Financeiro › Parceiros: "quanto devo a cada um", com o botão Pix.

### 2.5 Bug: no recebimento parcial, o restante some da ficha do cliente

Em `PartialPaymentModal.tsx` (linhas ~160–170), a cobrança "(Restante)" é criada **sem `clienteId`**, e o restante dos repasses é criado sem `clienteId`, `processId` e `partnerId`. A ficha do cliente e a lista de clientes filtram por `clienteId` (`ClienteFicha.tsx:95`, `lista.ts:50`). O dinheiro que falta receber deixa de aparecer no cliente, e o restante do repasse sai do extrato do parceiro.

Correção: copiar `clienteId`, `processId` e `partnerId` ao criar o restante, e rodar uma correção única nos registros que já existem (preencher `clienteId` a partir do trabalho).

### 2.6 Campo de dinheiro

Há 54 campos `type="number"` para valores. Não mostram R$ nem separador de milhar ("12500" em vez de "12.500,00"), e dependendo do navegador "1.500" vira 1,5. Um componente único `CampoDinheiro` (máscara R$, teclado numérico no celular, aceita vírgula) resolve tudo de uma vez.

## 3. Outros pontos

### 3.1 Marca de outra empresa na tela (bloqueia a venda)

Textos visíveis ainda com "HBS": "Cérebro HBS", "Comando HBS", "Assistente HBS", "Biblioteca HBS", "Instale o app HBS", "serviço técnico que a HBS presta" (estado vazio de Trabalhos, Novo trabalho e Ctrl+K), "Quem recebe repasses da HBS" (Parceiros) e os exemplos "HBS Engenharia" em Configurações. Um engenheiro testando o Croquio vê o nome de outro escritório. Trocar pelo nome da empresa configurada, ou por textos neutros.

### 3.2 Cadastro de cliente

- **DDD num campo e número em outro.** Um campo só, com máscara "(71) 99999-9999".
- **Sem busca por CNPJ.** A BrasilAPI preenche razão social e endereço a partir do CNPJ, como o CEP já faz.
- **Qualificação jurídica no cadastro.** Nacionalidade, RG, estado civil, regime de bens e cônjuge só servem para documentos. Proposta: cadastro rápido (nome e WhatsApp); o documento, quando precisar, mostra "faltam RG e estado civil do Fulano" com o campo ali mesmo.
- **Três ideias para "pessoas do imóvel":** "Outros proprietários", "Participantes" e "Donos do imóvel" (`DonosDoImovel`, `ParticipantesEditor`, `ProprietariosEditor`). Unificar como "Pessoas envolvidas", cada uma com um papel (proprietário, cônjuge, procurador, síndico).

### 3.3 Trabalho

- Ainda há dois jeitos de criar um trabalho: o assistente (`NovoServicoWizard`) e o diálogo antigo (`NovoTrabalhoDiretoDialog`), que ainda é aberto pela tela de quadro (`TrabalhosPage`). Deixar o antigo só para editar.
- Ficha com 8 seções na navegação por âncoras (Resumo, Etapas, Checklist, Documentos, Tarefas, Cartório, Valores, Linha do tempo), e existe também um componente de abas (`AbasDoTrabalho`) com outra divisão. Escolher um modelo só.
- Em Valores, "Lançamento" e "Repasse" ficam atrás de "Mais detalhes". A despesa do trabalho e o repasse precisam estar visíveis.

### 3.4 Registrar pagamento

- "Para quando fica o restante?" só oferece os próximos 3 meses. Melhor: a mesma data, uma data livre, ou "sem data".
- Rótulos misturam maiúsculas de 10 px ("O RESTANTE SERÁ PAGO EM:") com texto normal. É o formulário mais antigo e o mais usado: vale passar para o padrão novo.

### 3.5 Ações que não têm volta

- Só 3 ações no app inteiro oferecem "Desfazer". Excluir cliente, trabalho, cobrança ou tarefa é definitivo.
- "Limpar lançamentos" (apaga todos) fica em Configurações › Dados e backup. Para um SaaS: zona de perigo, só para o dono, digitando o nome da empresa para confirmar.
- Proposta: toda exclusão some com aviso "Excluído. Desfazer" por 6 segundos, e vai para uma lixeira de 30 dias.

### 3.6 Navegação

- Relatórios aparece no rodapé do menu e dentro do Financeiro (Visão geral › Relatórios). Um lugar só.
- Financeiro com abas + seletor dentro da aba ("A receber e a pagar" › A receber | A pagar). Para quem chega, dois níveis para achar "a pagar" é um a mais. Alternativa: uma lista só com filtro "Receber | Pagar | Tudo".

### 3.7 Desempenho

- Todas as telas entram no primeiro carregamento (nenhum `lazy()` no `App.tsx`), 5,2 MB em `dist/assets`. Carregar sob demanda as telas pesadas (documentos, avaliações, leitor de PDF) melhora a primeira abertura no 4G.

## 4. Ordem de ataque

Cada bloco pode ser entregue sozinho. Os primeiros dão mais resultado com menos risco.

| Ordem | Item | Impacto | Esforço | Migração |
|-------|------|---------|---------|----------|
| **1** | Corrigir o restante sem cliente (2.5) + correção dos registros antigos | Alto (dado errado) | 2 h | só dados |
| **2** | Tirar "HBS" da interface (3.1) | Alto (venda) | 2 h | não |
| **3** | `CampoDinheiro` único no lugar dos 54 campos (2.6) | Alto | 1 dia | não |
| **4** | Um vocabulário: A receber / Recebido / A pagar / Pago (2.2) | Alto | 1 dia | não |
| **5** | Repasse como regra do trabalho, pago junto com a parcela (2.4) | **Muito alto** | 3 a 4 dias | pequena |
| **6** | Uma porta só para dinheiro: "Vou receber" / "Vou pagar" / "Já aconteceu?", o mesmo formulário em todo lugar, preenchido pelo contexto (2.1) | **Muito alto** | 3 dias | não |
| **7** | Conta no recebimento e saldo calculado (2.3) | Alto | 2 a 3 dias | sim |
| **8** | Desfazer em toda exclusão + lixeira; "Limpar tudo" protegido (3.5) | Médio-alto | 2 dias | sim (lixeira) |
| **9** | Cliente em dois níveis + CNPJ automático + telefone num campo (3.2) | Médio-alto | 2 dias | não |
| **10** | Pessoas do imóvel num conceito só (3.2) | Médio | 2 a 3 dias | talvez |
| **11** | Ficha do trabalho: Valores visível, um modelo de navegação, diálogo antigo só para editar (3.3) | Médio | 2 dias | não |
| **12** | Registrar pagamento no padrão novo, data livre para o restante (3.4) | Médio | 1 dia | não |
| **13** | Relatórios num lugar; Financeiro em um nível (3.6) | Médio | 1 dia | não |
| **14** | Telas sob demanda (3.7) | Médio | 1 dia | não |
| **15** | Passada visual no celular, com o sistema aberto | Médio | 1 dia | não |

Sugestão de agrupamento:
- **Semana 1:** itens 1 a 4 (limpeza e confiança, sem mudar o fluxo).
- **Semanas 2 e 3:** itens 5 a 7 (o financeiro novo: repasse, porta única, saldo). É o que resolve a sua queixa.
- **Semana 4:** itens 8 a 12.
- **Depois:** 13 a 15.
