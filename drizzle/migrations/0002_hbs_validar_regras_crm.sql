-- Database integration tests; the inner subtransaction rolls back all test data.
do $crm_verification$
declare
  person_id uuid;
  client_id uuid;
  context_name text;
  tested integer := 0;
  table_name text;
  privilege_name text;
begin
  foreach table_name in array array['hbs_pessoas', 'hbs_participantes'] loop
    foreach privilege_name in array array['SELECT', 'INSERT', 'UPDATE', 'DELETE'] loop
      if not has_table_privilege('authenticated', 'public.' || table_name, privilege_name) then
        raise exception 'CRM authenticated privilege missing: %.%', table_name, privilege_name;
      end if;
      if has_table_privilege('anon', 'public.' || table_name, privilege_name) then
        raise exception 'CRM anonymous privilege forbidden: %.%', table_name, privilege_name;
      end if;
    end loop;
    if not exists (select 1 from pg_class c join pg_namespace n on n.oid=c.relnamespace where n.nspname='public' and c.relname=table_name and c.relrowsecurity) then
      raise exception 'CRM RLS missing: %', table_name;
    end if;
    if not exists (select 1 from pg_policies p where p.schemaname='public' and p.tablename=table_name and p.cmd='ALL' and 'authenticated'=any(p.roles) and p.qual='true' and p.with_check='true') then
      raise exception 'CRM shared authenticated access policy missing: %', table_name;
    end if;
  end loop;
  begin
    insert into public.hbs_clients (nome, foto) values ('CRM migration verification', 'verification-photo') returning id into client_id;
    insert into public.hbs_pessoas (nome, cliente_id) values ('CRM migration verification', client_id) returning id into person_id;
    foreach context_name in array array['cliente', 'proposta', 'contrato', 'servico'] loop
      insert into public.hbs_participantes (pessoa_id, contexto_tipo, contexto_id) values (person_id, context_name, client_id);
      tested := tested + 1;
    end loop;
    begin
      insert into public.hbs_participantes (pessoa_id, contexto_tipo, contexto_id) values (person_id, 'invalido', client_id);
      raise exception 'Invalid CRM context was accepted';
    exception when check_violation then
      tested := tested + 1;
    end;
    delete from public.hbs_clients where id=client_id;
    if exists (select 1 from public.hbs_pessoas where id=person_id and cliente_id is not null) then
      raise exception 'Deleting client must clear only person client link';
    end if;
    if not exists (select 1 from public.hbs_pessoas where id=person_id) then
      raise exception 'Deleting client must preserve person';
    end if;
    delete from public.hbs_pessoas where id=person_id;
    if exists (select 1 from public.hbs_participantes where pessoa_id=person_id) then
      raise exception 'Deleting person must cascade to participants';
    end if;
    raise exception using errcode='P9001', message='Rollback verification rows';
  exception when sqlstate 'P9001' then
    null;
  end;
  if tested <> 5 then
    raise exception 'Expected 4 valid CRM contexts and one rejected context, got %', tested;
  end if;
end;
$crm_verification$;
