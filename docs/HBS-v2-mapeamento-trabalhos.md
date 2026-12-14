# Fase 2 — Trabalhos: moldes → dados reais

Moldes: `docs/design/Trabalhos.dc.html` (lista) e `docs/design/TrabalhoFicha.dc.html` (página).
`Servicos.dc.html` e `ServicoFicha.dc.html` são versões anteriores dos mesmos moldes (feitas antes) e não foram usadas.
Feito em 14/12/2026. Nenhum dado do molde é usado; nenhum campo novo.
Legenda: ✅ existe no banco · 🔁 calculado de campos que existem · ❌ não existe (escondido) · ⚠️ depende da sua aprovação.

Seus dados hoje: 28 trabalhos não arquivados (21 ativos e 7 concluídos). Tipos usados: Regularização de imóvel (20), Serviço técnico (5), Instituição de condomínio (2) e As Built (1). 24 têm endereço e 22 têm prazo.

---

## A. Lista (`/trabalhos`)

| Elemento do molde | Origem real |
|---|---|
| Rótulo, título "Trabalhos" e frase "N trabalhos ativos…" | 🔁 Contagem de `hbs_processes` com `is_archived` = false e `etapa` ≠ Concluído |
| Botão "Novo trabalho" | Assistente "Novo trabalho" em 3 passos (já existe) |
| Busca "Cliente, código ou tipo" | ✅ `hbs_clients.nome`, `hbs_processes.tipo_trabalho`, `objeto`, `endereco`. Sem código: o texto vira "Cliente, tipo ou endereço" |
| Filtro Ativos · N | 🔁 Ativos (definição acima) |
| Filtro Atrasados · N | 🔁 `prazo` < hoje |
| Filtro Parados · N | 🔁 10 dias sem evento em `hbs_historico_events` e sem alteração em `updated_at` |
| Filtro Vencem nesta semana · N | 🔁 `prazo` entre hoje e hoje + 7 |
| Filtro **Meus** | ❌ não há responsável no banco — escondido |
| Filtro Concluídos | ✅ `etapa` = Concluído |
| Coluna **Trabalho** (nome + código) | ✅ `tipo_trabalho`. **Código ❌**: no lugar dele vai o `objeto` (o nome que você deu ao trabalho), em cinza |
| Coluna Cliente | ✅ `hbs_clients.nome` (link para a ficha) |
| Coluna Status (chip) | 🔁 Situação do trabalho (tabela C) |
| Coluna **Etapa** "x de y · nome" + barra | ⚠️ Etapas do tipo de serviço (seção E). Trabalhos antigos: etapa deduzida da etapa do quadro (`hbs_processes.etapa`) e dos documentos prontos |
| Coluna **Responsável** | ❌ não existe — coluna escondida |
| Coluna Prazo | ✅ `prazo` (dd/mm); sem prazo: "—" |
| Coluna Próximo passo (botão) | 🔁 O próximo passo do trabalho (o mesmo da página): Cobrar cliente · Gerar {documento} · Registrar protocolo · Responder exigência · Avançar etapa · Abrir. Primário (azul) nas linhas vermelhas |
| Ordem | Atrasados → parados → pelo prazo, como a especificação pede |
| Rodapé "Mostrando N de M…" | 🔁 Contagem |
| Lista vazia | "Nenhum trabalho neste filtro." + "Novo trabalho" |

**Sai da tela da lista (o código continua guardado):**
- **Abas no topo:** Trabalhos, Documentos, Cartório e Avaliações.
- **Visões alternativas:** Fluxo e Kanban (seção 11 da especificação).

As páginas Documentos, Cartório e Avaliações continuam abrindo pelo endereço e pelo Ctrl+K. Ver pergunta 3.

---

## B. Página do trabalho (`/trabalhos/:id`)

### Cabeçalho
| Elemento | Origem real |
|---|---|
| Trilha "Trabalhos / TRB-0142" | "Trabalhos / {`objeto`}". O código ❌ dá lugar ao nome do trabalho (pergunta 1) |
| Título | ✅ `tipo_trabalho` (sem tipo: `objeto`) |
| Chip de status | 🔁 Situação do trabalho (tabela C) |
| Chip de prazo ("Prazo amanhã") | 🔁 `prazo`: vencido em vermelho, hoje/amanhã em amarelo, depois em azul, entregue em verde; sem prazo, escondido |
| Cliente | ✅ `hbs_clients.nome` (link) |
| Imóvel | ✅ `hbs_processes.endereco` (sem endereço: escondido) |
| Responsável | ❌ escondido |
| Prazo final | ✅ `prazo` (sem prazo: escondido) |
| Botão "+ Documento" (secundário) | Escolhe o modelo e abre o gerador. Na Fase 3 vira o painel lateral |
| Mais ações (Editar, Excluir, Boas-vindas, Mudar etapa) | Já existem. Ficam num menu "…" ao lado (o molde não mostra) |

### Feito · Pendente · Próximo passo
| Elemento | Origem real |
|---|---|
| Feito | 🔁 Últimos marcos com data: etapa concluída (`tecnico.fluxo`), documento pronto (`hbs_documents`), protocolo (`protocolo`, `registro`), matrícula, pagamento recebido (`hbs_transactions`) |
| Pendente · N | 🔁 Itens da etapa que dependem do cliente ⚠️, exigência do cartório aberta, parcela vencida e tarefa atrasada, cada um com o seu botão |
| Próximo passo | 🔁 Primeiro item da etapa a fazer ⚠️; senão "Avançar etapa"; senão a tarefa mais próxima |
| Quando | ✅ prazo da tarefa ou do compromisso ligado (`hbs_tasks.prazo`, `hbs_compromissos.data`/`hora_inicio`); senão o prazo final |
| "Libera quando…" | 🔁 Pendências que travam a etapa ("Libera quando as N pendências forem resolvidas") |

### Etapas (faixa numerada)
| Elemento | Origem real |
|---|---|
| "1 · Contrato … 6 · Registro" | ⚠️ Etapas do tipo de serviço (seção E) |
| "Feito 18/11" | ✅ `tecnico.fluxo.concluidas` (data em que você avançou). Trabalhos antigos: "Feito", sem data |
| "Agora · 4 de 6 itens" | 🔁 Checklist da etapa atual |
| "Previsto 15/12" | ❌ não há data prevista por etapa — escondido |
| "Se o cartório pedir" | ❌ escondido |

### Atalhos (AnchorNav)
Checklist · Documentos técnicos · Tarefas · Valores e pagamentos · Linha do tempo (+ Cartório, ver pergunta 2).

### Checklist · {etapa}
| Elemento | Origem real |
|---|---|
| Itens e "x de y" | ⚠️ Checklist da etapa (seção E). Marcados à mão: `tecnico.fluxo.marcados` (JSON que já existe, sem migração) |
| Item feito + data | 🔁 Automático (documento pronto, protocolo, matrícula, pagamento) ou a data em que você marcou |
| Item pendente + botão | Enviar lembrete (WhatsApp) · Gerar · Registrar protocolo · Marcar feito |
| Subtítulo "Itens exigidos pelo cartório…" | Texto fixo: "Itens desta etapa" |
| Sem etapas (tipo sem modelo) | Estado vazio: "Este tipo de serviço ainda não tem etapas." + "Cadastrar etapas" (vai para Configurações, numa fase própria) |

### Documentos técnicos
| Elemento | Origem real |
|---|---|
| Nome | ✅ Modelo do documento (`hbs_documents.tipo_tecnico` → nome do modelo) e os padrão do tipo ainda não gerados |
| Linha de meta | ✅ Versão e data (`versao`, `updated_at`). "Aprovado por Rafael Lima" ❌ (aprovação vem na Fase 3) — escondido |
| Chip | ✅ `situacao` (tabela D) ou "A gerar" |
| Botão | Gerar · Continuar · Abrir |
| "+ Novo documento" | Escolhe o modelo e abre o gerador |
| Arquivos anexados (links) | ✅ `hbs_documents` sem `tipo_tecnico`. O molde não mostra; ficam no mesmo cartão, abaixo, como "Arquivos" |

### Tarefas
| Elemento | Origem real |
|---|---|
| Título | ✅ `hbs_tasks.titulo` (`process_id` = este trabalho) |
| Responsável | ❌ escondido |
| Chip | 🔁 `prazo`: atrasada em vermelho, hoje em amarelo, futura em cinza com a data, concluída em verde |
| + Adicionar tarefa | Já existe (cria em `hbs_tasks`) |
| Concluir, editar e excluir | Já existem (ao passar o mouse) |

### Valores e pagamentos (coluna lateral)
| Elemento | Origem real |
|---|---|
| "Recebido R$ X de R$ Y" + barra | ✅ `valor_contrato` + 🔁 soma recebida (`hbs_transactions` concluídas do trabalho) |
| Parcelas "1 de 4 · dd/mm · valor" + chip | ✅ `hbs_transactions` tipo A Receber do trabalho, pela data. Chip: Recebida (verde), Vencida (vermelho), A vencer (azul), Parcial (amarelo) |
| Repasse "− R$" | ✅ `hbs_transactions` com `is_repasse` (parceiro em `hbs_partners`) |
| Registrar pagamento | Baixa da próxima parcela em aberto (diálogo que já existe) |
| Lucro líquido, editar contratado, novo lançamento, repasse, parcelamento | Já existem; o molde não mostra. Ficam em "Mais detalhes", dentro do cartão |

### Linha do tempo (coluna lateral)
| Elemento | Origem real |
|---|---|
| Data e texto | ✅ `hbs_historico_events` do trabalho + notas de pagamento (`hbs_processes.notas`). "Hoje" quando é de hoje |

---

## C. Situação do trabalho (chip da lista e da página)

A primeira que se aplica:

| Situação | Regra | Cor |
|---|---|---|
| Concluído | `etapa` = Concluído | Verde |
| Atrasado N dias | `prazo` < hoje | Vermelho |
| Exigência do cartório | exigência aberta em `registro.exigencias` | Vermelho |
| Parado N dias | 10 dias sem movimento | Amarelo |
| Prazo hoje / Prazo amanhã | `prazo` = hoje/amanhã | Amarelo |
| Aguardando cliente | `etapa` = Aguardando cliente | Amarelo |
| Documento em revisão | algum documento com `situacao` = Em revisão | Amarelo |
| Em andamento | os demais | Azul |

## D. Situação do documento → cor
Não gerado ("A gerar"), Rascunho, Modelo e Em produção ficam cinza. Em revisão, Pendente e Desatualizado ficam amarelos. Entregue fica azul. Vigente e Concluído ficam verdes.
Hoje todos os seus 48 documentos estão como "Concluído".

---

## E. ⚠️ Etapas e checklist por tipo de serviço (para aprovar ou corrigir)

São sugestões minhas, com os seus nomes de tipo. Ficam no código, sem migração. "(cliente)" = depende do cliente e gera "Enviar lembrete"; "(auto)" = o sistema marca sozinho.

**Regularização de imóvel (20 trabalhos)**
1. Contratação: contrato assinado (cliente) · entrada recebida (auto, opcional) · documentos pessoais (cliente) · matrícula ou escritura (cliente) · IPTU/inscrição (cliente)
2. Levantamento: visita técnica · fotos e medidas (opcional)
3. Projeto e documentos: procuração (auto, opcional) · memorial descritivo (auto) · laudo de habitabilidade (auto) · ART/RRT
4. Prefeitura: protocolo (auto) · taxas pagas (cliente) · habite-se/alvará emitido
5. Cartório: requerimento de averbação (auto) · protocolo/prenotação (auto) · matrícula atualizada (auto)
6. Entrega: documentos entregues ao cliente

**Instituição de condomínio (2)**
1. Contratação (+ matrícula-mãe)
2. Levantamento
3. Cálculos: quadro NBR 12721 (auto) · frações conferidas
4. Documentos: memorial (auto) · instituição (auto) · convenção (auto) · assinaturas dos proprietários (cliente)
5. Cartório: requerimento (auto) · prenotação (auto) · matrícula (auto)
6. Entrega

**As Built (1)**
1. Contratação
2. Levantamento
3. Desenho e laudo: pranchas · memorial (auto) · laudo (auto, opcional) · ART/RRT
4. Entrega

**Serviço técnico (5)** e Consultoria
1. Contratação
2. Execução: serviço executado
3. Entrega

Também deixei prontos Convenção de condomínio, Projeto arquitetônico e Vistoria, que você tem na lista de tipos, mas nenhum trabalho usa hoje.

Observação: 2 trabalhos já têm andamento gravado (`tecnico.fluxo`), porque um item foi marcado ou a etapa foi trocada na página nova. Se as etapas mudarem, esse andamento é reaproveitado pelo nome da etapa.

---

## Perguntas

1. **Trilha:** "Trabalhos / {nome do trabalho}" no lugar do código, com o tipo como título?
2. **Cartório** (prenotação, prazos, prorrogações e exigências) não aparece no molde. Proposta: manter como seção "Cartório" depois de Tarefas, só nos trabalhos que já têm protocolo no cartório ou estão na etapa Cartório.
3. **Páginas sem lugar no molde** (Documentos, Cartório, Avaliações): proposta de uma linha discreta no rodapé da lista, "Outras áreas: Cartório · Avaliações · Biblioteca de documentos", até elas irem para Relatórios/Configurações.
4. **Etapas da seção E:** aprova assim, ou quer mudar etapas e itens?
5. **Observações** (texto livre do trabalho) não aparece no molde. Proposta: fica no menu "…" como "Anotações".
