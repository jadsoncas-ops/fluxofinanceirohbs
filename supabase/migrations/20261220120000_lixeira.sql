-- ============================================================================
-- Item 8 da auditoria de usabilidade: desfazer em toda exclusão + lixeira de 30 dias.
--
-- Como funciona:
--   - Excluir pelo app chama hbs_mover_para_lixeira em vez de um DELETE direto.
--     A função copia as linhas que vão sumir (e as que somem junto, em cascata:
--     trabalho -> parcelas e tarefas, lançamento -> parcelas filhas...) e anota
--     as referências que o banco vai zerar (ON DELETE SET NULL). Depois apaga.
--   - hbs_restaurar_da_lixeira devolve tudo: insere de pai para filho e refaz
--     as referências zeradas.
--   - Itens com mais de 30 dias saem da lixeira na próxima exclusão.
--
-- As duas funções rodam com as permissões de quem chama (security invoker):
-- a regra "só a minha empresa" de cada tabela continua valendo.
--
-- O que NÃO muda: nenhuma tabela existente é alterada; nenhum dado apagado.
-- ============================================================================

create table if not exists public.hbs_lixeira (
  id uuid primary key default gen_random_uuid(),
  empresa_id uuid not null default public.hbs_minha_empresa() references public.hbs_empresas(id),
  tipo text not null,
  rotulo text not null,
  apagados jsonb not null default '[]'::jsonb,   -- [{tabela, nivel, linhas: [...]}]
  desligados jsonb not null default '[]'::jsonb, -- [{tabela, coluna, pares: [[id, valor]...]}]
  excluido_por uuid default auth.uid(),
  excluido_em timestamptz not null default now()
);
create index if not exists hbs_lixeira_empresa on public.hbs_lixeira (empresa_id, excluido_em desc);

alter table public.hbs_lixeira enable row level security;
drop policy if exists "authenticated_all" on public.hbs_lixeira;
create policy "authenticated_all" on public.hbs_lixeira for all to authenticated
  using (empresa_id = public.hbs_minha_empresa())
  with check (empresa_id = public.hbs_minha_empresa());
grant select, insert, update, delete on public.hbs_lixeira to authenticated;
grant all on public.hbs_lixeira to service_role;

-- Só tabelas de dados da empresa entram e saem da lixeira.
create or replace function public.hbs_lixeira_tabela_ok(t text)
returns boolean
language sql
immutable
as $$
  select t = any (array[
    'hbs_accounts', 'hbs_avaliacoes', 'hbs_clients', 'hbs_compromissos', 'hbs_contratos',
    'hbs_documents', 'hbs_historico_events', 'hbs_participantes', 'hbs_partners', 'hbs_pessoas',
    'hbs_processes', 'hbs_propostas', 'hbs_tasks', 'hbs_transactions'
  ]);
$$;

-- p_alvos: [{"tabela": "hbs_processes", "ids": ["..."]}, ...]
-- Chamadas com o mesmo p_id somam no mesmo item da lixeira (ex.: trabalho + documentos dele).
create or replace function public.hbs_mover_para_lixeira(p_id uuid, p_alvos jsonb, p_tipo text, p_rotulo text)
returns void
language plpgsql
security invoker
set search_path = public
as $$
declare
  fila jsonb := '[]'::jsonb;
  item jsonb;
  pos int := 0;
  v_tab text;
  v_nivel int;
  v_ids uuid[];
  v_linhas jsonb;
  v_filhos uuid[];
  v_pares jsonb;
  visto uuid[] := '{}';
  apagados jsonb := '[]'::jsonb;
  desligados jsonb := '[]'::jsonb;
  fk record;
begin
  for item in select value from jsonb_array_elements(p_alvos) loop
    if not public.hbs_lixeira_tabela_ok(item ->> 'tabela') then
      raise exception 'Tabela fora da lixeira: %', item ->> 'tabela';
    end if;
    fila := fila || jsonb_build_array(jsonb_build_object('t', item ->> 'tabela', 'ids', item -> 'ids', 'n', 0));
  end loop;

  -- Percorre o que some junto, em largura.
  while pos < jsonb_array_length(fila) loop
    item := fila -> pos;
    pos := pos + 1;
    v_tab := item ->> 't';
    v_nivel := (item ->> 'n')::int;

    select array_agg(x::uuid) into v_ids
    from jsonb_array_elements_text(item -> 'ids') x
    where not (x::uuid = any (visto));
    continue when v_ids is null;

    execute format('select coalesce(jsonb_agg(to_jsonb(r)), ''[]''::jsonb), array_agg(r.id) from public.%I r where r.id = any ($1)', v_tab)
      into v_linhas, v_ids using v_ids;
    continue when v_ids is null;

    visto := visto || v_ids;
    apagados := apagados || jsonb_build_array(jsonb_build_object('tabela', v_tab, 'nivel', v_nivel, 'linhas', v_linhas));

    for fk in
      select cl.relname::text as filho, a.attname::text as coluna, c.confdeltype as acao
      from pg_constraint c
      join pg_class cl on cl.oid = c.conrelid
      join pg_namespace ns on ns.oid = cl.relnamespace and ns.nspname = 'public'
      join pg_attribute a on a.attrelid = c.conrelid and a.attnum = c.conkey[1]
      where c.contype = 'f'
        and c.confrelid = format('public.%I', v_tab)::regclass
        and array_length(c.conkey, 1) = 1
    loop
      if fk.acao = 'c' then
        execute format('select array_agg(id) from public.%I where %I = any ($1)', fk.filho, fk.coluna)
          into v_filhos using v_ids;
        if v_filhos is not null then
          fila := fila || jsonb_build_array(jsonb_build_object('t', fk.filho, 'ids', to_jsonb(v_filhos), 'n', v_nivel + 1));
        end if;
      elsif fk.acao = 'n' then
        execute format('select jsonb_agg(jsonb_build_array(id, %I)) from public.%I where %I = any ($1)', fk.coluna, fk.filho, fk.coluna)
          into v_pares using v_ids;
        if v_pares is not null then
          desligados := desligados || jsonb_build_array(jsonb_build_object('tabela', fk.filho, 'coluna', fk.coluna, 'pares', v_pares));
        end if;
      end if;
    end loop;
  end loop;

  if jsonb_array_length(apagados) = 0 then
    return;
  end if;

  delete from public.hbs_lixeira where excluido_em < now() - interval '30 days';

  insert into public.hbs_lixeira (id, tipo, rotulo, apagados, desligados)
  values (p_id, p_tipo, p_rotulo, apagados, desligados)
  on conflict (id) do update
    set apagados = public.hbs_lixeira.apagados || excluded.apagados,
        desligados = public.hbs_lixeira.desligados || excluded.desligados;

  for item in select value from jsonb_array_elements(p_alvos) loop
    select array_agg(x::uuid) into v_ids from jsonb_array_elements_text(item -> 'ids') x;
    execute format('delete from public.%I where id = any ($1)', item ->> 'tabela') using v_ids;
  end loop;
end;
$$;

create or replace function public.hbs_restaurar_da_lixeira(p_id uuid)
returns void
language plpgsql
security invoker
set search_path = public
as $$
declare
  v_apagados jsonb;
  v_desligados jsonb;
  pendentes jsonb;
  restantes jsonb;
  item jsonb;
  par jsonb;
  andou boolean;
begin
  select apagados, desligados into v_apagados, v_desligados from public.hbs_lixeira where id = p_id;
  if v_apagados is null then
    raise exception 'Este item não está mais na lixeira.';
  end if;

  select coalesce(jsonb_agg(e order by (e ->> 'nivel')::int), '[]'::jsonb) into pendentes
  from jsonb_array_elements(v_apagados) e;

  -- Insere de pai para filho. Se um grupo depende de outro que ainda não voltou,
  -- tenta de novo na próxima volta.
  loop
    restantes := '[]'::jsonb;
    andou := false;
    for item in select value from jsonb_array_elements(pendentes) loop
      if not public.hbs_lixeira_tabela_ok(item ->> 'tabela') then
        raise exception 'Tabela fora da lixeira: %', item ->> 'tabela';
      end if;
      begin
        execute format('insert into public.%1$I select * from jsonb_populate_recordset(null::public.%1$I, $1) on conflict (id) do nothing', item ->> 'tabela')
          using item -> 'linhas';
        andou := true;
      exception when foreign_key_violation then
        restantes := restantes || jsonb_build_array(item);
      end;
    end loop;
    exit when jsonb_array_length(restantes) = 0;
    if not andou then
      raise exception 'Não deu para restaurar: algo de que este item depende foi apagado de vez.';
    end if;
    pendentes := restantes;
  end loop;

  for item in select value from jsonb_array_elements(v_desligados) loop
    if not public.hbs_lixeira_tabela_ok(item ->> 'tabela') then
      continue;
    end if;
    for par in select value from jsonb_array_elements(item -> 'pares') loop
      execute format('update public.%1$I set %2$I = $1 where id = $2 and %2$I is null', item ->> 'tabela', item ->> 'coluna')
        using (par ->> 1)::uuid, (par ->> 0)::uuid;
    end loop;
  end loop;

  delete from public.hbs_lixeira where id = p_id;
end;
$$;

grant execute on function public.hbs_lixeira_tabela_ok(text) to authenticated;
grant execute on function public.hbs_mover_para_lixeira(uuid, jsonb, text, text) to authenticated;
grant execute on function public.hbs_restaurar_da_lixeira(uuid) to authenticated;

notify pgrst, 'reload schema';
