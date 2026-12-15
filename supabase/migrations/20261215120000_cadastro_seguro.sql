-- ============================================================================
-- Fase A da auditoria (docs/auditoria-saas.md, seção 2.1): cadastro e papéis
-- conferidos no banco, não só na tela.
--
-- O que muda:
--   1. Só quem tem perfil em hbs_profiles acessa os dados. Hoje basta ter uma
--      conta no Supabase Auth (que qualquer um cria pela API com a chave
--      pública do site) para ler e alterar tudo.
--   2. O perfil é criado pelo banco no momento do cadastro, e só quando:
--        a) é a primeira conta (vira admin), ou
--        b) o código de convite enviado no cadastro é o atual (vira membro).
--      O navegador não consegue mais criar perfil sozinho.
--   3. Ninguém troca o próprio papel. Só um admin muda o papel de outra pessoa,
--      pela função hbs_definir_papel, e o último admin não pode ser rebaixado.
--   4. Perfil novo nasce 'membro' (antes nascia 'admin').
--   5. O código de convite é trocado por um aleatório (os antigos estão no
--      repositório). O admin vê o novo em Configurações › Equipe e acesso.
--
-- O que NÃO muda:
--   - Nenhum dado é apagado, nenhuma tabela ou coluna é removida ou renomeada.
--   - Os perfis que já existem continuam com o mesmo papel.
--   - Membros continuam lendo e alterando os dados como hoje.
--
-- ANTES DE RODAR, confira quem perde acesso (contas sem perfil):
--   select u.id, u.email, u.created_at
--   from auth.users u left join public.hbs_profiles p on p.id = u.id
--   where p.id is null;
-- Se aparecer alguém legítimo, crie o perfil dele antes:
--   insert into public.hbs_profiles (id, nome, role) values ('<id>', '<nome>', 'membro');
-- ============================================================================

-- 1. Quem é membro --------------------------------------------------------------
create or replace function public.hbs_eh_membro()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (select 1 from public.hbs_profiles where id = auth.uid());
$$;

grant execute on function public.hbs_eh_membro() to authenticated;

create or replace function public.hbs_eh_admin()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (select 1 from public.hbs_profiles where id = auth.uid() and role = 'admin');
$$;

grant execute on function public.hbs_eh_admin() to authenticated;

-- 2. Políticas dos dados: troca "true" por "é membro" ----------------------------
-- Percorre as políticas com os nomes padrão do projeto em todas as tabelas hbs_
-- (menos hbs_profiles, tratada abaixo) e recria cada uma com a mesma operação.
do $$
declare
  p record;
  sql_nova text;
begin
  for p in
    select tablename, policyname, cmd as operacao
    from pg_policies
    where schemaname = 'public'
      and tablename like 'hbs\_%'
      and tablename <> 'hbs_profiles'
      and policyname in ('authenticated_all', 'authenticated_read', 'authenticated_update', 'authenticated_insert')
  loop
    execute format('drop policy %I on public.%I', p.policyname, p.tablename);
    sql_nova := case p.operacao
      when 'ALL'    then format('create policy %I on public.%I for all to authenticated using (public.hbs_eh_membro()) with check (public.hbs_eh_membro())', p.policyname, p.tablename)
      when 'SELECT' then format('create policy %I on public.%I for select to authenticated using (public.hbs_eh_membro())', p.policyname, p.tablename)
      when 'UPDATE' then format('create policy %I on public.%I for update to authenticated using (public.hbs_eh_membro()) with check (public.hbs_eh_membro())', p.policyname, p.tablename)
      when 'INSERT' then format('create policy %I on public.%I for insert to authenticated with check (public.hbs_eh_membro())', p.policyname, p.tablename)
      when 'DELETE' then format('create policy %I on public.%I for delete to authenticated using (public.hbs_eh_membro())', p.policyname, p.tablename)
    end;
    execute sql_nova;
  end loop;
end $$;

-- 3. Perfis ---------------------------------------------------------------------
alter table public.hbs_profiles alter column role set default 'membro';

-- O navegador não cria mais perfil: quem cria é o gatilho do cadastro (abaixo).
drop policy if exists "profiles_insert_self_limited" on public.hbs_profiles;
revoke insert on public.hbs_profiles from authenticated;

-- Só membros veem a lista de perfis.
drop policy if exists "profiles_select_all" on public.hbs_profiles;
create policy "profiles_select_members" on public.hbs_profiles for select to authenticated
  using (public.hbs_eh_membro());

-- Cada um ainda edita a própria linha, mas só o nome. O papel fica de fora.
revoke update on public.hbs_profiles from authenticated;
grant update (nome) on public.hbs_profiles to authenticated;

-- 4. Perfil criado no cadastro ----------------------------------------------------
create or replace function public.hbs_criar_perfil_no_cadastro()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  total integer;
  convite_atual text;
  nome_novo text;
begin
  -- Trava para duas pessoas não virarem "a primeira conta" ao mesmo tempo.
  perform pg_advisory_xact_lock(hashtext('hbs_criar_perfil_no_cadastro'));

  select count(*) into total from public.hbs_profiles;
  select value ->> 'code' into convite_atual from public.hbs_app_settings where key = 'invite_code';
  nome_novo := coalesce(nullif(new.raw_user_meta_data ->> 'nome', ''), new.email, 'Usuário');

  if total = 0 then
    insert into public.hbs_profiles (id, nome, role) values (new.id, nome_novo, 'admin');
  elsif convite_atual is not null
        and coalesce(new.raw_user_meta_data ->> 'convite', '') = convite_atual then
    insert into public.hbs_profiles (id, nome, role) values (new.id, nome_novo, 'membro');
  end if;
  -- Sem convite válido: a conta existe no Auth, mas sem perfil não acessa nada.
  return new;
end;
$$;

drop trigger if exists hbs_criar_perfil_no_cadastro on auth.users;
create trigger hbs_criar_perfil_no_cadastro
  after insert on auth.users
  for each row execute function public.hbs_criar_perfil_no_cadastro();

-- 5. Admin muda o papel de outra pessoa ---------------------------------------------
create or replace function public.hbs_definir_papel(usuario uuid, papel text)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  if not public.hbs_eh_admin() then
    raise exception 'Só um administrador pode mudar o papel de alguém.';
  end if;
  if papel not in ('admin', 'membro') then
    raise exception 'Papel inválido.';
  end if;
  if papel = 'membro'
     and (select count(*) from public.hbs_profiles where role = 'admin' and id <> usuario) = 0 then
    raise exception 'A empresa precisa ter pelo menos um administrador.';
  end if;
  update public.hbs_profiles set role = papel where id = usuario;
end;
$$;

revoke all on function public.hbs_definir_papel(uuid, text) from public, anon;
grant execute on function public.hbs_definir_papel(uuid, text) to authenticated;

-- 6. Convite: troca o código e deixa só admin ver ou trocar --------------------------
update public.hbs_app_settings
  set value = jsonb_build_object('code', upper(substr(md5(random()::text || clock_timestamp()::text), 1, 10)))
  where key = 'invite_code';

-- O código sai da leitura geral de hbs_app_settings; o admin lê e troca por funções.
drop policy if exists "authenticated_read" on public.hbs_app_settings;
create policy "authenticated_read" on public.hbs_app_settings for select to authenticated
  using (public.hbs_eh_membro() and key <> 'invite_code');
drop policy if exists "authenticated_update" on public.hbs_app_settings;
create policy "authenticated_update" on public.hbs_app_settings for update to authenticated
  using (public.hbs_eh_membro() and key <> 'invite_code')
  with check (public.hbs_eh_membro() and key <> 'invite_code');
drop policy if exists "authenticated_insert" on public.hbs_app_settings;
create policy "authenticated_insert" on public.hbs_app_settings for insert to authenticated
  with check (public.hbs_eh_membro() and key <> 'invite_code');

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
  return (select value ->> 'code' from public.hbs_app_settings where key = 'invite_code');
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
  insert into public.hbs_app_settings (key, value) values ('invite_code', jsonb_build_object('code', novo))
    on conflict (key) do update set value = excluded.value;
  return novo;
end;
$$;

revoke all on function public.hbs_ver_convite() from public, anon;
revoke all on function public.hbs_gerar_convite() from public, anon;
grant execute on function public.hbs_ver_convite() to authenticated;
grant execute on function public.hbs_gerar_convite() to authenticated;

-- hbs_check_invite_code continua existindo (a tela de cadastro usa para avisar
-- "convite inválido" antes de enviar), mas a decisão final é do gatilho acima.

-- DEPOIS DE RODAR, confira que não sobrou nenhuma política aberta:
--   select tablename, policyname, qual, with_check from pg_policies
--   where schemaname = 'public' and tablename like 'hbs\_%'
--     and (qual = 'true' or with_check = 'true');
-- O resultado deve vir vazio.
