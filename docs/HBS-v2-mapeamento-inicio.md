# Início — molde `docs/design/Main.dc.html` → dados reais

Feito em 14/12/2026. Nenhum dado do molde é usado; nenhum campo novo.
Legenda: ✅ existe no banco · 🔁 calculado a partir de campos que existem · ❌ não existe (escondido).

## 1. Cabeçalho

| Elemento do molde | Origem real |
|---|---|
| "Início · segunda, 14 de dezembro" | Data de hoje (navegador) |
| Título "O que precisa de você hoje" e frase | Texto fixo da tela |
| + Cliente | Cadastro de cliente que já existe (grava em `hbs_clients`) |
| + Trabalho | Assistente "Novo trabalho" em 3 passos que já existe |
| + Documento | Escolher o trabalho → gerador do documento (`/producao/:trabalho/:tipo`). Na Fase 3 vira o painel lateral |
| + Cobrança | Diálogo "Nova cobrança / a receber" que já existe (grava em `hbs_transactions`, tipo `A Receber`) |

## 2. Faixa "Comece por aqui"

| Elemento | Origem real |
|---|---|
| Frase | 🔁 O item mais urgente das listas abaixo, nesta ordem: exigência de cartório vencida (`hbs_processes.registro.exigencias`) → trabalho atrasado (`hbs_processes.prazo` < hoje) → parcela vencida (`hbs_transactions`) → tarefa atrasada (`hbs_tasks.prazo`) |
| Detalhe "atrasado N dias e segura a parcela de R$ X" | 🔁 Dias de atraso + próxima parcela a receber do mesmo trabalho (`hbs_transactions.process_id`, tipo `A Receber`). Sem parcela, mostra só o atraso |
| Botão "Resolver agora" | Abre o item (trabalho, cobrança ou tarefa) |
| Sem nada urgente | Estado vazio: "Nada pede ação agora." e o botão "+ Trabalho" |

## 3. Pendências de hoje (contador azul)

| Elemento | Origem real |
|---|---|
| Linha com horário (09:00) | ✅ `hbs_compromissos` de hoje: `titulo`, `hora_inicio`, `com_quem`, `cliente_id`, `process_id` |
| Linha "Atraso" | ✅ `hbs_tasks` com `prazo` < hoje e `status` ≠ Concluída; ✅ exigências vencidas de `hbs_processes.registro.exigencias` |
| Linha "Hoje" | ✅ `hbs_tasks` com `prazo` = hoje |
| Linha "Retornar … sobre a proposta" | ✅ `hbs_propostas` com `status` = Enviada e `enviada_em` há mais de 7 dias (a regra que o Início já usa) |
| Linha de meta "TRB-0142 · tipo · cliente" | Tipo = ✅ `hbs_processes.tipo_trabalho`; cliente = ✅ `hbs_clients.nome`; endereço = ✅ `hbs_processes.endereco`. **Código TRB-…: ❌ não existe, fica escondido** |
| Botões | Abrir (trabalho/tarefa) · Resolver (exigência) · Enviar lembrete (WhatsApp com texto pronto, quando a tarefa é do cliente) · Registrar contato (proposta: grava evento em `hbs_historico_events`) |
| "Ver agenda" | `/tarefas` |
| Lista vazia | "Nada marcado para hoje." + "+ Tarefa" |

## 4. Trabalhos atrasados ou parados (contador vermelho)

| Elemento | Origem real |
|---|---|
| Título "tipo · cliente" | ✅ `hbs_processes.tipo_trabalho` (ou `objeto` se vazio) · ✅ `hbs_clients.nome` |
| Chip "Atrasado N dias" (vermelho) | 🔁 `hbs_processes.prazo` < hoje, `etapa` ≠ Concluído, `is_archived` = false |
| Chip "Parado há N dias" (amarelo) | 🔁 Nenhum evento em `hbs_historico_events` (por `trabalho_id`) e nenhuma alteração em `hbs_processes.updated_at` há 10 dias ou mais (regra da especificação) |
| Motivo ("Falta a planta assinada") | 🔁 Exigência aberta do cartório (`registro.exigencias.descricao`), senão a etapa atual ("Aguardando cliente", "Tramitando prefeitura"…) |
| Botão | "Cobrar cliente" quando a etapa é **Aguardando cliente** (WhatsApp); senão "Abrir" |
| Lista vazia | "Nenhum trabalho atrasado ou parado." |

## 5. Documentos aguardando (contador amarelo)

| Elemento | Origem real |
|---|---|
| Título "documento · trabalho" | ✅ `hbs_documents.nome` / modelo (`tipo_tecnico`) · ✅ `hbs_processes.objeto` |
| Chip "A gerar" (cinza) | 🔁 Documento padrão do tipo do trabalho (lista do código, `DOCUMENTOS_POR_SERVICO`) que ainda não existe em `hbs_documents` — só trabalhos ativos |
| Chip "Em revisão", "Rascunho"… | ✅ `hbs_documents.situacao` (mapeamento de cores abaixo) |
| "Prazo do trabalho: dd/mm" | ✅ `hbs_processes.prazo` |
| "2 de 4 assinaturas" | ❌ não existe — escondido |
| "Aguarda sua aprovação" | ❌ não há aprovação no banco hoje (vem na Fase 3) — escondido |
| Botões | Gerar / Continuar / Revisar → abre o gerador do documento |
| Lista vazia | "Nenhum documento pendente." |

## 6. Próximas tarefas

| Elemento | Origem real |
|---|---|
| Dia ("Ter 15") | ✅ `hbs_tasks.prazo` nos próximos 7 dias; ✅ `hbs_compromissos.data` |
| Título | ✅ `hbs_tasks.titulo` / `hbs_compromissos.titulo` |
| Meta "14:30 · trabalho · local" | ✅ `hbs_compromissos.hora_inicio`, `com_quem`; ✅ trabalho (`process_id` → `objeto`) e cliente. Local: ❌ não existe — escondido |
| "Ver semana" | `/agenda` |
| Lista vazia | "Nada marcado para os próximos 7 dias." + "+ Tarefa" |

## 7. Cobranças (contador "N vencidas")

| Elemento | Origem real |
|---|---|
| "R$ valor · cliente" | ✅ `hbs_transactions.valor` (tipo `A Receber`, status Pendente/Parcial) · ✅ `hbs_clients.nome` |
| Chip "Vencida há N dias" (vermelho) | 🔁 `hbs_transactions.data` < hoje |
| Chip "Vence dd/mm" (azul) | 🔁 vence nos próximos 7 dias |
| Meta "Usucapião · parcela 3 de 4" | ✅ `hbs_processes.tipo_trabalho` + ✅ `hbs_transactions.descricao` (o texto que você deu à parcela). "3 de 4" só aparece se estiver na descrição |
| Enviar lembrete | WhatsApp com texto pronto e registro do lembrete no cliente (`hbs_clients.lembretes_cobranca`, como já é feito hoje) |
| Registrar pagamento | Diálogo de baixa/pagamento parcial que já existe |
| "Abrir Financeiro" | `/financeiro` |
| Lista vazia | "Nenhuma cobrança vencida ou para esta semana." + "+ Cobrança" |

## 8. Seus status → cores da seção 3

| Onde | Seu status | Cor |
|---|---|---|
| Etapa do trabalho | Aguardando cliente | Amarelo |
| | Elaboração, Tramitando prefeitura, Tramitando cartório | Azul |
| | Pendência/Exigência | Vermelho |
| | Concluído | Verde |
| Prazo | Vencido / atrasado | Vermelho |
| | Vence hoje ou amanhã · Parado há 10+ dias | Amarelo |
| | Vence depois | Azul |
| Documento | (não gerado) "A gerar" · Rascunho · Modelo · Em produção | Cinza |
| | Em revisão · Pendente · Desatualizado | Amarelo |
| | Entregue | Azul |
| | Vigente · Concluído | Verde |
| Parcela | Pendente (no prazo) | Azul |
| | Pendente vencida | Vermelho |
| | Parcial | Amarelo |
| | Concluído | Verde |
| Tarefa | Pendente | Cinza · Em Andamento: Azul · Concluída: Verde · Atrasada: Vermelho |
| Proposta | Rascunho, Perdida: Cinza · Enviada: Azul · Em aprovação: Amarelo · Aprovada: Verde |

## 9. O que sai do Início atual (nada é apagado)

| Hoje no Início | Vai para |
|---|---|
| Cartões de saldo, a receber, a pagar, faturamento, resultado | Financeiro e Relatórios |
| Funil comercial | Clientes (Propostas e contratos) |
| Trabalhos ativos com barra de progresso | Trabalhos |
| Barra "Peça algo…" do Assistente | Comando HBS (menu e Ctrl+K) |
| Fluxo de caixa / gráficos | Relatórios |

O Início atual fica guardado no código (sem link), para consulta, até você aprovar a troca.
