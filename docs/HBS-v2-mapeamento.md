# HBS v2 — Relatório de mapeamento (Fase 0)

Feito em 14/12/2026 sobre o código da `main` (commit `029b24f`). Nenhum código foi alterado.

**Observações sobre as entradas:**
- A especificação estava em `Downloads`; copiei para `docs/HBS-v2-especificacao.md`.
- **Não existe `docs/design/`.** Usei como referência o arquivo "HBS Engineering — Nova arquitetura.html", também em Downloads, que tem 9 telas, e não 13 como a especificação diz. Se houver as 13 telas exportadas, coloque em `docs/design/`.

---

## 1. Stack (confirmada)

| Camada | O que é |
|---|---|
| Front | React 18 + Vite 5 + TypeScript 5.8 + Tailwind 3 + shadcn/ui (Radix) + lucide-react + react-router 6 |
| Dados | Supabase (Postgres + Auth). O app carrega tudo no início (`src/lib/storage.ts`, cache em memória) e grava de forma assíncrona |
| Origem | Projeto nascido no Lovable (há `lovable-tagger` no `vite.config.ts`) |
| Testes | Vitest: 15 arquivos, 149 testes |
| Hospedagem | Vercel (deploy manual com `npx vercel --prod`, sem ligação com o GitHub) |
| Funções no servidor | Supabase Edge Functions: `assistente-hbs` e `ler-documento` |
| PDF | Documentos técnicos em HTML com `window.print()` (o PDF sai pelo "Salvar como PDF" do navegador). `jspdf` só em `src/lib/pdf.ts` (relatórios) e `pdfjs-dist` só para ler PDFs enviados |
| Fonte | Inter já está em uso |

---

## 2. Rotas e páginas atuais

| Rota | Página | Observação |
|---|---|---|
| `/` | Início (DashboardPage) | KPIs, "Precisa de você", funil, agenda, fluxo de caixa |
| `/clientes`, `/clientes/:id` | ClientesHub, ficha do cliente | Ficha com abas |
| `/comercial` | Propostas e contratos | Funil comercial |
| `/comercial/propostas/:id/imprimir`, `/comercial/contratos/:id/imprimir` | Impressão | |
| `/trabalhos`, `/trabalhos/:id` | Lista (Kanban por etapa) e página do trabalho | Página com abas (Resumo, Documentos, Cartório, Tarefas, Financeiro) |
| `/producao` | Biblioteca de documentos técnicos | |
| `/producao/:trabalhoId/:tipo` | Gerador de documento | Formulário + prévia lado a lado |
| `/cartorio` | Cartório (prenotações e exigências de todos os trabalhos) | |
| `/avaliacoes`, `/avaliacoes/:id` | Laudos de avaliação de aluguel (Prefeitura/CIUB) | |
| `/tarefas`, `/agenda` | Tarefas e Calendário | Também no painel lateral "Agenda" do topo |
| `/caixa/visao-geral`, `/caixa/relatorios` | Financeiro: Resumo, Relatórios | |
| `/caixa/cobranca`, `/caixa/apagar` | A receber, A pagar | |
| `/caixa/receitas` | Movimentações | |
| `/caixa/contas`, `/caixa/parceiros` | Contas, Parceiros | |
| `/configuracoes` | Configurações (só admin) | Backup, tema, conta, equipe |
| `/mais` | Menu "Mais" do celular | |
| `/login`, `/cadastro` | Acesso | |

Redirects que já existem: `/dashboard → /`, `/projetos` e `/processos → /trabalhos`, `/documentos → /producao`, `/financeiro/* → /caixa`, `/relatorios → /caixa/relatorios`, `/caixa/fluxo-de-caixa → visão geral`, `/caixa/despesas → movimentações`.

---

## 3. Tabelas e campos

Todas no schema `public`, com prefixo `hbs_`. Os campos em `jsonb` aceitam informação nova **sem migração**.

| Entidade da especificação | Tabela hoje | Campos principais |
|---|---|---|
| **Clientes** | `hbs_clients` | nome, tipo (PF/PJ), documento, telefone (jsonb), endereco (jsonb), descricao, qualificacao (jsonb: estado civil, profissão, cônjuge…), foto, lembretes_cobranca (jsonb de datas), ultimo_lembrete_em |
| Pessoas / partes | `hbs_pessoas` + `hbs_participantes` | Pessoas (proprietários, cônjuges, procuradores) ligadas a cliente/proposta/contrato/trabalho com papéis (jsonb) |
| **Imóveis** | **não existe** | Endereço é texto em `hbs_processes.endereco`; matrícula, terreno, medidas e unidades ficam em `hbs_processes.tecnico` (jsonb) |
| **Trabalhos** | `hbs_processes` | cliente_id, objeto, tipo_trabalho (texto), status, etapa, prazo, endereco, valor_contrato, protocolo, data_protocolo, drive_link, is_archived, notas (jsonb), contrato_id, **tecnico (jsonb)**, averbacao, procuracao, carta_reforma, anuencia, descarte_entulhos (jsonb), created_at, updated_at |
| **Etapas** | campos `status` e `etapa` do trabalho | `etapa` tem 6 valores fixos (Aguardando cliente, Elaboração, Tramitando prefeitura, Tramitando cartório, Pendência/Exigência, Concluído). Não há etapas por tipo de serviço, datas por etapa nem checklist de etapa |
| Cartório | dentro de `tecnico`/`registro` do trabalho | Ofício, prenotação, exigências com prazo, matrícula final |
| **Tarefas** | `hbs_tasks` | titulo, descricao, status (Pendente/Em Andamento/Concluída), prioridade, prazo, process_id, cliente_id. **Sem responsável** |
| Compromissos | `hbs_compromissos` | titulo, data, hora_inicio, hora_fim, com_quem, cliente_id, process_id |
| **Documentos** | `hbs_documents` | nome, cliente_id, process_id, tipo_tecnico, versao, situacao (texto livre), link. **Não guarda o conteúdo gerado, quem aprovou nem quando/para quem foi enviado** |
| **Modelos de documento** | **não é tabela**: código em `src/lib/producao/registry.ts` | 14 modelos (Memorial, NBR 12721, Instituição, Convenção, Instituição simplificada, Laudo de habitabilidade, Requerimento, Requerimento de averbação, Procuração, Carta de reforma, Anuência, Descarte de entulhos…). Cada um com requisitos e um gerador em React |
| Tipos de serviço | **não é tabela**: constantes no código | `TIPOS_TRABALHO` (8 nomes), `DOCUMENTOS_POR_SERVICO` (documentos padrão por tipo) e 4 tipos de precificação com "etapas sugeridas" em `src/lib/comercial/precificacao.ts` |
| Propostas | `hbs_propostas` | codigo, cliente_id, trabalho_id, itens, custos, resultado, parcelas_pagamento, status, enviada_em |
| **Contratos** | `hbs_contratos` | codigo, proposta_id, cliente_id, trabalho_id, valor, parcelas (jsonb), status, assinado_em, contratantes_adicionais, texto_personalizado |
| **Parcelas / cobranças** | `hbs_transactions` (tipo "A Receber") | data (vencimento), valor, status (Pendente/Concluído/Parcial), cliente_id, process_id, original_total |
| **Pagamentos** | `hbs_transactions` (Entrada, ou baixa com status Concluído; parcial com `parent_id`) | Repasses: `is_repasse` + `partner_id` |
| Contas e parceiros | `hbs_accounts`, `hbs_partners` | |
| **Histórico / eventos** | `hbs_historico_events` | modulo (texto), texto, cliente_id, trabalho_id, proposta_id, contrato_id, created_at, created_by |
| Usuários | `hbs_profiles` | nome, role (`admin` ou `membro`) |
| Configurações | `hbs_app_settings` | key + value (jsonb). **Guarda configurações novas sem migração** |
| Avaliações | `hbs_avaliacoes` | Laudos de aluguel (fora do escopo da especificação) |

---

## 4. Geração de documentos hoje

1. Cada modelo é um componente React que monta o texto a partir de `trabalho.tecnico` e do cliente (`src/components/documento/*`).
2. O gerador (`/producao/:trabalhoId/:tipo`) mostra o formulário de dados técnicos ao lado da prévia. Já tem:
   - "Preencher com IA a partir de arquivo" (função `ler-documento`);
   - revisão automática por regras (`src/lib/producao/revisao.ts`);
   - controle das casas decimais e do que aparece na descrição.
3. "Salvar" grava um registro em `hbs_documents` (versão + situação). "Salvar e imprimir / PDF" abre a impressão do navegador.
4. O texto não fica guardado: o documento é **remontado dos dados toda vez**. A versão só sobe quando o texto muda (a comparação usa uma assinatura guardada no navegador).
5. Não existe aprovação, travamento depois de aprovado nem envio.

---

## 5. Integração de IA (já existe)

| Peça | O que faz |
|---|---|
| `supabase/functions/assistente-hbs` | Groq grátis (`openai/gpt-oss-120b`). Recebe o pedido em texto e devolve `{mensagem, pergunta, acao, dados}`, com `acao` ∈ cliente, proposta, entrada, saída, tarefa, trabalho, compromisso. **Não há tools nem consulta ao banco: a IA não vê as pendências reais** |
| `src/hooks/use-cerebro-chat.ts` + `CerebroConversationPanel` | Conversa, rascunho e confirmação antes de criar o registro (`src/lib/cerebro/criarRegistro.ts`) |
| Entradas da IA hoje | Botão "Assistente HBS" no topo, barra "Peça algo…" no Início e "Pedir ao Assistente" no Ctrl+K. Todas usam o mesmo motor |
| `supabase/functions/ler-documento` | Lê PDF ou foto (Groq com visão) e propõe dados técnicos, com conferência antes de aplicar |
| Chave | `GROQ_API_KEY` como secret no Supabase. Nunca vai para o navegador |

---

## 6. Tela nova → dados que já existem → o que falta

Legenda do que falta: 🟢 só tela (sem migração) · 🟡 cabe em campo jsonb ou em configuração existente (sem migração, mas é uma decisão) · 🔴 precisa de migração (para aprovação).

| Tela nova | Já existe | O que falta |
|---|---|---|
| **AppShell / Sidebar / MobileTabBar** | Topo com 4 módulos, barra no celular, Ctrl+K | 🟢 Trocar o topo pelo menu lateral azul-marinho; tokens de cor; `StatusChip` + `statusTone.ts` |
| **Início** | Itens que pedem atenção (cobranças, trabalhos parados, cartório), tarefas, compromissos, documentos | 🟢 Reorganizar nas seções da especificação e tirar KPIs e gráficos. "Parado há N dias" sai do histórico (`hbs_historico_events.trabalho_id` + data) 🟢. N configurável em `hbs_app_settings` 🟡 |
| **Lista de Clientes** | Nome, documento, telefone, endereço, trabalhos, financeiro | 🟢 Colunas "Trabalho atual / Próxima ação / Financeiro" calculadas. Busca por matrícula: a matrícula fica no `tecnico` do trabalho 🟢 |
| **Ficha do cliente** | Dados, trabalhos, documentos, financeiro, histórico | 🟢 Uma página com AnchorNav. **Comunicação** (registro de WhatsApp, ligação e e-mail): não existe. Dá para gravar como evento do histórico com `modulo = 'Comunicação'` 🟡, ou criar tabela própria 🔴 |
| **Lista de Trabalhos** | Tipo, cliente, etapa, prazo | **Código do trabalho** (ex.: SRV-0142): não existe. Pode ir no `tecnico` 🟡 ou em coluna própria 🔴. **Responsável**: não existe 🟡/🔴. **Etapa "x de y" com barra**: depende dos tipos de serviço (abaixo) |
| **Página do trabalho** | Documentos (checklist por tipo), cartório, tarefas, financeiro, histórico | **Feito / Pendente / Próximo passo**: 🟢 calculáveis em parte hoje. **Etapas por tipo com data e checklist por etapa + "Avançar etapa"**: não existe. Precisa dos tipos de serviço configuráveis e de guardar, em cada trabalho, a etapa atual, as datas e os itens marcados 🟡 (no `tecnico`) ou 🔴 (coluna `fluxo jsonb`) |
| **Tipos de serviço (Configurações)** | Listas fixas no código | 🟡 Proposta: guardar em `hbs_app_settings` (chave `tipos_servico`) com etapas, checklist, modelos e parcelas padrão, **sem migração**. Alternativa: tabela `hbs_tipos_servico` 🔴 |
| **Documento no SideDrawer (6 passos)** | Modelo, dados com IA e revisão, prévia, impressão em PDF | **Origem de cada campo** ("do cliente"…): 🟢 cada campo sabe de onde vem. **Status rascunho → em revisão → aprovado → enviado → arquivado**: a coluna `situacao` é texto e aceita os nomes novos 🟢, mas os documentos antigos usam outros nomes (Vigente, Em produção…) e precisam de uma tradução na tela. **Travar depois de aprovado, quem aprovou e quando, canal/destinatário/data do envio**: `hbs_documents` não tem onde guardar 🔴 (proposta: colunas `conteudo jsonb`, `aprovado_por`, `aprovado_em`, `envio jsonb`) |
| **Financeiro (4 abas de situação)** | Parcelas a receber, baixas, parciais, lembretes por cliente | 🟢 Em atraso, Próximas, A receber e Recebido no mês são calculáveis. "Criar cobrança" e "Registrar pagamento" já existem. **Lembrete registrado por parcela**: hoje é por cliente 🟡 (evento no histórico) |
| **Relatórios** | Fluxo de caixa, movimentações, parceiros e repasses, contas, relatórios | 🟢 Juntar em `/relatorios` |
| **Configurações** | Backup, tema, conta, equipe (admin) | 🟢 Biblioteca de modelos (lista; os modelos continuam no código) e dados da empresa. Tipos de serviço 🟡 |
| **Comando HBS** | Motor de conversa com confirmação | 🟢/🟡 Contexto da tela, área identificada e uma entrada única. **Tools que consultam dados** (`listar_atrasados`…): a função hoje não lê o banco, precisa ser reescrita com tools 🟢 (código). **Desfazer**: precisa de log de ações 🟡 (evento no histórico com o "antes") ou 🔴 (tabela `hbs_acoes`) |
| **Celular** | Barra inferior com 5 itens | 🟢 Botão central do Comando |

---

## 7. O que precisa da sua decisão antes da Fase 1

1. **A especificação substitui partes do que fizemos nas etapas 1 a 4:**
   - o menu no topo vira lateral;
   - as abas do trabalho viram uma página com AnchorNav;
   - as abas do Financeiro viram abas de situação;
   - a tela de Documentos vira painel dentro do trabalho.

   Confirmo que a especificação vale mais?
2. **Comercial, Cartório, Avaliações e Agenda não aparecem na especificação.** Para onde vão?

   | Tela | Minha sugestão |
   |---|---|
   | Propostas e contratos | Dentro da ficha do cliente e do trabalho, com uma lista em Relatórios |
   | Cartório | Vira etapa e checklist do trabalho |
   | Avaliações | Fica em Relatórios ou num item do rodapé |
   | Agenda | Pendências no Início + Tarefas na página do trabalho |

   Nada é apagado: as rotas continuam abrindo.
3. **"Enviar" (lembrete e documento) não envia de verdade hoje.**
   - **WhatsApp:** o app abre a conversa com a mensagem pronta, e você aperta enviar.
   - **E-mail:** não há serviço de envio configurado.
   - **"Enviar lembrete para todos":** abre uma conversa de cada vez.

   Enviar sozinho exigiria a API oficial do WhatsApp (paga) e um serviço de e-mail. A especificação deixa boleto e assinatura fora do escopo, mas não fala de envio. Sugiro manter o "abrir pronto para enviar" e registrar no histórico.
4. **Onde guardar as informações novas.** Duas opções:
   - **A: sem migração.** Tipos de serviço em `hbs_app_settings`; etapa, datas, checklist, responsável e código do trabalho no `tecnico` (jsonb); comunicação e log do Desfazer como eventos do histórico.
   - **B: migração pequena e organizada.** Coluna `fluxo jsonb` no trabalho, 4 colunas em `hbs_documents` e tabela de log de ações.

   Minha recomendação: **A para quase tudo**, e **uma única migração** para `hbs_documents`, que é o único ponto em que a opção A fica frágil (travar o texto aprovado).
5. **Imóvel como cadastro próprio.** Hoje o imóvel é o endereço e os dados técnicos do trabalho. Sugiro **não** criar tabela agora: mostrar "Imóvel" como informação do trabalho e deixar a entidade própria para depois.
6. **Responsável.** Hoje os usuários são só `admin` ou `membro`. Confirme se há mais pessoas na equipe; se for só você, "Responsável" e o filtro "Meus" podem esperar.
7. **Commits.** A especificação pede commits pequenos e nenhum push sem pedido. Vou seguir assim.
