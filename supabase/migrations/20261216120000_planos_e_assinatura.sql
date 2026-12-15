-- Fase H — planos e assinatura, sem intermediário de pagamento.
--
-- A empresa assinante paga por Pix na conta empresarial de quem opera a plataforma; quem opera
-- registra o pagamento no painel da plataforma, que estende "pago até". Nada é apagado por
-- atraso: passado o prazo de tolerância, a empresa fica SOMENTE LEITURA (vê e exporta tudo,
-- não grava) até regularizar.
--
-- Só ACRESCENTA: colunas novas em hbs_empresas, uma tabela de donos da plataforma, funções e
-- regras restritivas novas. Nenhuma coluna é renomeada, nenhuma regra existente é apagada,
-- nenhum dado é removido. A HBS fica no plano "cortesia" e nunca bloqueia.

-- 1. Plano da empresa -------------------------------------------------------------------------
alter table public.hbs_empresas
  add column if not exists plano text not null default 'teste',
  add column if not exists teste_ate date,
  add column if not exists pago_ate date,
  add column if not exists observacao_plano text;

do $$ begin
  alter table public.hbs_empresas add constraint hbs_empresas_plano_valido
    check (plano in ('teste', 'essencial', 'escritorio', 'empresa', 'cortesia'));
exception when duplicate_object then null; end $$;

-- A HBS (e qualquer empresa que já exista hoje) não perde acesso com esta migração.
update public.hbs_empresas set plano = 'cortesia' where id = '00000000-0000-4000-8000-000000000001';
update public.hbs_empresas set teste_ate = (now() at time zone 'America/Bahia')::date + 14
  where plano = 'teste' and teste_ate is null;

-- Empresa nova começa com 14 dias de teste.
alter table public.hbs_empresas alter column teste_ate set default ((now() at time zone 'America/Bahia')::date + 14);

-- 2. Pode gravar? ----------------------------------------------------------------------------
-- Tolerância de 7 dias depois do vencimento, para não bloquear por um Pix que atrasou um dia.
create or replace function public.hbs_empresa_pode_gravar(empresa uuid default public.hbs_minha_empresa())
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select coalesce((
    select e.plano = 'cortesia'
        or coalesce(e.teste_ate, '1900-01-01') >= (now() at time zone 'America/Bahia')::date
        or coalesce(e.pago_ate, '1900-01-01') + 7 >= (now() at time zone 'America/Bahia')::date
    from public.hbs_empresas e where e.id = empresa
  ), false);
$$;
revoke all on function public.hbs_empresa_pode_gravar(uuid) from public, anon;
grant execute on function public.hbs_empresa_pode_gravar(uuid) to authenticated, service_role;

-- 3. Somente leitura por atraso: regras RESTRITIVAS novas, somadas às que já existem ----------
-- Uma regra restritiva só pode negar; ela não amplia o acesso de ninguém. Leitura continua igual.
do $$
declare t text;
begin
  for t in
    select c.table_name from information_schema.columns c
    join information_schema.tables tb on tb.table_schema = c.table_schema and tb.table_name = c.table_name and tb.table_type = 'BASE TABLE'
    where c.table_schema = 'public' and c.column_name = 'empresa_id' and c.table_name like 'hbs\_%'
      and c.table_name not in ('hbs_empresas', 'hbs_profiles', 'hbs_convites')
  loop
    -- Já criadas (migração rodada de novo)? Pula a tabela; nada é apagado.
    continue when exists (select 1 from pg_policies where schemaname = 'public' and tablename = t and policyname = 'assinatura_em_dia_insere');
    execute format('create policy "assinatura_em_dia_insere" on public.%I as restrictive for insert to authenticated with check (public.hbs_empresa_pode_gravar())', t);
    execute format('create policy "assinatura_em_dia_altera" on public.%I as restrictive for update to authenticated using (public.hbs_empresa_pode_gravar())', t);
    execute format('create policy "assinatura_em_dia_apaga" on public.%I as restrictive for delete to authenticated using (public.hbs_empresa_pode_gravar())', t);
  end loop;
end $$;

-- 4. Donos da plataforma (quem registra pagamentos e vê todas as empresas) --------------------
create table if not exists public.hbs_plataforma_donos (
  user_id uuid primary key references auth.users(id) on delete cascade,
  criado_em timestamptz not null default now()
);
alter table public.hbs_plataforma_donos enable row level security;
revoke all on public.hbs_plataforma_donos from anon, authenticated;
grant all on public.hbs_plataforma_donos to service_role;

-- O primeiro administrador da HBS (quem criou o sistema) é o dono da plataforma.
insert into public.hbs_plataforma_donos (user_id)
select p.id from public.hbs_profiles p
where p.empresa_id = '00000000-0000-4000-8000-000000000001' and p.role = 'admin'
order by p.created_at asc limit 1
on conflict do nothing;

create or replace function public.hbs_sou_dono_da_plataforma()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (select 1 from public.hbs_plataforma_donos where user_id = auth.uid());
$$;
revoke all on function public.hbs_sou_dono_da_plataforma() from public, anon;
grant execute on function public.hbs_sou_dono_da_plataforma() to authenticated;

-- Lista de empresas para o painel da plataforma: só números, sem dados de clientes.
create or replace function public.hbs_plataforma_empresas()
returns table (id uuid, nome text, criada_em timestamptz, plano text, teste_ate date, pago_ate date,
               observacao_plano text, pode_gravar boolean, usuarios bigint, clientes bigint, trabalhos bigint)
language plpgsql
stable
security definer
set search_path = public
as $$
begin
  if not public.hbs_sou_dono_da_plataforma() then raise exception 'Só o dono da plataforma.'; end if;
  return query
    select e.id, e.nome, e.criada_em, e.plano, e.teste_ate, e.pago_ate, e.observacao_plano,
           public.hbs_empresa_pode_gravar(e.id),
           (select count(*) from public.hbs_profiles p where p.empresa_id = e.id),
           (select count(*) from public.hbs_clients c where c.empresa_id = e.id),
           (select count(*) from public.hbs_processes pr where pr.empresa_id = e.id)
    from public.hbs_empresas e order by e.criada_em;
end $$;
revoke all on function public.hbs_plataforma_empresas() from public, anon;
grant execute on function public.hbs_plataforma_empresas() to authenticated;

-- Registrar pagamento ou trocar plano de uma empresa.
create or replace function public.hbs_plataforma_definir_plano(empresa uuid, novo_plano text, novo_pago_ate date, obs text default null)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  if not public.hbs_sou_dono_da_plataforma() then raise exception 'Só o dono da plataforma.'; end if;
  update public.hbs_empresas
     set plano = novo_plano,
         pago_ate = novo_pago_ate,
         observacao_plano = coalesce(obs, observacao_plano)
   where id = empresa;
  if not found then raise exception 'Empresa não encontrada.'; end if;
end $$;
revoke all on function public.hbs_plataforma_definir_plano(uuid, text, date, text) from public, anon;
grant execute on function public.hbs_plataforma_definir_plano(uuid, text, date, text) to authenticated;

-- 5. A própria empresa vê o seu plano (a regra de leitura de hbs_empresas já existe; as colunas
-- novas entram nela). Ninguém altera o plano pelo app, só pela função acima.
revoke update on public.hbs_empresas from authenticated;
