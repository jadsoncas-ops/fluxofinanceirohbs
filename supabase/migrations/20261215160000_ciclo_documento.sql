-- ============================================================================
-- Fase C da auditoria (docs/auditoria-saas.md, seção 4.2) e especificação v2
-- (seção 8): ciclo do documento com aprovação, versão congelada e envio.
--
-- Ciclo: Rascunho → Em revisão → Aprovado → Enviado → Arquivado.
-- Os 48 documentos atuais continuam "Concluído" (nada é renomeado). Eles seguem
-- contando como prontos e podem ser aprovados quando forem abertos de novo.
--
-- O que muda:
--   1. hbs_profiles ganha `pode_aprovar_documentos` (coluna NOVA, padrão falso).
--      Quem já é admin hoje recebe verdadeiro. Só quem tem essa marca aprova um
--      documento. Fica separado de "admin" porque, numa empresa com mais gente,
--      quem administra o sistema nem sempre é o responsável técnico.
--   2. Tabela nova hbs_documento_versoes: uma linha por versão aprovada, com
--      número, versão, quem aprovou e quando, o texto do documento e os arquivos
--      congelados (HTML exato e PDF). Não aceita alteração nem exclusão: é a
--      prova do que foi aprovado.
--   3. Tabela nova hbs_documento_envios: para quem, por qual canal e quando cada
--      versão foi enviada. Também não aceita alteração nem exclusão.
--   4. Bucket privado "documentos" no Storage para os arquivos congelados. Só a
--      equipe lê; ninguém sobrescreve nem apaga.
--   5. Funções hbs_aprovar_documento e hbs_registrar_envio, que fazem cada
--      passo de uma vez só no banco (registro + situação do documento).
--
-- Nada existente é apagado, renomeado ou alterado além da situação dos
-- documentos que passarem por estes passos daqui para frente.
-- ============================================================================

-- 1. Quem aprova -------------------------------------------------------------------
alter table public.hbs_profiles add column if not exists pode_aprovar_documentos boolean not null default false;
update public.hbs_profiles set pode_aprovar_documentos = true where role = 'admin';

create or replace function public.hbs_pode_aprovar()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (select 1 from public.hbs_profiles where id = auth.uid() and pode_aprovar_documentos);
$$;
grant execute on function public.hbs_pode_aprovar() to authenticated;

-- Admin liga ou desliga a marca de outra pessoa (ninguém marca a si mesmo pelo app).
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
  update public.hbs_profiles set pode_aprovar_documentos = pode where id = usuario;
end;
$$;
revoke all on function public.hbs_definir_aprovador(uuid, boolean) from public, anon;
grant execute on function public.hbs_definir_aprovador(uuid, boolean) to authenticated;

-- 2. Versões aprovadas --------------------------------------------------------------
create table if not exists public.hbs_documento_versoes (
  id uuid primary key default gen_random_uuid(),
  documento_id uuid not null references public.hbs_documents(id) on delete restrict,
  versao integer not null,
  numero text,
  texto text not null,
  html_path text,
  pdf_path text,
  aprovado_por uuid not null references auth.users(id),
  aprovado_por_nome text not null,
  aprovado_em timestamptz not null default now(),
  unique (documento_id, versao)
);
alter table public.hbs_documento_versoes enable row level security;
grant select on public.hbs_documento_versoes to authenticated;
grant all on public.hbs_documento_versoes to service_role;
create policy "membros_leem" on public.hbs_documento_versoes for select to authenticated using (public.hbs_eh_membro());
-- Sem insert/update/delete para o app: só a função hbs_aprovar_documento grava.

-- 3. Envios ---------------------------------------------------------------------------
create table if not exists public.hbs_documento_envios (
  id uuid primary key default gen_random_uuid(),
  documento_id uuid not null references public.hbs_documents(id) on delete restrict,
  versao integer not null,
  canal text not null check (canal in ('whatsapp', 'email', 'pdf_baixado', 'em_maos', 'protocolo')),
  destinatario text,
  observacao text,
  enviado_por uuid not null references auth.users(id),
  enviado_por_nome text not null,
  enviado_em timestamptz not null default now()
);
alter table public.hbs_documento_envios enable row level security;
grant select on public.hbs_documento_envios to authenticated;
grant all on public.hbs_documento_envios to service_role;
create policy "membros_leem" on public.hbs_documento_envios for select to authenticated using (public.hbs_eh_membro());

create index if not exists hbs_documento_versoes_doc on public.hbs_documento_versoes (documento_id);
create index if not exists hbs_documento_envios_doc on public.hbs_documento_envios (documento_id);

-- 4. Arquivos congelados ----------------------------------------------------------------
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('documentos', 'documentos', false, 20971520, array['application/pdf', 'text/html'])
on conflict (id) do nothing;

drop policy if exists "documentos_membros_leem" on storage.objects;
create policy "documentos_membros_leem" on storage.objects for select to authenticated
  using (bucket_id = 'documentos' and public.hbs_eh_membro());
-- Só quem aprova envia arquivos, e nunca por cima de um existente (sem update/delete).
drop policy if exists "documentos_aprovador_envia" on storage.objects;
create policy "documentos_aprovador_envia" on storage.objects for insert to authenticated
  with check (bucket_id = 'documentos' and public.hbs_pode_aprovar());

-- 5. Passos do ciclo ----------------------------------------------------------------------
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

  select id, versao, numero into doc from public.hbs_documents where id = documento for update;
  if not found then
    raise exception 'Documento não encontrado.';
  end if;
  v := case when doc.versao ~ '^[0-9]+$' then doc.versao::integer else 1 end;

  if exists (select 1 from public.hbs_documento_versoes where documento_id = documento and versao = v) then
    raise exception 'A versão % deste documento já foi aprovada. Para mudar, gere uma nova versão.', v;
  end if;

  select coalesce(nome, 'Responsável técnico') into nome_aprovador from public.hbs_profiles where id = auth.uid();

  insert into public.hbs_documento_versoes (documento_id, versao, numero, texto, html_path, pdf_path, aprovado_por, aprovado_por_nome)
  values (documento, v, doc.numero, texto, html_path, pdf_path, auth.uid(), nome_aprovador);

  update public.hbs_documents set situacao = 'Aprovado', updated_at = now() where id = documento;
  return v;
end;
$$;
revoke all on function public.hbs_aprovar_documento(uuid, text, text, text) from public, anon;
grant execute on function public.hbs_aprovar_documento(uuid, text, text, text) to authenticated;

create or replace function public.hbs_registrar_envio(documento uuid, canal text, destinatario text, observacao text)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v integer;
  nome_quem text;
begin
  if not public.hbs_eh_membro() then
    raise exception 'Sem acesso.';
  end if;

  select max(versao) into v from public.hbs_documento_versoes where documento_id = documento;
  if v is null then
    raise exception 'Só um documento aprovado pode ser enviado.';
  end if;

  select coalesce(nome, 'Equipe') into nome_quem from public.hbs_profiles where id = auth.uid();

  insert into public.hbs_documento_envios (documento_id, versao, canal, destinatario, observacao, enviado_por, enviado_por_nome)
  values (documento, v, canal, nullif(destinatario, ''), nullif(observacao, ''), auth.uid(), nome_quem);

  update public.hbs_documents set situacao = 'Enviado', updated_at = now()
  where id = documento and situacao in ('Aprovado', 'Enviado');
end;
$$;
revoke all on function public.hbs_registrar_envio(uuid, text, text, text) from public, anon;
grant execute on function public.hbs_registrar_envio(uuid, text, text, text) to authenticated;

alter publication supabase_realtime add table public.hbs_documento_versoes, public.hbs_documento_envios;

-- DEPOIS DE RODAR, confira:
--   select nome, role, pode_aprovar_documentos from hbs_profiles;
--   select id, public from storage.buckets where id = 'documentos';
