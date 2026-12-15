-- ============================================================================
-- Fase B da auditoria (docs/auditoria-saas.md, seção 4): numeração oficial dos
-- documentos e logo da empresa no Storage.
--
-- O que muda:
--   1. hbs_documents ganha a coluna `numero` (ex.: MEM-2026-0007). É uma coluna
--      NOVA e opcional; nada existente é alterado ou removido.
--   2. Um contador por tipo de documento e ano (hbs_contadores_documento), usado
--      por uma função do banco para que duas pessoas salvando ao mesmo tempo
--      nunca recebam o mesmo número.
--   3. Os 48 documentos que já existem recebem número na ordem em que foram
--      criados, dentro de cada tipo e ano. Só preenche a coluna nova.
--   4. Um bucket "marca" no Storage para a logo da empresa. Hoje a logo seria
--      gravada como texto base64 dentro das configurações, e cada abertura do
--      sistema baixaria a imagem inteira junto com os dados. A leitura é pública
--      (a logo aparece em documentos impressos); só membros enviam ou trocam.
--
-- Prefixos: MEM memorial · NBR quadro ABNT · INS instituição · CON convenção ·
-- ISI instituição simplificada · LAU laudo · REQ requerimento · AVB averbação ·
-- PRC procuração · CRF carta de reforma · ANU anuência · DES descarte.
-- ============================================================================

-- 1. Coluna nova -------------------------------------------------------------------
alter table public.hbs_documents add column if not exists numero text;
create unique index if not exists hbs_documents_numero_unico on public.hbs_documents (numero) where numero is not null;

-- 2. Contador ----------------------------------------------------------------------
create table if not exists public.hbs_contadores_documento (
  prefixo text not null,
  ano integer not null,
  ultimo integer not null default 0,
  primary key (prefixo, ano)
);
alter table public.hbs_contadores_documento enable row level security;
-- Sem políticas: ninguém lê ou altera direto; só as funções abaixo (security definer).
grant all on public.hbs_contadores_documento to service_role;

create or replace function public.hbs_prefixo_documento(tipo text)
returns text
language sql
immutable
as $$
  select case tipo
    when 'memorial' then 'MEM'
    when 'abnt' then 'NBR'
    when 'instituicao' then 'INS'
    when 'convencao' then 'CON'
    when 'instituicao_simplificada' then 'ISI'
    when 'laudo' then 'LAU'
    when 'requerimento' then 'REQ'
    when 'requerimento_averbacao' then 'AVB'
    when 'procuracao' then 'PRC'
    when 'carta_reforma' then 'CRF'
    when 'declaracao_anuencia' then 'ANU'
    when 'descarte_entulhos' then 'DES'
    else 'DOC'
  end;
$$;

-- Devolve o número do documento; na primeira chamada, gera e grava.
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

  select id, numero, tipo_tecnico, created_at into doc
  from public.hbs_documents where id = documento for update;
  if not found then
    raise exception 'Documento não encontrado.';
  end if;
  if doc.numero is not null then
    return doc.numero;
  end if;

  pfx := public.hbs_prefixo_documento(doc.tipo_tecnico);
  ano_doc := extract(year from (doc.created_at at time zone 'America/Bahia'))::integer;

  insert into public.hbs_contadores_documento as c (prefixo, ano, ultimo) values (pfx, ano_doc, 1)
    on conflict (prefixo, ano) do update set ultimo = c.ultimo + 1
    returning ultimo into seq;

  novo := pfx || '-' || ano_doc || '-' || lpad(seq::text, 4, '0');
  update public.hbs_documents set numero = novo where id = documento;
  return novo;
end;
$$;

revoke all on function public.hbs_numerar_documento(uuid) from public, anon;
grant execute on function public.hbs_numerar_documento(uuid) to authenticated;

-- 3. Numera os documentos técnicos que já existem, na ordem de criação ------------
with ordenados as (
  select id,
         public.hbs_prefixo_documento(tipo_tecnico) as pfx,
         extract(year from (created_at at time zone 'America/Bahia'))::integer as ano_doc,
         row_number() over (
           partition by public.hbs_prefixo_documento(tipo_tecnico), extract(year from (created_at at time zone 'America/Bahia'))
           order by created_at, id
         ) as seq
  from public.hbs_documents
  where tipo_tecnico is not null and numero is null
)
update public.hbs_documents d
  set numero = o.pfx || '-' || o.ano_doc || '-' || lpad(o.seq::text, 4, '0')
  from ordenados o
  where d.id = o.id;

insert into public.hbs_contadores_documento (prefixo, ano, ultimo)
  select public.hbs_prefixo_documento(tipo_tecnico),
         extract(year from (created_at at time zone 'America/Bahia'))::integer,
         count(*)
  from public.hbs_documents
  where tipo_tecnico is not null
  group by 1, 2
on conflict (prefixo, ano) do update set ultimo = greatest(public.hbs_contadores_documento.ultimo, excluded.ultimo);

-- 4. Logo no Storage -----------------------------------------------------------------
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('marca', 'marca', true, 2097152, array['image/png', 'image/jpeg', 'image/svg+xml'])
on conflict (id) do nothing;

drop policy if exists "marca_membros_enviam" on storage.objects;
create policy "marca_membros_enviam" on storage.objects for insert to authenticated
  with check (bucket_id = 'marca' and public.hbs_eh_membro());
drop policy if exists "marca_membros_trocam" on storage.objects;
create policy "marca_membros_trocam" on storage.objects for update to authenticated
  using (bucket_id = 'marca' and public.hbs_eh_membro())
  with check (bucket_id = 'marca' and public.hbs_eh_membro());
drop policy if exists "marca_membros_removem" on storage.objects;
create policy "marca_membros_removem" on storage.objects for delete to authenticated
  using (bucket_id = 'marca' and public.hbs_eh_membro());
-- Leitura: o bucket é público, a logo abre pelo endereço direto (como num documento impresso).

-- DEPOIS DE RODAR, confira:
--   select tipo_tecnico, count(*), count(numero) from hbs_documents where tipo_tecnico is not null group by 1;
-- As duas contagens devem ser iguais em cada linha.
