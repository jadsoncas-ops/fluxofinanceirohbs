-- Fase 1 (CRM) — participantes/pessoas reutilizáveis entre clientes, propostas, contratos e
-- serviços, mais fotografia do cliente. Aditivo e seguro: `hbs_clients` e `cliente_id` continuam
-- exatamente como estão em todo o resto do sistema (financeiro, comercial, trabalhos) — isto só
-- adiciona uma camada por cima pra representar pessoas além do cliente principal.

-- hbs_pessoas — cadastro reutilizável de pessoa física/jurídica (cônjuge, sócio, coproprietário,
-- representante...). `cliente_id` é a ponte: quando a pessoa também é um cliente já cadastrado
-- (ex.: dois clientes que são sócios um do outro), aponta pra linha correspondente em
-- `hbs_clients` em vez de duplicar o cadastro. `documento_normalizado` (só dígitos) é mantido pela
-- aplicação, não por trigger — mesmo padrão dos outros campos derivados deste projeto.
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
  created_by uuid references auth.users(id)
);
create index hbs_pessoas_documento_normalizado_idx on public.hbs_pessoas (documento_normalizado);
create index hbs_pessoas_cliente_id_idx on public.hbs_pessoas (cliente_id);

-- hbs_participantes — o(s) papel(éis) de uma pessoa num contexto. `papeis` é uma lista porque uma
-- pessoa pode acumular mais de um papel ao mesmo tempo (ex.: contratante E responsável
-- financeiro) — nunca presumir que todo participante é responsável financeiro ou assinante.
-- `contexto_tipo` + `contexto_id` aponta pro registro relacionado sem FK direta (é polimórfico:
-- cliente, proposta, contrato ou serviço/trabalho), porque uma mesma pessoa pode participar de
-- vários desses ao mesmo tempo.
create table public.hbs_participantes (
  id uuid primary key default gen_random_uuid(),
  pessoa_id uuid not null references public.hbs_pessoas(id) on delete cascade,
  contexto_tipo text not null check (contexto_tipo in ('cliente', 'proposta', 'contrato', 'servico')),
  contexto_id uuid not null,
  papeis jsonb not null default '[]'::jsonb,
  created_at timestamptz not null default now()
);
create index hbs_participantes_contexto_idx on public.hbs_participantes (contexto_tipo, contexto_id);
create index hbs_participantes_pessoa_id_idx on public.hbs_participantes (pessoa_id);

-- Fotografia do cliente principal — mesmo padrão já usado pra logo da empresa e fotos de avaliação
-- (data URI comprimida no navegador antes de salvar, dentro de uma coluna de texto); sem storage
-- externo, sem infraestrutura nova pra manter.
alter table public.hbs_clients add column foto text;

alter table public.hbs_pessoas enable row level security;
alter table public.hbs_participantes enable row level security;

create policy "authenticated_all" on public.hbs_pessoas for all to authenticated using (true) with check (true);
create policy "authenticated_all" on public.hbs_participantes for all to authenticated using (true) with check (true);

alter publication supabase_realtime add table public.hbs_pessoas, public.hbs_participantes;
