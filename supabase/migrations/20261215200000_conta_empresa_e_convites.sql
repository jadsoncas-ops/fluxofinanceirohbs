-- ============================================================================
-- Fase E da auditoria (docs/auditoria-saas.md, seção 6.1): uma empresa nova
-- cria a própria conta, passa pelo Primeiro acesso e convida a equipe por e-mail.
--
-- O que muda:
--   1. hbs_empresas ganha `primeiro_acesso_concluido` (coluna NOVA). A HBS já
--      fica como concluída, então nada muda para você.
--   2. Tabela nova hbs_convites: convite por e-mail (para quem, papel, se aprova
--      documentos, quem convidou, quando foi aceito). O e-mail em si é enviado
--      pela função do servidor `convidar-membro` (arquivo separado), usando o
--      convite nativo do Supabase.
--   3. O gatilho de cadastro passa a decidir, nesta ordem:
--        a) primeira conta do banco          → HBS (como hoje; não acontece mais na prática)
--        b) pessoa convidada por e-mail      → entra na empresa do convite
--        c) código de convite                → entra na empresa do código (como hoje)
--        d) cadastro com nome de empresa     → cria a empresa e vira administrador
--        e) nada disso                       → conta sem acesso (como hoje)
--   4. Empresa nova já nasce com as configurações vazias e um código de convite.
--
-- Nada existente é apagado ou renomeado. Cancelar um convite ainda não aceito
-- remove só aquele convite pendente.
-- ============================================================================

-- 1. Primeiro acesso -----------------------------------------------------------------
alter table public.hbs_empresas add column if not exists primeiro_acesso_concluido boolean not null default false;
update public.hbs_empresas set primeiro_acesso_concluido = true where id = '00000000-0000-4000-8000-000000000001';

create or replace function public.hbs_concluir_primeiro_acesso()
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  if not public.hbs_eh_admin() then
    raise exception 'Só um administrador conclui o primeiro acesso.';
  end if;
  update public.hbs_empresas set primeiro_acesso_concluido = true where id = public.hbs_minha_empresa();
end;
$$;
revoke all on function public.hbs_concluir_primeiro_acesso() from public, anon;
grant execute on function public.hbs_concluir_primeiro_acesso() to authenticated;

-- O admin também pode corrigir o nome da empresa.
create or replace function public.hbs_renomear_empresa(nome text)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  if not public.hbs_eh_admin() then
    raise exception 'Só um administrador muda o nome da empresa.';
  end if;
  if coalesce(trim(nome), '') = '' then
    raise exception 'Informe o nome da empresa.';
  end if;
  update public.hbs_empresas set nome = trim(hbs_renomear_empresa.nome) where id = public.hbs_minha_empresa();
end;
$$;
revoke all on function public.hbs_renomear_empresa(text) from public, anon;
grant execute on function public.hbs_renomear_empresa(text) to authenticated;

-- 2. Convites por e-mail -------------------------------------------------------------------
create table if not exists public.hbs_convites (
  id uuid primary key default gen_random_uuid(),
  empresa_id uuid not null default public.hbs_minha_empresa() references public.hbs_empresas(id),
  email text not null,
  papel text not null default 'membro' check (papel in ('admin', 'membro')),
  pode_aprovar_documentos boolean not null default false,
  -- Código secreto que só vai no e-mail do convite: sem ele, cadastrar o mesmo e-mail não entra na empresa.
  token uuid not null default gen_random_uuid(),
  convidado_por uuid references auth.users(id),
  criado_em timestamptz not null default now(),
  aceito_em timestamptz,
  aceito_por uuid references auth.users(id)
);
create unique index if not exists hbs_convites_pendente_unico on public.hbs_convites (empresa_id, lower(email)) where aceito_em is null;
create index if not exists hbs_convites_email on public.hbs_convites (lower(email)) where aceito_em is null;

alter table public.hbs_convites enable row level security;
-- O Supabase libera tudo em tabela nova por padrão: tira e libera só o necessário.
revoke all on public.hbs_convites from anon, authenticated;
-- Admins leem os convites, mas não o código secreto.
grant select (id, empresa_id, email, papel, pode_aprovar_documentos, convidado_por, criado_em, aceito_em, aceito_por) on public.hbs_convites to authenticated;
grant delete on public.hbs_convites to authenticated;
grant all on public.hbs_convites to service_role;
-- Admins veem os convites da empresa e cancelam os pendentes. Quem cria é a função do servidor.
create policy "admins_veem_convites" on public.hbs_convites for select to authenticated
  using (empresa_id = public.hbs_minha_empresa() and public.hbs_eh_admin());
create policy "admins_cancelam_pendentes" on public.hbs_convites for delete to authenticated
  using (empresa_id = public.hbs_minha_empresa() and public.hbs_eh_admin() and aceito_em is null);

-- 3. Gatilho de cadastro ----------------------------------------------------------------------
create or replace function public.hbs_criar_perfil_no_cadastro()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  total integer;
  empresa uuid;
  nome_novo text;
  codigo text;
  nome_empresa text;
  conv record;
begin
  perform pg_advisory_xact_lock(hashtext('hbs_criar_perfil_no_cadastro'));

  select count(*) into total from public.hbs_profiles;
  nome_novo := coalesce(nullif(new.raw_user_meta_data ->> 'nome', ''), new.email, 'Usuário');
  codigo := coalesce(new.raw_user_meta_data ->> 'convite', '');
  nome_empresa := trim(coalesce(new.raw_user_meta_data ->> 'empresa_nome', ''));

  -- a) primeira conta do banco
  if total = 0 then
    insert into public.hbs_profiles (id, nome, role, empresa_id, pode_aprovar_documentos)
    values (new.id, nome_novo, 'admin', '00000000-0000-4000-8000-000000000001', true);
    return new;
  end if;

  -- b) convite por e-mail. O código secreto vem só no e-mail do convite: assim ninguém
  --    "pega" um convite cadastrando por conta própria o e-mail de outra pessoa.
  if coalesce(new.raw_user_meta_data ->> 'convite_token', '') <> '' then
    select * into conv from public.hbs_convites
    where lower(email) = lower(new.email) and aceito_em is null
      and token::text = new.raw_user_meta_data ->> 'convite_token'
    limit 1;
    if found then
      insert into public.hbs_profiles (id, nome, role, empresa_id, pode_aprovar_documentos)
      values (new.id, nome_novo, conv.papel, conv.empresa_id, conv.pode_aprovar_documentos);
      update public.hbs_convites set aceito_em = now(), aceito_por = new.id where id = conv.id;
      return new;
    end if;
  end if;

  -- c) código de convite
  if codigo <> '' then
    select empresa_id into empresa from public.hbs_app_settings
    where key = 'invite_code' and value ->> 'code' = codigo;
    if empresa is not null then
      insert into public.hbs_profiles (id, nome, role, empresa_id) values (new.id, nome_novo, 'membro', empresa);
      return new;
    end if;
  end if;

  -- d) empresa nova
  if nome_empresa <> '' then
    insert into public.hbs_empresas (nome) values (left(nome_empresa, 120)) returning id into empresa;
    insert into public.hbs_profiles (id, nome, role, empresa_id, pode_aprovar_documentos)
    values (new.id, nome_novo, 'admin', empresa, true);
    insert into public.hbs_app_settings (empresa_id, key, value) values
      (empresa, 'company_config', jsonb_build_object('nomeFantasia', left(nome_empresa, 120))),
      (empresa, 'precificacao_config', '{}'::jsonb),
      (empresa, 'invite_code', jsonb_build_object('code', upper(substr(md5(random()::text || clock_timestamp()::text), 1, 10))));
    return new;
  end if;

  -- e) sem acesso
  return new;
end;
$$;

-- DEPOIS DE RODAR, confira:
--   select nome, primeiro_acesso_concluido from hbs_empresas;
