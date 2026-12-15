# HBS Portal de Gestão: auditoria e estudo para virar SaaS

Data: 15/12/2026. Base: o código em `main` (commit 676fc8a), as migrações em `supabase/migrations`, as duas funções em `supabase/functions`, a especificação v2 e os 18 moldes.

## 1. Resumo em uma página

O sistema já resolve bem o dia a dia de **um** escritório de engenharia: o trabalho no centro, etapas com checklist, documentos técnicos gerados a partir dos dados, cobranças por parcela e lembrete pelo WhatsApp. A v2 deixou a navegação simples (5 itens) e as telas principais seguem os moldes.

Para vender para outras empresas, há três bloqueios. Os três estão no banco e na autenticação, não nas telas:

| # | Bloqueio | Por que impede a venda |
|---|----------|------------------------|
| 1 | **Não existe "empresa" no banco.** Todas as tabelas são de um escritório só, e qualquer usuário logado lê e altera tudo (`using (true)`). | Dois clientes do SaaS veriam os dados um do outro. |
| 2 | **O cadastro só é protegido na tela.** O código de convite é conferido no navegador, e o próprio usuário pode trocar seu papel para `admin`. | Quem tiver a chave pública do Supabase (ela vai no site) cria conta sem convite e vira administrador. |
| 3 | **A marca da HBS está fixa no código.** A logo `logo-jadson-castro.png` aparece em 8 componentes de documento e há cerca de 30 textos fixos com nome, CREA e "HBS Engenharia". | Outra empresa receberia documentos com o seu nome. |

Fora isso, o que falta é produto de SaaS (planos, cobrança da assinatura, primeiro acesso, suporte, termos e LGPD) e acabamento (documentos com um padrão só, cobrança com Pix, desempenho com muitos dados).

A ordem recomendada está na seção 8.

## 2. Segurança e dados (prioridade máxima)

### 2.1 Falhas que valem para a HBS hoje, antes de qualquer venda

1. **Convite verificado só no navegador.** `signUp` em `src/lib/auth.ts` confere o convite e depois chama `supabase.auth.signUp`. Quem chamar a API direto pula a conferência. Com a sua mudança de 14/12, o primeiro usuário também não precisa de convite (isso está certo para o primeiro acesso, mas a regra precisa morar no banco).
2. **O usuário pode se promover.** A política `profiles_update_self` deixa cada um alterar a própria linha inteira, inclusive `role`. Um "membro" vira "admin" com uma chamada.
3. **O papel padrão é `admin`.** `role text not null default 'admin'`. Todo perfil novo nasce administrador.
4. **Códigos de convite no repositório.** `HBS-ENG-4471` e `HBS2026` estão nas migrações. Se o repositório for público ou compartilhado, os códigos estão expostos.
5. **`hbs_profiles_count` aberto a visitantes** (`anon`). Revela quantas contas existem. É pouco grave, mas desnecessário.

**Correção proposta (precisa da sua aprovação, é migração):**
- Um gatilho `before insert` em `hbs_profiles` que só aceita a linha quando: é a primeira conta (vira admin), ou existe um convite válido e não usado para aquele e-mail (vira membro).
- A política de update deixa de permitir mudar `role`. Só um admin muda o papel de outra pessoa, por uma função própria.
- Convites passam a ser por pessoa (e-mail, papel, validade, usado em), criados em Configurações › Equipe. Isso também preenche a parte "Convidar equipe" do molde do Primeiro acesso.

### 2.2 Multiempresa (o que transforma o sistema em SaaS)

- Nova tabela `hbs_empresas` (nome, plano, situação da assinatura, criada em).
- Coluna `empresa_id` em **todas** as tabelas de dados, preenchida com a empresa HBS nas linhas que já existem (é um `update`, nenhum dado é apagado).
- `hbs_profiles.empresa_id` e uma função `minha_empresa()`.
- Todas as políticas trocam `using (true)` por `using (empresa_id = minha_empresa())`.
- `hbs_app_settings` passa a ter uma linha por empresa (hoje a chave é única: `company_config`).
- Realtime filtrado por empresa.

É a mudança mais importante e a mais delicada. Proposta de execução: num projeto Supabase de teste primeiro, com uma cópia do banco, e um teste automático que entra como empresa A e confirma que não enxerga nada da empresa B.

### 2.3 Arquivos

- A logo enviada em Configurações é salva como texto base64 dentro do JSON de configurações. Cada abertura do sistema baixa a imagem inteira junto com os dados. Melhor: Supabase Storage, num bucket por empresa, guardando só o endereço.
- Fotos de clientes e anexos devem seguir a mesma regra, com política de acesso por empresa no bucket.

### 2.4 Backup e ações destrutivas

- "Limpar lançamentos" e "Importar backup" apagam ou substituem tudo. Num SaaS, isso deve sair da tela do cliente ou exigir o papel de dono, e o backup deve ser automático do lado do servidor (Supabase PITR ou cópia diária). O arquivo JSON vira "Exportar meus dados" (exigência da LGPD), sem a opção de restaurar por cima.
- Faltam lixeira e "desfazer" para exclusões comuns (cliente, trabalho, lançamento). Hoje a exclusão é definitiva.

## 3. Desempenho e escala

- **Tudo é carregado de uma vez.** Ao abrir, o sistema baixa 15 tabelas inteiras (`select('*')`) para a memória. Com 49 clientes funciona bem. Com 2.000 clientes e 20.000 lançamentos, a primeira tela vai demorar e o celular vai sofrer.
  - Curto prazo: buscar só as colunas usadas e só os lançamentos dos últimos 24 meses (e os em aberto).
  - Médio prazo: buscar por tela (paginação na lista de clientes e de trabalhos; o Início lê um resumo calculado no banco).
- **Pacote do site com 4,3 MB.** O leitor de PDF (`pdf.worker`) e os geradores de documento entram no carregamento inicial. Dividir por rota (`React.lazy`) reduz a primeira abertura, que importa muito em 4G.
- **Sem monitoramento de erros.** Hoje um erro na casa do cliente só aparece se ele avisar. Adicionar Sentry (ou similar) com o nome da empresa, sem dados pessoais.
- Os erros de compilação de 14/12 (anuência, memorial, procuração) passaram porque o build do Vite não verifica tipos. Proposta: `tsc --noEmit` e `vitest` rodando antes de cada deploy na Vercel (um comando no `build`).

## 4. Padrão documental

Esta é a parte que mais diferencia o produto. Hoje existem 12 tipos de documento (memorial, quadro NBR 12721, instituição, convenção, instituição simplificada, laudo de habitabilidade, requerimento, requerimento de averbação, procuração, carta de reforma, anuência e descarte de entulhos), cada um com seu próprio componente React, e cada componente monta o próprio cabeçalho, rodapé e assinatura.

### 4.1 Problemas

1. **Cabeçalho e rodapé repetidos em cada documento.** Por isso a troca da logo precisou mexer em 8 arquivos, e três deles quebraram. A cor principal salva em Configurações ainda não é usada em nenhum documento.
2. **Sem numeração oficial.** Não há "LAU-2026-0001". O campo que você criou como "numeração" está sendo usado como texto do rodapé.
3. **Versões e situação incompletas.** A especificação (seção 8) prevê 6 passos: Dados, Revisar, Aprovar, Assinar, Enviar e Arquivar. O sistema faz Dados, Revisar e Salvar. Falta "aprovado por quem e quando", o arquivo PDF congelado de cada versão e o registro de envio.
4. **Modelos presos no código.** Para outra empresa, os textos (cláusulas, parágrafos padrão) precisam ser editáveis por ela, sem programador.
5. **PDF pela impressão do navegador.** Funciona, mas o resultado muda entre Chrome, Edge e celular (margens, quebra de página). Para um produto vendido, o PDF precisa sair igual sempre.

### 4.2 Como deveria ser usado (proposta)

**Uma folha padrão para todos os documentos** (`PapelTimbrado`):
- cabeçalho: logo, nome fantasia, CNPJ, contato e uma linha na cor da marca;
- número do documento e versão no topo à direita;
- rodapé: endereço, site, página "x de y";
- bloco de assinatura do responsável técnico (nome, título, CREA/CAU), com a imagem da assinatura quando cadastrada;
- cada tipo de documento só fornece o miolo.

**Ciclo de vida igual para todos:**

| Situação | Quem muda | O que fica guardado |
|----------|-----------|---------------------|
| Rascunho | qualquer um da equipe | dados do formulário |
| Em revisão | quem gerou | lista de pendências da revisão automática |
| Aprovado | só o responsável técnico | quem aprovou e quando; o PDF é congelado |
| Enviado | quem enviou | para quem, por qual canal e quando |
| Arquivado | automático ao concluir o trabalho | só leitura |

Uma alteração depois de aprovado gera uma **versão nova** (v2, v3). A anterior fica guardada e nunca é sobrescrita.

**Numeração automática por tipo e ano** (`MEM-2026-0007`), com um contador por empresa no banco, para não repetir número quando duas pessoas salvam ao mesmo tempo.

**Biblioteca de modelos em Configurações › Documentos:**
- os 12 tipos atuais viram modelos-padrão que o sistema oferece;
- a empresa pode duplicar um modelo e editar os textos fixos, com campos que se preenchem sozinhos (`{cliente.nome}`, `{imovel.matricula}`, `{responsavel.crea}`);
- ao escolher o tipo de serviço no Novo trabalho, o sistema já sugere os documentos daquele serviço.

**PDF gerado no servidor** (função do Supabase com um renderizador de HTML para PDF), salvo no Storage junto com a versão aprovada. O botão "Imprimir" continua para quem quiser.

## 5. Fluxos: o que pode ficar mais fácil

### 5.1 Do primeiro contato ao dinheiro na conta

Hoje o caminho completo é: Novo cliente → Novo trabalho → (Comercial) proposta → contrato → etapas e checklist → documentos → parcelas → lembrete → registrar pagamento. Pontos de atrito:

1. **Proposta e trabalho são caminhos separados.** A proposta mora em `/comercial`, fora dos 5 itens do menu. Sugestão: "Novo trabalho" com um primeiro passo opcional "Enviar proposta antes". Aprovada a proposta, o trabalho e as parcelas nascem dela, sem redigitar valores.
2. **Aprovação da proposta pelo cliente.** Hoje alguém marca como aprovada. Um link público da proposta com o botão "Aceito" (registrando data, IP e nome) elimina o vai e vem pelo WhatsApp e serve de prova.
3. **Cobrança.** O lembrete abre o WhatsApp com a mensagem pronta, um cliente por vez. Para um SaaS:
   - Pix com QR Code na mensagem e na página de pagamento (via Asaas, Mercado Pago ou Efí, que também dão boleto e conciliação automática: o pagamento cai e a parcela muda sozinha para "Recebida");
   - lembrete automático em D-3, no vencimento e em D+3 (a configuração do molde de Primeiro acesso), enviado pela API oficial do WhatsApp ou por e-mail.
4. **Registrar pagamento** pede para achar a parcela. Na ficha do cliente e no trabalho já há o botão direto; na tela de Financeiro, a busca resolve. Com conciliação automática, esse passo some na maioria dos casos.
5. **Etapas por tipo de serviço** estão no código (`tiposServico.ts`, 201 linhas). Para outras empresas, precisam ser editáveis em Configurações › Serviços: etapas, checklist, documentos sugeridos e parcelamento padrão. O molde do Primeiro acesso (passo 3) já prevê isso.

### 5.2 Telas e rotas antigas

Ainda existem 12 rotas fora do menu: `/dashboard`, `/projetos`, `/processos`, `/producao`, `/documentos`, `/comercial`, `/relatorios`, `/avaliacoes`, `/cartorio`, `/tarefas`, `/agenda` e `/mais`, além das subtelas de `/caixa`. Pela regra da v2 elas continuam acessíveis, o que está certo agora. Para vender:
- decidir o destino de cada uma: absorvida (Tarefas e Agenda dentro do trabalho e do Início), virar "Relatórios" ou ficar como módulo opcional do plano (Avaliações, Cartório);
- um usuário novo não deve cair numa tela antiga por um link velho.

### 5.3 Comando HBS (IA)

- Hoje usa a Groq (`gpt-oss-120b`), com a chave no servidor. Está correto.
- Para um SaaS: limite de uso por empresa e por plano, registro de quanto cada empresa consumiu, e a regra de que a IA nunca executa ação sem confirmação (hoje já é assim; manter).
- O seu registro de 14/12 diz que o Cérebro central na tela inicial não é usado e atrapalha. A IA rende mais no ponto de uso: "preencher a partir da matrícula" no documento (a função `ler-documento` já faz isso), "escrever a mensagem de cobrança" na parcela e "resumir o trabalho" na ficha.

### 5.4 Celular

- O menu inferior e as telas principais funcionam em 375 px.
- Faltam os moldes específicos de celular (`InicioCelular`, `TrabalhoCelular` e `ComandoCelular`).
- No campo, o uso principal é: abrir o trabalho, marcar o checklist, tirar foto e anexar. Um botão "Foto" direto no checklist (câmera do celular → anexo do item) resolve isso.
- Instalar como aplicativo (PWA, com ícone na tela inicial e funcionamento básico sem sinal) é barato e conta muito na venda.

## 6. O que falta para ser um produto comercial

### 6.1 Entrada do cliente

1. **Página pública** (site de vendas): o que é, para quem, preços e "Testar grátis por 14 dias".
2. **Criar conta da empresa sozinho:** e-mail, senha e nome da empresa. Isso cria a empresa e o primeiro admin.
3. **Primeiro acesso** nos 4 passos do molde: empresa e marca; responsável técnico; serviços (escolher entre modelos prontos); cobrança e equipe.
4. **Dados de exemplo** opcionais ("ver o sistema com um cliente de demonstração"), apagáveis com um clique e sempre marcados como exemplo.
5. **Esqueci a senha** e **entrar com Google** (o Supabase oferece os dois; hoje estão fora porque não estão configurados).

### 6.2 Planos e cobrança da assinatura

Sugestão de planos (valores a validar com o mercado):

| Plano | Para quem | Inclui |
|-------|-----------|--------|
| Essencial | profissional autônomo | 1 usuário; clientes, trabalhos, documentos e cobrança manual |
| Escritório | 2 a 5 pessoas | até 5 usuários; Pix e boleto com baixa automática; lembretes automáticos; IA com limite |
| Empresa | mais de 5 | usuários ilimitados; modelos de documento próprios; relatórios; suporte prioritário |

- Cobrança da assinatura por Stripe ou Asaas (o Asaas é forte no Brasil, com Pix, boleto e nota fiscal).
- Período de teste, bloqueio gentil por atraso (o sistema fica só leitura, nunca apaga), troca de plano e cancelamento pela própria tela.
- Tela "Plano e cobrança" em Configurações.

### 6.3 Jurídico e confiança

- Termos de uso e política de privacidade (já existe `src/lib/privacidade.ts`; revisar para o modelo SaaS).
- LGPD: o sistema guarda CPF, RG, endereço e matrícula de terceiros. A empresa cliente é a controladora e você é o operador. São necessários um contrato de operador, exportação e exclusão dos dados a pedido, e registro de acesso (quem viu ou alterou o quê). O `hbs_historico_events` já é a base desse registro.
- Responsabilidade técnica: deixar claro que o documento gerado é um rascunho até o responsável técnico aprovar. O ciclo da seção 4.2 resolve isso.

### 6.4 Operação

- Ambiente de teste separado do de produção (outro projeto Supabase e um "preview" da Vercel).
- Testes que simulam o uso de ponta a ponta (o Playwright já está instalado e não é usado): entrar, criar cliente, criar trabalho, gerar documento, registrar pagamento.
- Painel interno seu: empresas, plano, uso e erros.
- Central de ajuda curta (vídeos de 1 minuto por tarefa) e um botão de suporte pelo WhatsApp.

## 7. Experiência: simples, porém completa

O princípio da v2 continua certo: **cada tela responde "o que eu preciso fazer agora?"**. Regras para manter isso enquanto o produto cresce:

1. Uma ação principal por tela, sempre no mesmo lugar (no topo à direita).
2. Nada de campo obrigatório que o sistema possa descobrir sozinho: CNPJ preenche a empresa, CEP preenche o endereço, a matrícula preenche o imóvel (via IA, já existe).
3. Toda lista vazia explica o que é e tem o botão para começar.
4. Toda ação destrutiva pede confirmação e pode ser desfeita por alguns segundos.
5. Linguagem do usuário: "cobrança", "trabalho", "documento". Nunca "lançamento", "processo" ou "transação" na tela principal.
6. Os módulos extras (avaliações, cartório, precificação) ficam escondidos até a empresa ligar em Configurações, para um usuário novo não ver 20 opções no primeiro dia.

## 8. Plano recomendado (em ordem)

| Fase | Entrega | Esforço estimado | Precisa de migração |
|------|---------|------------------|---------------------|
| A | Corrigir cadastro e papéis no banco (2.1) e verificar tipos no build | 1 a 2 dias | sim |
| B | Folha padrão dos documentos, cor da marca aplicada, numeração automática, logo no Storage | 1 semana | sim (contador e bucket) |
| C | Ciclo do documento: aprovar, versão congelada em PDF e registro de envio | 1 semana | sim |
| D | Multiempresa: `empresa_id`, políticas por empresa e configurações por empresa, com teste de isolamento | 2 semanas | sim (a maior) |
| E | Criar conta da empresa, Primeiro acesso em 4 passos, convites por e-mail, esqueci a senha | 1 semana | sim (convites) |
| F | Serviços editáveis (etapas, checklist, documentos sugeridos) e modelos de documento editáveis | 2 semanas | sim |
| G | Pix e boleto com baixa automática; lembretes automáticos | 1 a 2 semanas | sim |
| H | Planos e assinatura, termos, LGPD, monitoramento de erros, testes de ponta a ponta | 2 semanas | sim |
| I | Celular (moldes), PWA e foto no checklist | 1 semana | não |
| J | Desempenho: carregar por tela e dividir o pacote | 1 semana | não |

As fases A e B valem a pena mesmo que o SaaS demore: a A fecha uma falha real e a B deixa os documentos da própria HBS mais consistentes.
