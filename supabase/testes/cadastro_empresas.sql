-- ============================================================================
-- Teste do cadastro (fase E). Roda inteiro dentro de uma transação e termina com
-- ROLLBACK: nada do que ele cria fica no banco. Qualquer falha interrompe com
-- "FALHOU: ...".
--
-- Confere:
--   1. Cadastro com nome de empresa cria a empresa, o administrador e as configurações.
--   2. Convite por e-mail com o código secreto certo entra na empresa do convite.
--   3. Mesmo e-mail convidado, mas sem o código secreto, não entra em empresa nenhuma.
--   4. Código secreto certo com outro e-mail não entra.
--   5. Cadastro sem nada continua sem acesso.
--   6. Um membro da empresa nova não vê nada da HBS, nem convites.
-- ============================================================================
begin;

do $$
declare
  nova uuid;
  n integer;
  tok uuid;
  perfil record;
begin
  -- 1. Empresa nova
  insert into auth.users (id, email, raw_user_meta_data)
  values ('00000000-0000-4000-8000-0000000000e1', 'dono-e@exemplo.invalid', '{"nome":"Dono E","empresa_nome":"Empresa Teste E"}');
  select * into perfil from public.hbs_profiles where id = '00000000-0000-4000-8000-0000000000e1';
  if not found then raise exception 'FALHOU: cadastro com empresa não criou perfil'; end if;
  if perfil.role <> 'admin' or not perfil.pode_aprovar_documentos then raise exception 'FALHOU: dono da empresa nova não é admin aprovador'; end if;
  if perfil.empresa_id = '00000000-0000-4000-8000-000000000001' then raise exception 'FALHOU: empresa nova caiu na HBS'; end if;
  nova := perfil.empresa_id;
  select count(*) into n from public.hbs_empresas where id = nova and nome = 'Empresa Teste E' and not primeiro_acesso_concluido;
  if n <> 1 then raise exception 'FALHOU: empresa nova não criada ou já marcada como configurada'; end if;
  select count(*) into n from public.hbs_app_settings where empresa_id = nova and key in ('company_config', 'precificacao_config', 'invite_code');
  if n <> 3 then raise exception 'FALHOU: empresa nova com % configurações (esperado 3)', n; end if;

  -- 2. Convite por e-mail com código certo
  insert into public.hbs_convites (empresa_id, email, papel, pode_aprovar_documentos)
  values (nova, 'Convidado-E@exemplo.invalid', 'membro', true) returning token into tok;
  insert into auth.users (id, email, raw_user_meta_data)
  values ('00000000-0000-4000-8000-0000000000e2', 'convidado-e@exemplo.invalid', jsonb_build_object('nome', 'Convidado', 'convite_token', tok));
  select * into perfil from public.hbs_profiles where id = '00000000-0000-4000-8000-0000000000e2';
  if not found or perfil.empresa_id <> nova or perfil.role <> 'membro' or not perfil.pode_aprovar_documentos then
    raise exception 'FALHOU: convidado não entrou na empresa certa com o papel do convite';
  end if;
  select count(*) into n from public.hbs_convites where token = tok and aceito_em is not null and aceito_por = '00000000-0000-4000-8000-0000000000e2';
  if n <> 1 then raise exception 'FALHOU: convite não marcado como aceito'; end if;

  -- 3. E-mail convidado sem o código secreto
  insert into public.hbs_convites (empresa_id, email) values (nova, 'alvo-e@exemplo.invalid') returning token into tok;
  insert into auth.users (id, email, raw_user_meta_data)
  values ('00000000-0000-4000-8000-0000000000e3', 'alvo-e@exemplo.invalid', '{"nome":"Intruso"}');
  if exists (select 1 from public.hbs_profiles where id = '00000000-0000-4000-8000-0000000000e3') then
    raise exception 'FALHOU: cadastro sem código secreto entrou pelo convite de e-mail';
  end if;

  -- 4. Código secreto certo, e-mail diferente
  insert into auth.users (id, email, raw_user_meta_data)
  values ('00000000-0000-4000-8000-0000000000e4', 'outro-e@exemplo.invalid', jsonb_build_object('convite_token', tok));
  if exists (select 1 from public.hbs_profiles where id = '00000000-0000-4000-8000-0000000000e4') then
    raise exception 'FALHOU: código secreto valeu para outro e-mail';
  end if;

  -- 5. Sem nada
  insert into auth.users (id, email, raw_user_meta_data) values ('00000000-0000-4000-8000-0000000000e5', 'solto-e@exemplo.invalid', '{}');
  if exists (select 1 from public.hbs_profiles where id = '00000000-0000-4000-8000-0000000000e5') then
    raise exception 'FALHOU: cadastro sem empresa nem convite ganhou acesso';
  end if;
end $$;

-- 6. Como o membro convidado da empresa nova
set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"00000000-0000-4000-8000-0000000000e2","role":"authenticated"}', true);
do $$
declare
  n integer;
begin
  select count(*) into n from public.hbs_clients;
  if n <> 0 then raise exception 'FALHOU: membro da empresa nova vê % clientes', n; end if;
  select count(*) into n from public.hbs_convites;
  if n <> 0 then raise exception 'FALHOU: membro (não admin) vê % convites', n; end if;
  select count(*) into n from public.hbs_empresas;
  if n <> 1 then raise exception 'FALHOU: membro vê % empresas', n; end if;
end $$;

-- Como o dono da empresa nova: vê os convites da empresa, mas não o código secreto.
select set_config('request.jwt.claims', '{"sub":"00000000-0000-4000-8000-0000000000e1","role":"authenticated"}', true);
do $$
declare
  n integer;
begin
  select count(*) into n from public.hbs_convites;
  if n <> 2 then raise exception 'FALHOU: dono vê % convites (esperado 2)', n; end if;
  begin
    perform token from public.hbs_convites limit 1;
    raise exception 'FALHOU: dono conseguiu ler o código secreto do convite';
  exception when insufficient_privilege then null;
  end;
  perform public.hbs_concluir_primeiro_acesso();
  select count(*) into n from public.hbs_empresas where primeiro_acesso_concluido;
  if n <> 1 then raise exception 'FALHOU: concluir primeiro acesso não marcou a empresa'; end if;
end $$;

reset role;
select 'CADASTRO OK' as resultado;
rollback;
