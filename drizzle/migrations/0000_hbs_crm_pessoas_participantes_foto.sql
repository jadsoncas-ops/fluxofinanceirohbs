create table public.hbs_pessoas (
  id uuid primary key default gen_random_uuid(),
  nome text not null,
  tipo text,
  documento text,
  documento_normalizado text,
  telefone jsonb,
  endereco jsonb,
  qualificacao jsonb,
  foto text,
  observacoes text,
  cliente_id uuid references public.hbs_clients(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  created_by uuid
);
grant select, insert, update, delete on public.hbs_pessoas to authenticated;
grant all on public.hbs_pessoas to service_role;
alter table public.hbs_pessoas enable row level security;
create policy "authenticated_all" on public.hbs_pessoas for all to authenticated using (true) with check (true);
create index hbs_pessoas_documento_normalizado_idx on public.hbs_pessoas (documento_normalizado);
create index hbs_pessoas_cliente_id_idx on public.hbs_pessoas (cliente_id);

create table public.hbs_participantes (
  id uuid primary key default gen_random_uuid(),
  pessoa_id uuid not null references public.hbs_pessoas(id) on delete cascade,
  contexto_tipo text not null check (contexto_tipo in ('cliente', 'proposta', 'contrato', 'servico')),
  contexto_id uuid not null,
  papeis jsonb not null default '[]'::jsonb,
  created_at timestamptz not null default now()
);
grant select, insert, update, delete on public.hbs_participantes to authenticated;
grant all on public.hbs_participantes to service_role;
alter table public.hbs_participantes enable row level security;
create policy "authenticated_all" on public.hbs_participantes for all to authenticated using (true) with check (true);
create index hbs_participantes_contexto_idx on public.hbs_participantes (contexto_tipo, contexto_id);
create index hbs_participantes_pessoa_id_idx on public.hbs_participantes (pessoa_id);

alter table public.hbs_clients add column foto text;
alter publication supabase_realtime add table public.hbs_pessoas, public.hbs_participantes;