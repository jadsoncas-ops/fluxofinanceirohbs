-- ============================================================================
-- Teste de isolamento entre empresas (fase D). Roda inteiro dentro de uma
-- transação e termina com ROLLBACK: nada do que ele cria fica no banco.
--
-- Cria a "Empresa Teste B" com um usuário e um cliente, entra como esse
-- usuário e confere que ele não vê nem altera nada da HBS; depois entra como
-- um admin da HBS e confere que ele não vê nada da B. Qualquer falha
-- interrompe com uma mensagem "FALHOU: ...".
-- ============================================================================
begin;

-- Preparação (como dono do banco) ---------------------------------------------------
insert into public.hbs_empresas (id, nome) values ('00000000-0000-4000-8000-0000000000b2', 'Empresa Teste B');
insert into auth.users (id, email, raw_user_meta_data) values ('00000000-0000-4000-8000-0000000000b9', 'teste-b@exemplo.invalid', '{}'::jsonb);
-- Sem convite o gatilho não cria perfil; criamos o perfil da B aqui.
insert into public.hbs_profiles (id, nome, role, empresa_id) values ('00000000-0000-4000-8000-0000000000b9', 'Usuário Teste B', 'admin', '00000000-0000-4000-8000-0000000000b2');
insert into public.hbs_clients (id, nome, empresa_id) values ('00000000-0000-4000-8000-0000000000c1', 'Cliente da Empresa B', '00000000-0000-4000-8000-0000000000b2');

select set_config('teste.hbs_admin', (select id::text from public.hbs_profiles where empresa_id = '00000000-0000-4000-8000-000000000001' and role = 'admin' limit 1), true);
select set_config('teste.hbs_clientes', (select count(*)::text from public.hbs_clients where empresa_id = '00000000-0000-4000-8000-000000000001'), true);

-- Como usuário da Empresa B ------------------------------------------------------------
set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"00000000-0000-4000-8000-0000000000b9","role":"authenticated"}', true);

do $$
declare
  n integer;
  convite text;
begin
  select count(*) into n from public.hbs_clients;
  if n <> 1 then raise exception 'FALHOU: Empresa B vê % clientes (esperado 1, só o dela)', n; end if;

  select count(*) into n from public.hbs_processes;
  if n <> 0 then raise exception 'FALHOU: Empresa B vê % trabalhos da HBS', n; end if;
  select count(*) into n from public.hbs_transactions;
  if n <> 0 then raise exception 'FALHOU: Empresa B vê % lançamentos da HBS', n; end if;
  select count(*) into n from public.hbs_documents;
  if n <> 0 then raise exception 'FALHOU: Empresa B vê % documentos da HBS', n; end if;
  select count(*) into n from public.hbs_app_settings;
  if n <> 0 then raise exception 'FALHOU: Empresa B vê % configurações da HBS', n; end if;
  select count(*) into n from public.hbs_profiles;
  if n <> 1 then raise exception 'FALHOU: Empresa B vê % perfis (esperado 1)', n; end if;
  select count(*) into n from public.hbs_empresas;
  if n <> 1 then raise exception 'FALHOU: Empresa B vê % empresas (esperado 1)', n; end if;

  update public.hbs_clients set nome = nome where empresa_id = '00000000-0000-4000-8000-000000000001';
  get diagnostics n = row_count;
  if n <> 0 then raise exception 'FALHOU: Empresa B alterou % clientes da HBS', n; end if;

  begin
    insert into public.hbs_clients (id, nome, empresa_id) values (gen_random_uuid(), 'Intruso', '00000000-0000-4000-8000-000000000001');
    raise exception 'FALHOU: Empresa B conseguiu criar cliente na HBS';
  exception when insufficient_privilege then null;
  end;

  insert into public.hbs_clients (id, nome) values ('00000000-0000-4000-8000-0000000000c2', 'Cliente novo da B');
  select count(*) into n from public.hbs_clients where id = '00000000-0000-4000-8000-0000000000c2' and empresa_id = '00000000-0000-4000-8000-0000000000b2';
  if n <> 1 then raise exception 'FALHOU: cliente criado sem empresa_id não foi para a Empresa B'; end if;

  convite := public.hbs_ver_convite();
  if convite is not null then raise exception 'FALHOU: Empresa B leu um código de convite que não é dela'; end if;
end $$;

-- Como admin da HBS ---------------------------------------------------------------------
select set_config('request.jwt.claims', json_build_object('sub', current_setting('teste.hbs_admin'), 'role', 'authenticated')::text, true);

do $$
declare
  n integer;
begin
  select count(*) into n from public.hbs_clients;
  if n <> current_setting('teste.hbs_clientes')::integer then
    raise exception 'FALHOU: HBS vê % clientes (esperado %)', n, current_setting('teste.hbs_clientes');
  end if;
  select count(*) into n from public.hbs_clients where empresa_id = '00000000-0000-4000-8000-0000000000b2';
  if n <> 0 then raise exception 'FALHOU: HBS vê % clientes da Empresa B', n; end if;
  select count(*) into n from public.hbs_profiles where empresa_id = '00000000-0000-4000-8000-0000000000b2';
  if n <> 0 then raise exception 'FALHOU: HBS vê perfis da Empresa B'; end if;
end $$;

-- Como visitante sem login ---------------------------------------------------------------
reset role;
set local role anon;
do $$
declare
  n integer;
begin
  begin
    select count(*) into n from public.hbs_clients;
    if n <> 0 then raise exception 'FALHOU: visitante sem login vê % clientes', n; end if;
  exception when insufficient_privilege then null;
  end;
end $$;

reset role;
select 'ISOLAMENTO OK' as resultado;
rollback;
