-- ============================================================================
-- Teste dos planos (fase H). Roda depois da migração 20261216120000, numa
-- transação que termina com ROLLBACK: nada fica no banco. Imprime "PLANOS OK".
--
-- Cria a "Empresa Teste B" com teste vencido e confere: lê tudo, não grava;
-- registrar pagamento libera; a HBS (cortesia) grava normalmente; só o dono
-- da plataforma vê a lista de empresas e muda planos.
-- ============================================================================
begin;

insert into public.hbs_empresas (id, nome, plano, teste_ate) values ('00000000-0000-4000-8000-0000000000b2', 'Empresa Teste B', 'teste', current_date - 1);
insert into auth.users (id, email, raw_user_meta_data) values ('00000000-0000-4000-8000-0000000000b9', 'teste-b@exemplo.invalid', '{}'::jsonb);
insert into public.hbs_profiles (id, nome, role, empresa_id) values ('00000000-0000-4000-8000-0000000000b9', 'Usuário Teste B', 'admin', '00000000-0000-4000-8000-0000000000b2');
insert into public.hbs_clients (id, nome, empresa_id) values ('00000000-0000-4000-8000-0000000000c1', 'Cliente da Empresa B', '00000000-0000-4000-8000-0000000000b2');

select set_config('teste.dono', (select user_id::text from public.hbs_plataforma_donos limit 1), true);
do $$ begin
  if current_setting('teste.dono', true) is null or current_setting('teste.dono', true) = '' then raise exception 'FALHOU: nenhum dono da plataforma cadastrado'; end if;
  if (select plano from public.hbs_empresas where id = '00000000-0000-4000-8000-000000000001') <> 'cortesia' then raise exception 'FALHOU: HBS não está em cortesia'; end if;
end $$;

-- Como a Empresa B, com teste vencido ---------------------------------------------------
set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"00000000-0000-4000-8000-0000000000b9","role":"authenticated"}', true);
do $$
declare n integer;
begin
  select count(*) into n from public.hbs_clients;
  if n <> 1 then raise exception 'FALHOU: empresa bloqueada deveria continuar lendo (viu %)', n; end if;
  begin
    insert into public.hbs_clients (id, nome) values (gen_random_uuid(), 'Não deveria entrar');
    raise exception 'FALHOU: empresa bloqueada conseguiu criar cliente';
  exception when insufficient_privilege then null;
  end;
  update public.hbs_clients set nome = 'Alterado' where id = '00000000-0000-4000-8000-0000000000c1';
  get diagnostics n = row_count;
  if n <> 0 then raise exception 'FALHOU: empresa bloqueada alterou cliente'; end if;
  delete from public.hbs_clients where id = '00000000-0000-4000-8000-0000000000c1';
  get diagnostics n = row_count;
  if n <> 0 then raise exception 'FALHOU: empresa bloqueada apagou cliente'; end if;
  if public.hbs_sou_dono_da_plataforma() then raise exception 'FALHOU: Empresa B virou dona da plataforma'; end if;
  begin
    perform public.hbs_plataforma_definir_plano('00000000-0000-4000-8000-0000000000b2', 'empresa', current_date + 365);
    raise exception 'FALHOU: Empresa B mudou o próprio plano';
  exception when raise_exception then
    if sqlerrm like 'FALHOU%' then raise; end if;
  end;
end $$;

-- Como dono da plataforma: registra o pagamento ------------------------------------------
select set_config('request.jwt.claims', json_build_object('sub', current_setting('teste.dono'), 'role', 'authenticated')::text, true);
do $$
declare n integer;
begin
  select count(*) into n from public.hbs_plataforma_empresas();
  if n < 2 then raise exception 'FALHOU: dono vê % empresas', n; end if;
  perform public.hbs_plataforma_definir_plano('00000000-0000-4000-8000-0000000000b2', 'essencial', current_date + 30, 'Pix de teste');
  if not public.hbs_empresa_pode_gravar('00000000-0000-4000-8000-000000000001') then raise exception 'FALHOU: HBS em cortesia não grava'; end if;
end $$;

-- Empresa B depois do pagamento ---------------------------------------------------------
select set_config('request.jwt.claims', '{"sub":"00000000-0000-4000-8000-0000000000b9","role":"authenticated"}', true);
do $$
declare n integer;
begin
  update public.hbs_clients set nome = 'Alterado' where id = '00000000-0000-4000-8000-0000000000c1';
  get diagnostics n = row_count;
  if n <> 1 then raise exception 'FALHOU: depois do pagamento a Empresa B ainda não grava'; end if;
end $$;

do $$ begin raise notice 'PLANOS OK'; end $$;
rollback;
