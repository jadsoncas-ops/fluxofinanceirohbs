# Fase G — Pix, boleto e lembretes automáticos

## G1. Pronto (sem intermediário, sem migração)

- Chave Pix em Configurações › Empresa (e no Primeiro acesso).
- Toda mensagem de cobrança por WhatsApp leva o **Pix copia e cola com o valor certo**, gerado no próprio
  app pelo padrão do Banco Central (BR Code). O dinheiro cai direto na conta da empresa, sem taxa.
- A janela "Cobrar" mostra o **QR Code** e o botão "Copiar código Pix".
- Limite: é um Pix estático. O banco não avisa o sistema quando o cliente paga, então a baixa continua
  sendo feita em "Receber". O identificador `COBaaaammdd` aparece no extrato e ajuda a conferir.

## G2. Baixa automática e lembretes que saem sozinhos (precisa de intermediário)

Para o sistema saber que o cliente pagou, a cobrança tem de ser emitida por um banco ou intermediário
que avise o sistema (webhook). Escolha sua, porque envolve contrato, taxas e conta da empresa:

| Opção | O que dá | Observação |
|---|---|---|
| **Asaas** | Pix dinâmico, boleto, cartão, link de pagamento; avisa o sistema quando paga; envia lembretes por e-mail/SMS (e WhatsApp, pago à parte) | Mais simples para escritório de serviços; ambiente de teste (sandbox) gratuito; taxa por cobrança paga |
| **Banco Inter PJ** | Pix cobrança e boleto com aviso de pagamento | Sem taxa de intermediário se a conta da empresa já é no Inter; exige certificado digital da API |
| **Mercado Pago / Efí** | Pix e boleto com aviso de pagamento | Alternativas equivalentes; taxas e cadastro próprios |

Confira as taxas atuais no site de cada um antes de decidir.

### Como fica no sistema (mesmo desenho para qualquer opção)

1. **Migração** (para aprovar quando a opção estiver escolhida):
   - `hbs_cobrancas_externas`: uma linha por parcela emitida no intermediário — `empresa_id`,
     `transacao_id` (a parcela em Lançamentos), `provedor`, `id_externo`, `pix_copia_cola`,
     `boleto_url`, `linha_digitavel`, `situacao`, `pago_em`, `valor_pago`. Regras por empresa.
   - Credenciais do intermediário **por empresa**, guardadas no cofre do Supabase (Vault), lidas só pelas
     funções do servidor. Ninguém no app enxerga a chave depois de cadastrada.
2. **Função `emitir-cobranca`**: botão "Gerar Pix/boleto" na parcela; cria a cobrança no intermediário e
   guarda o retorno. A mensagem de WhatsApp passa a usar esse Pix (dinâmico) e o link do boleto.
3. **Função `aviso-pagamento`** (webhook): o intermediário chama quando o cliente paga; a função confere
   a assinatura do aviso, marca a parcela como recebida (data e valor pagos) e registra no histórico do
   trabalho. A baixa manual continua existindo.
4. **Lembretes automáticos**: tarefa agendada no Supabase (pg_cron, diária) que, conforme a regra da
   empresa ("3 dias antes e no vencimento", "só no vencimento", "não enviar"):
   - por e-mail: envia pelo SMTP configurado na fase E;
   - por WhatsApp: hoje o app abre o WhatsApp para você enviar; envio 100% automático exige a API oficial
     do WhatsApp Business (contratada à parte) ou o canal do próprio intermediário.

### O que só você pode fazer
- Escolher o intermediário e abrir a conta (ou ativar a API no banco).
- Gerar as credenciais de **teste** primeiro; eu integro e testo no ambiente de teste, sem dinheiro real.
- Cadastrar as credenciais de produção você mesmo, quando aprovar.
