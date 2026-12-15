-- ============================================================================
-- Fase D da auditoria (docs/auditoria-saas.md, seção 2.2): multiempresa.
--
-- Hoje "ser da equipe" basta para ver tudo. Com mais de uma empresa no mesmo
-- banco, cada uma precisa ver só o que é dela. Esta migração:
--
--   1. Cria hbs_empresas e a empresa HBS (id fixo, abaixo).
--   2. Adiciona `empresa_id` em todas as tabelas hbs_ de dados e preenche com a
--      HBS em TODAS as linhas que já existem. A coluna nasce com valor padrão =
--      empresa de quem está logado, então o app não precisa mandar o campo.
--   3. Troca as regras de acesso de "é da equipe" para "é da MINHA empresa".
--   4. Ajusta chaves que eram únicas no banco inteiro e passam a ser por empresa:
--      configurações (company_config, invite_code…), contadores de numeração e
--      número do documento.
--   5. Ajusta as funções (convite, papéis, aprovação, envio, numeração) para
--      nunca tocar dados de outra empresa.
--   6. Arquivos no Storage passam a ficar numa pasta por empresa
--      (<empresa_id>/arquivo). Hoje não há nenhum arquivo nos buckets.
--
-- O que NÃO muda:
--   - Nenhum dado apagado. Nenhuma coluna removida ou renomeada.
--   - A HBS continua vendo exatamente o que vê hoje (tudo vira dela).
--   - As tabelas antigas sem prefixo hbs_ (accounts, clientes, users… do sistema
--     anterior) não são tocadas.
--   - Códigos de proposta (PRP-) e contrato (CTR-) continuam com numeração
--     única no banco todo; viram por empresa numa fase seguinte, se precisar.
--
-- A troca de chave primária de hbs_app_settings (de "key" para
-- "empresa_id + key") remove a restrição antiga e cria a nova; nenhuma linha
-- muda de valor.
-- ============================================================================

-- 1. Empresas -----------------------------------------------------------------------
create table if not exists public.hbs_empresas (
  id uuid primary key default gen_random_uuid(),
  nome text not null,
  criada_em timestamptz not null default now()
);
alter table public.hbs_empresas enable row level security;
grant select on public.hbs_empresas to authenticated;
grant all on public.hbs_empresas to service_role;

insert into public.hbs_empresas (id, nome)
select '00000000-0000-4000-8000-000000000001',
       coalesce(nullif(value ->> 'nomeFantasia', ''), nullif(value ->> 'razaoSocial', ''), 'HBS Engenharia')
from public.hbs_app_settings where key = 'company_config'
on conflict (id) do nothing;
insert into public.hbs_empresas (id, nome) values ('00000000-0000-4000-8000-000000000001', 'HBS Engenharia')
on conflict (id) do nothing;

-- 2. Perfil ligado à empresa ------------------------------------------------------------
alter table public.hbs_profiles add column if not exists empresa_id uuid references public.hbs_empresas(id);
update public.hbs_profiles set empresa_id = '00000000-0000-4000-8000-000000000001' where empresa_id is null;
alter table public.hbs_profiles alter column empresa_id set not null;

create or replace function public.hbs_minha_empresa()
returns uuid
language sql
stable
security definer
set search_path = public
as $$
  select empresa_id from public.hbs_profiles where id = auth.uid();
$$;
grant execute on function public.hbs_minha_empresa() to authenticated;

create policy "membros_veem_a_empresa" on public.hbs_empresas for select to authenticated
  using (id = public.hbs_minha_empresa());

-- 3. empresa_id em todas as tabelas de dados ----------------------------------------------
do $$
declare
  t text;
begin
  foreach t in array array[
    'hbs_accounts', 'hbs_app_settings', 'hbs_avaliacoes', 'hbs_clients', 'hbs_compromissos',
    'hbs_contadores_documento', 'hbs_contratos', 'hbs_documento_envios', 'hbs_documento_versoes',
    'hbs_documents', 'hbs_historico_events', 'hbs_participantes', 'hbs_partners', 'hbs_pessoas',
    'hbs_processes', 'hbs_propostas', 'hbs_tasks', 'hbs_transactions'
  ] loop
    execute format('alter table public.%I add column if not exists empresa_id uuid references public.hbs_empresas(id)', t);
    execute format('update public.%I set empresa_id = %L where empresa_id is null', t, '00000000-0000-4000-8000-000000000001');
    execute format('alter table public.%I alter column empresa_id set default public.hbs_minha_empresa()', t);
    execute format('alter table public.%I alter column empresa_id set not null', t);
    execute format('create index if not exists %I on public.%I (empresa_id)', t || '_empresa', t);
  end loop;
end $$;

-- 4. Regras de acesso: só a minha empresa ------------------------------------------------
do $$
declare
  t text;
begin
  foreach t in array array[
    'hbs_accounts', 'hbs_avaliacoes', 'hbs_clients', 'hbs_compromissos', 'hbs_contratos',
    'hbs_documents', 'hbs_historico_events', 'hbs_participantes', 'hbs_partners', 'hbs_pessoas',
    'hbs_processes', 'hbs_propostas', 'hbs_tasks', 'hbs_transactions'
  ] loop
    execute format('drop policy if exists "authenticated_all" on public.%I', t);
    execute format('create policy "authenticated_all" on public.%I for all to authenticated using (empresa_id = public.hbs_minha_empresa()) with check (empresa_id = public.hbs_minha_empresa())', t);
  end loop;

  foreach t in array array['hbs_documento_versoes', 'hbs_documento_envios'] loop
    execute format('drop policy if exists "membros_leem" on public.%I', t);
    execute format('create policy "membros_leem" on public.%I for select to authenticated using (empresa_id = public.hbs_minha_empresa())', t);
  end loop;
end $$;

drop policy if exists "authenticated_read" on public.hbs_app_settings;
create policy "authenticated_read" on public.hbs_app_settings for select to authenticated
  using (empresa_id = public.hbs_minha_empresa() and key <> 'invite_code');
drop policy if exists "authenticated_update" on public.hbs_app_settings;
create policy "authenticated_update" on public.hbs_app_settings for update to authenticated
  using (empresa_id = public.hbs_minha_empresa() and key <> 'invite_code')
  with check (empresa_id = public.hbs_minha_empresa() and key <> 'invite_code');
drop policy if exists "authenticated_insert" on public.hbs_app_settings;
create policy "authenticated_insert" on public.hbs_app_settings for insert to authenticated
  with check (empresa_id = public.hbs_minha_empresa() and key <> 'invite_code');

drop policy if exists "profiles_select_members" on public.hbs_profiles;
create policy "profiles_select_members" on public.hbs_profiles for select to authenticated
  using (empresa_id = public.hbs_minha_empresa());

-- 5. Chaves que passam a ser por empresa ---------------------------------------------------
alter table public.hbs_app_settings drop constraint hbs_app_settings_pkey;
alter table public.hbs_app_settings add primary key (empresa_id, key);
-- Um código de convite identifica uma empresa só.
create unique index if not exists hbs_app_settings_convite_unico on public.hbs_app_settings ((value ->> 'code')) where key = 'invite_code';

alter table public.hbs_contadores_documento drop constraint hbs_contadores_documento_pkey;
alter table public.hbs_contadores_documento add primary key (empresa_id, prefixo, ano);

drop index if exists public.hbs_documents_numero_unico;
create unique index if not exists hbs_documents_numero_unico on public.hbs_documents (empresa_id, numero) where numero is not null;

-- 6. Funções ------------------------------------------------------------------------------

-- Cadastro: primeira conta do banco vai para a HBS (como hoje); com convite, entra
-- na empresa dona daquele código.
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
  convite text;
begin
  perform pg_advisory_xact_lock(hashtext('hbs_criar_perfil_no_cadastro'));

  select count(*) into total from public.hbs_profiles;
  nome_novo := coalesce(nullif(new.raw_user_meta_data ->> 'nome', ''), new.email, 'Usuário');
  convite := coalesce(new.raw_user_meta_data ->> 'convite', '');

  if total = 0 then
    insert into public.hbs_profiles (id, nome, role, empresa_id, pode_aprovar_documentos)
    values (new.id, nome_novo, 'admin', '00000000-0000-4000-8000-000000000001', true);
    return new;
  end if;

  if convite <> '' then
    select empresa_id into empresa from public.hbs_app_settings
    where key = 'invite_code' and value ->> 'code' = convite;
    if empresa is not null then
      insert into public.hbs_profiles (id, nome, role, empresa_id) values (new.id, nome_novo, 'membro', empresa);
    end if;
  end if;
  return new;
end;
$$;

create or replace function public.hbs_definir_papel(usuario uuid, papel text)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  minha uuid := public.hbs_minha_empresa();
begin
  if not public.hbs_eh_admin() then
    raise exception 'Só um administrador pode mudar o papel de alguém.';
  end if;
  if papel not in ('admin', 'membro') then
    raise exception 'Papel inválido.';
  end if;
  if not exists (select 1 from public.hbs_profiles where id = usuario and empresa_id = minha) then
    raise exception 'Pessoa não encontrada na sua empresa.';
  end if;
  if papel = 'membro'
     and (select count(*) from public.hbs_profiles where role = 'admin' and empresa_id = minha and id <> usuario) = 0 then
    raise exception 'A empresa precisa ter pelo menos um administrador.';
  end if;
  update public.hbs_profiles set role = papel where id = usuario and empresa_id = minha;
end;
$$;

create or replace function public.hbs_definir_aprovador(usuario uuid, pode boolean)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  if not public.hbs_eh_admin() then
    raise exception 'Só um administrador define quem aprova documentos.';
  end if;
  update public.hbs_profiles set pode_aprovar_documentos = pode
  where id = usuario and empresa_id = public.hbs_minha_empresa();
  if not found then
    raise exception 'Pessoa não encontrada na sua empresa.';
  end if;
end;
$$;

create or replace function public.hbs_ver_convite()
returns text
language plpgsql
stable
security definer
set search_path = public
as $$
begin
  if not public.hbs_eh_admin() then
    raise exception 'Só um administrador vê o código de convite.';
  end if;
  return (select value ->> 'code' from public.hbs_app_settings
          where key = 'invite_code' and empresa_id = public.hbs_minha_empresa());
end;
$$;

create or replace function public.hbs_gerar_convite()
returns text
language plpgsql
security definer
set search_path = public
as $$
declare
  novo text := upper(substr(md5(random()::text || clock_timestamp()::text), 1, 10));
begin
  if not public.hbs_eh_admin() then
    raise exception 'Só um administrador gera um novo código de convite.';
  end if;
  insert into public.hbs_app_settings (empresa_id, key, value)
  values (public.hbs_minha_empresa(), 'invite_code', jsonb_build_object('code', novo))
  on conflict (empresa_id, key) do update set value = excluded.value;
  return novo;
end;
$$;

create or replace function public.hbs_numerar_documento(documento uuid)
returns text
language plpgsql
security definer
set search_path = public
as $$
declare
  doc record;
  pfx text;
  ano_doc integer;
  seq integer;
  novo text;
begin
  if not public.hbs_eh_membro() then
    raise exception 'Sem acesso.';
  end if;

  select id, numero, tipo_tecnico, created_at, empresa_id into doc
  from public.hbs_documents
  where id = documento and empresa_id = public.hbs_minha_empresa()
  for update;
  if not found then
    raise exception 'Documento não encontrado.';
  end if;
  if doc.numero is not null then
    return doc.numero;
  end if;

  pfx := public.hbs_prefixo_documento(doc.tipo_tecnico);
  ano_doc := extract(year from (doc.created_at at time zone 'America/Bahia'))::integer;

  insert into public.hbs_contadores_documento as c (empresa_id, prefixo, ano, ultimo) values (doc.empresa_id, pfx, ano_doc, 1)
    on conflict (empresa_id, prefixo, ano) do update set ultimo = c.ultimo + 1
    returning ultimo into seq;

  novo := pfx || '-' || ano_doc || '-' || lpad(seq::text, 4, '0');
  update public.hbs_documents set numero = novo where id = documento;
  return novo;
end;
$$;

create or replace function public.hbs_aprovar_documento(documento uuid, texto text, html_path text, pdf_path text)
returns integer
language plpgsql
security definer
set search_path = public
as $$
declare
  doc record;
  v integer;
  nome_aprovador text;
begin
  if not public.hbs_pode_aprovar() then
    raise exception 'Só o responsável técnico pode aprovar documentos.';
  end if;

  select id, versao, numero, empresa_id into doc from public.hbs_documents
  where id = documento and empresa_id = public.hbs_minha_empresa()
  for update;
  if not found then
    raise exception 'Documento não encontrado.';
  end if;
  v := case when doc.versao ~ '^[0-9]+$' then doc.versao::integer else 1 end;

  if exists (select 1 from public.hbs_documento_versoes where documento_id = documento and versao = v) then
    raise exception 'A versão % deste documento já foi aprovada. Para mudar, gere uma nova versão.', v;
  end if;

  select coalesce(nome, 'Responsável técnico') into nome_aprovador from public.hbs_profiles where id = auth.uid();

  insert into public.hbs_documento_versoes (empresa_id, documento_id, versao, numero, texto, html_path, pdf_path, aprovado_por, aprovado_por_nome)
  values (doc.empresa_id, documento, v, doc.numero, texto, html_path, pdf_path, auth.uid(), nome_aprovador);

  update public.hbs_documents set situacao = 'Aprovado', updated_at = now() where id = documento;
  return v;
end;
$$;

create or replace function public.hbs_registrar_envio(documento uuid, canal text, destinatario text, observacao text)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  minha uuid := public.hbs_minha_empresa();
  v integer;
  nome_quem text;
begin
  if minha is null then
    raise exception 'Sem acesso.';
  end if;
  if not exists (select 1 from public.hbs_documents where id = documento and empresa_id = minha) then
    raise exception 'Documento não encontrado.';
  end if;

  select max(versao) into v from public.hbs_documento_versoes where documento_id = documento;
  if v is null then
    raise exception 'Só um documento aprovado pode ser enviado.';
  end if;

  select coalesce(nome, 'Equipe') into nome_quem from public.hbs_profiles where id = auth.uid();

  insert into public.hbs_documento_envios (empresa_id, documento_id, versao, canal, destinatario, observacao, enviado_por, enviado_por_nome)
  values (minha, documento, v, canal, nullif(destinatario, ''), nullif(observacao, ''), auth.uid(), nome_quem);

  update public.hbs_documents set situacao = 'Enviado', updated_at = now()
  where id = documento and situacao in ('Aprovado', 'Enviado');
end;
$$;

-- 7. Storage: uma pasta por empresa ----------------------------------------------------------
drop policy if exists "marca_membros_enviam" on storage.objects;
create policy "marca_membros_enviam" on storage.objects for insert to authenticated
  with check (bucket_id = 'marca' and (storage.foldername(name))[1] = public.hbs_minha_empresa()::text);
drop policy if exists "marca_membros_trocam" on storage.objects;
create policy "marca_membros_trocam" on storage.objects for update to authenticated
  using (bucket_id = 'marca' and (storage.foldername(name))[1] = public.hbs_minha_empresa()::text)
  with check (bucket_id = 'marca' and (storage.foldername(name))[1] = public.hbs_minha_empresa()::text);
drop policy if exists "marca_membros_removem" on storage.objects;
create policy "marca_membros_removem" on storage.objects for delete to authenticated
  using (bucket_id = 'marca' and (storage.foldername(name))[1] = public.hbs_minha_empresa()::text);

drop policy if exists "documentos_membros_leem" on storage.objects;
create policy "documentos_membros_leem" on storage.objects for select to authenticated
  using (bucket_id = 'documentos' and (storage.foldername(name))[1] = public.hbs_minha_empresa()::text);
drop policy if exists "documentos_aprovador_envia" on storage.objects;
create policy "documentos_aprovador_envia" on storage.objects for insert to authenticated
  with check (bucket_id = 'documentos' and public.hbs_pode_aprovar()
              and (storage.foldername(name))[1] = public.hbs_minha_empresa()::text);

-- DEPOIS DE RODAR: rode supabase/testes/isolamento_empresas.sql (cria uma empresa
-- de teste dentro de uma transação, confere que ela não vê nada da HBS e desfaz tudo).
