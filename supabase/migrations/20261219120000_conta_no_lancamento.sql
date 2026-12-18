-- Conta em que o dinheiro entrou (ou de onde saiu). Com ela, o saldo da conta passa a ser
-- calculado: saldo informado + recebimentos − pagamentos ligados à conta. Registros antigos
-- ficam sem conta e não mudam nenhum saldo.
alter table public.hbs_transactions
  add column if not exists conta_id uuid references public.hbs_accounts(id) on delete set null;

create index if not exists hbs_transactions_conta_id_idx on public.hbs_transactions (conta_id) where conta_id is not null;

notify pgrst, 'reload schema';
