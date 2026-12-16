# Nova identidade visual — guia de aplicação

> Para o Claude Code aplicar no sistema existente.
> **Muda só a aparência.** Não muda o que cada tela faz, a ordem dos passos, as rotas nem os dados.
> Referência visual: os arquivos `.dc.html` em `docs/design/identidade/` (login no computador, login no celular e Início). São HTML com estilos inline: copie medidas, cores e estrutura de lá.
> **Os dados dos arquivos de referência são fictícios** (Marina Demonstração, Casa da Marina, Ana Lopes, R$ 1.500,00 etc.). Use sempre os dados reais do banco.
> Nome do produto: **provisório "Prumo"**. Deixe o nome numa constante única (`BRAND_NAME`) para trocar depois num lugar só.

---

## 0. Regras de trabalho

1. Primeiro, mapeie onde ficam hoje as cores, fontes e componentes base (Tailwind config, CSS global, shadcn/ui, tema). Me mostre o plano antes de alterar.
2. Centralize tudo em **tokens** (seção 2). Nenhuma cor hex solta nos componentes depois da mudança.
3. Aplique em fases: (1) tokens e fontes, (2) componentes base, (3) menu lateral e barra do celular, (4) login, (5) Início, (6) demais telas. Pare ao fim de cada fase para eu revisar.
4. Não altere banco, rotas, textos de regra de negócio nem a ordem dos passos. Não faça push sem eu pedir.
5. Ao terminar cada fase, confira o contraste (WCAG AA) e o celular em 390 px.

---

## 1. Princípios

- **Telas de trabalho claras e calmas.** O visual técnico (fundo azul-marinho com grade) entra forte **só** na tela de entrada e na faixa "Comece por aqui". No resto, só em detalhes.
- **Números em fonte de largura fixa**: valores, datas, prazos, contagens e códigos.
- **Verde, âmbar e vermelho só para situação**: em dia, atenção, atrasado. Nunca para decorar.
- **Uma única ação principal por tela**, com o botão de ação. Todo o resto usa botão secundário.
- Nada de neon, brilho, gradiente colorido ou fundo escuro nas telas de trabalho.

---

## 2. Tokens de cor

```css
:root {
  /* Base */
  --navy-950: #0A1628;   /* menu lateral, login, faixa "Comece por aqui" */
  --navy-900: #12233F;   /* fundo do ícone, hover no menu */
  --navy-800: #142A4A;   /* item ativo no menu */
  --navy-line: #1C3152;  /* divisórias no menu */

  /* Marca (só sobre fundo escuro) */
  --brand: #2DD4BF;          /* verde-água: símbolo, rótulos e botão sobre azul-marinho */
  --brand-ink: #0A1628;      /* texto em cima de --brand */

  /* Ação (sobre fundo claro) */
  --action: #0B7A75;         /* botão principal, links */
  --action-hover: #095F5B;
  --on-action: #FFFFFF;

  /* Fundos e bordas */
  --bg: #F5F7FA;             /* fundo das páginas */
  --bg-header: #F8FAFC;      /* faixa do cabeçalho da página */
  --surface: #FFFFFF;        /* cartões */
  --border: #E2E7EE;         /* borda de cartão */
  --divider: #EDF1F5;        /* linha entre itens */
  --input-border: #CBD4E1;
  --grid-light: #E9EEF4;     /* grade de planta em fundo claro */

  /* Texto */
  --text: #0B1526;
  --text-2: #52627A;         /* secundário (contraste AA em branco e em --bg) */
  --text-on-dark: #FFFFFF;
  --text-on-dark-2: #C3CEDC;
  --text-on-dark-3: #94A3B8;

  /* Situação */
  --ok-bg: #E6F6EE;   --ok: #067A46;     /* em dia, concluído, recebido */
  --warn-bg: #FFF4DB; --warn: #8A5300;   /* atenção: prazo próximo, parado, revisar */
  --late-bg: #FDECEA; --late: #B42318;   /* atrasado, vencido, problema */
  --neutral-bg: #EEF2F7; --neutral: #3B4A61; /* a vencer, programado, rascunho, arquivado */
  --warn-bar: #E0A100;                   /* segmento "parado" na barra de etapas */
  --late-on-dark: #FCA5A5;               /* texto de atraso sobre azul-marinho */
}
```

O dourado e o azul `#1A56A6` antigos **saem**. Mapeie cada uso antigo para o token novo e me mostre a tabela "cor antiga → token".

---

## 3. Tipografia

```html
<link href="https://fonts.googleapis.com/css2?family=Plus+Jakarta+Sans:wght@600;700;800&family=Inter:wght@400;500;600&family=JetBrains+Mono:wght@500;600&display=swap" rel="stylesheet">
```

| Uso | Fonte | Tamanho / peso |
|---|---|---|
| Título da página (h1) | Plus Jakarta Sans | 32 px / 800, espaçamento -0,025em |
| Título do login | Plus Jakarta Sans | 48 px / 800 (celular: 30 px) |
| Título de seção (h2) | Plus Jakarta Sans | 18 px / 700 |
| Texto | Inter | 15 px / 400–600 (secundário 13–14 px) |
| Botões e rótulos de campo | Inter | 14–15 px / 600 |
| Valores em destaque | JetBrains Mono | 26 px / 600 |
| Valores e datas em listas | JetBrains Mono | 12–18 px / 500–600 |
| Rótulo técnico (data no topo, "01 · COMECE POR AQUI") | JetBrains Mono | 11–12 px, MAIÚSCULAS, espaçamento 0,1–0,12em |

Use `font-variant-numeric: tabular-nums` em tudo que for número. Crie as classes utilitárias `font-display`, `font-sans` e `font-mono`.

---

## 4. Forma, espaço e toque

- Raio: cartões 12 px, botões e campos 10–12 px, chips de situação 6 px (mais "técnico" que pílula).
- Cartão: fundo `--surface`, borda 1 px `--border`, sem sombra (exceção: prévia de documento).
- Espaçamento base de 4 px. Padding de cartão 18–20 px, gap entre blocos 24 px, margem lateral da página 40 px (celular: 16–24 px).
- Altura mínima: botão 40 px no computador e 48–52 px no celular; campo 48 px; item de menu 44 px.

---

## 5. Componentes

### Botões
- **Principal** (um por tela): fundo `--action`, texto branco. Hover `--action-hover`.
- **Principal sobre azul-marinho** (faixa "Comece por aqui" e login): fundo `--brand`, texto `--brand-ink`.
- **Secundário**: fundo branco, borda `--input-border`, texto `--text`.
- O texto é sempre um verbo: Gerar, Abrir, Revisar, Cobrar cliente, Enviar lembrete por WhatsApp.

### Chip de situação
Retângulo de 24 px de altura, raio 6, com um quadradinho de 6 × 6 px na cor do texto antes do rótulo.
`ok` (em dia) · `warn` (atenção, revisar) · `late` (atrasado) · `neutral` (a vencer, programada, rascunho).
Um único componente `<StatusChip tone="ok|warn|late|neutral">` e um único arquivo de mapeamento status → tom.

### Menu lateral
- Fundo `--navy-950`, largura de cerca de 232 px.
- Topo: símbolo de 34 px + nome em Plus Jakarta 800, 20 px, minúsculo, branco.
- Itens: texto `#B7C3D4`, ícone de traço com espessura 1,8.
- **Ativo**: fundo `--navy-800`, texto branco e **barrinha vertical de 3 px em `--brand` à esquerda**.
- Rodapé: Relatórios e Configurações em `--text-on-dark-3`, e o usuário com iniciais em mono, na cor `--brand`.

### Cabeçalho da página
- Faixa com fundo `--bg-header`, **grade de planta clara** (24 px, linhas `--grid-light`) e borda inferior.
- Data em mono na cor `--action` ("TER · 15 DEZ 2026"), h1 e frase curta.
- À direita, ação secundária (ex.: Novo trabalho).

### Faixa "Comece por aqui"
- Fundo `--navy-950` com grade de 24 px em verde-água a 10% de opacidade, raio 14.
- Rótulo mono em `--brand`, título em Plus Jakarta 21 px, detalhe com o valor em mono branco e o atraso em `--late-on-dark`.
- Botão principal em `--brand`. É **a** ação principal do Início.

### Painel de números
- Cartão dividido em 4 células, cada uma clicável: rótulo em maiúsculas de 11 px, valor em mono 26 px e linha de contexto.
- O valor só fica vermelho ou âmbar quando representa atraso ou atenção.
- **Nunca mostrar número sem a linha de contexto** (ex.: "1 parcela · Marina Demonstração").

### Barra de etapas
- 6 segmentos de 6 px de altura, raio 2, gap 3 px.
- Feito `--action`, atual `--brand`, parado `--warn-bar`, futuro `--border`.
- Ao lado, em mono: "2/6 · LEVANT.".

### Seções numeradas
Títulos de seção do Início prefixados com número em mono `--action`: 01, 02, 03, 04.

### Grade de planta (CSS)
```css
.grade-escura{background-color:#0A1628;background-image:
 linear-gradient(rgba(45,212,191,.10) 1px,transparent 1px),
 linear-gradient(90deg,rgba(45,212,191,.10) 1px,transparent 1px),
 linear-gradient(rgba(45,212,191,.045) 1px,transparent 1px),
 linear-gradient(90deg,rgba(45,212,191,.045) 1px,transparent 1px);
 background-size:160px 160px,160px 160px,32px 32px,32px 32px}
.grade-clara{background-image:
 linear-gradient(#E9EEF4 1px,transparent 1px),
 linear-gradient(90deg,#E9EEF4 1px,transparent 1px);
 background-size:24px 24px}
```

---

## 6. Logo (provisório)

Símbolo: esquadro em verde-água com diagonal tracejada, num quadrado arredondado azul-marinho. Funciona em 16 px (favicon) e como ícone de celular.

```html
<svg viewBox="0 0 32 32" width="34" height="34" aria-hidden="true">
  <rect x="1" y="1" width="30" height="30" rx="8" fill="#12233F" stroke="#2DD4BF" stroke-opacity=".5"/>
  <path d="M9 7.5V23h15.5" fill="none" stroke="#2DD4BF" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/>
  <path d="M9 23 20 12" fill="none" stroke="#FFFFFF" stroke-width="2" stroke-linecap="round" stroke-dasharray="2.2 2.6"/>
  <circle cx="20" cy="12" r="2" fill="#FFFFFF"/>
</svg>
```
Nome: Plus Jakarta Sans 800, minúsculo, espaçamento -0,02em, ao lado do símbolo.
Gere a partir do SVG: `favicon.svg`, `favicon-32.png`, `apple-touch-icon.png` (180 px) e os ícones do PWA (192 e 512 px).

---

## 7. Telas

### Login (computador e celular)
- **Computador**: duas colunas.
  - **Esquerda** (cerca de 55%, `.grade-escura`):
    - logo;
    - rótulo mono "GESTÃO PARA ESCRITÓRIOS DE ENGENHARIA E ARQUITETURA";
    - título "Seu escritório no prumo, do contrato à entrega.";
    - frase curta;
    - linha de cota com as 6 etapas (Contrato, Levant., Projeto, Prefeitura, Cartório, Entrega);
    - carimbo de prancha no canto ("FOLHA 01/01 · ESCALA 1:1").
  - **Direita** (branca): "Entrar", e-mail, senha com "Esqueci a senha", **Entrar** (principal), divisor "ou", "Entrar com Google" (secundário) e "Criar conta do escritório".
- **Celular**: topo com `.grade-escura` (cerca de 300 px), logo e título curto. Embaixo, uma folha branca com cantos superiores de 24 px e o formulário, com botões de 52 px.
- Se o nome do produto mudar, o título pode mudar junto. Mantenha a estrutura.

### Início
Ordem de cima para baixo (não mudar):
1. Cabeçalho com grade clara.
2. Faixa "01 · Comece por aqui" com a ação principal.
3. Painel de 4 números com contexto.
4. Duas colunas: "02 · Para resolver hoje" (lista com chip de situação, título, detalhe e botão secundário) e "03 · Trabalhos em andamento" (nome, etapa em mono e barra de 6 segmentos).
5. "04 · Parcelas" do trabalho em destaque, com valores em mono.

O conteúdo vem dos dados reais, seguindo as regras de prioridade que o sistema já usa.

### Demais telas (Trabalhos, Documentos, Financeiro, Clientes, Relatórios, Configurações)
Aplique a mesma linguagem, sem mudar estrutura nem fluxo:
- cabeçalho com grade clara;
- tokens de cor;
- títulos em Plus Jakarta e números em mono;
- chips de situação novos;
- barra de etapas nova na página do trabalho;
- botão principal único em `--action`.

O quadro "Feito / Pendente / Próximo passo" usa a mesma faixa azul-marinho com grade na coluna "Próximo passo".

---

## 8. Checklist de aceite

- [ ] Nenhuma cor hex fora dos tokens.
- [ ] Contraste AA em todo texto (atenção: `--brand` nunca como texto sobre fundo claro).
- [ ] Todo número em JetBrains Mono com dígitos de largura fixa.
- [ ] Verde, âmbar e vermelho aparecem só como situação.
- [ ] No máximo um botão principal por tela.
- [ ] Celular em 390 px: nada estoura a largura e os alvos de toque têm ≥ 44 px.
- [ ] Favicon e ícone do app gerados a partir do símbolo.
- [ ] Nenhuma função, rota ou dado foi alterado.
