-- Repasse como regra do trabalho: "Fulano recebe 10% de cada parcela" ou "R$ 500 no total".
-- O app gera, a partir da regra, a conta a pagar de cada parcela, presa a ela (parent_id), para ser
-- paga junto com o recebimento. Lista de { id, partnerId, modo: 'percentual' | 'valor', valor }.
alter table public.hbs_processes add column if not exists repasses jsonb;
