-- Correção única: restantes de pagamento parcial criados sem o cliente (e, nos repasses, sem o
-- trabalho e o parceiro). O app passou a copiar esses vínculos da parcela original (17/12/2026);
-- aqui os registros antigos recebem o que faltava. Só preenche campos vazios, nunca sobrescreve.

-- 1. Parcelas "(Restante)": o cliente vem do trabalho.
update public.hbs_transactions t
set cliente_id = p.cliente_id
from public.hbs_processes p
where t.cliente_id is null
  and t.process_id = p.id
  and t.descricao ilike '%(Restante)%';

-- 2. Repasses "(Restante)": cliente e trabalho vêm da parcela a que estão presos.
update public.hbs_transactions t
set cliente_id = coalesce(t.cliente_id, pai.cliente_id),
    process_id = coalesce(t.process_id, pai.process_id)
from public.hbs_transactions pai
where t.is_repasse
  and t.parent_id = pai.id
  and (t.cliente_id is null or t.process_id is null)
  and t.descricao ilike '%(Restante)%';
