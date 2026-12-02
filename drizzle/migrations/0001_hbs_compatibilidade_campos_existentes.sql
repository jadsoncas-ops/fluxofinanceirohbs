alter table public.hbs_transactions add column if not exists data_conclusao date;
alter table public.hbs_clients add column if not exists lembretes_cobranca jsonb not null default '[]'::jsonb;
alter table public.hbs_processes
  add column if not exists procuracao jsonb,
  add column if not exists carta_reforma jsonb,
  add column if not exists anuencia jsonb,
  add column if not exists descarte_entulhos jsonb,
  add column if not exists abnt jsonb,
  add column if not exists registro jsonb,
  add column if not exists observacoes text;
alter table public.hbs_accounts add column if not exists movimentacoes jsonb not null default '[]'::jsonb;
alter table public.hbs_propostas
  add column if not exists prospect_nome text,
  add column if not exists prospect_documento text,
  add column if not exists prospect_contato text,
  add column if not exists observacao_parceiro text;
alter table public.hbs_contratos
  add column if not exists contratantes_adicionais jsonb,
  add column if not exists texto_personalizado jsonb;

create table public.hbs_compromissos (
  id uuid primary key default gen_random_uuid(),
  titulo text not null,
  data date not null,
  hora_inicio time,
  hora_fim time,
  com_quem text,
  cliente_id uuid references public.hbs_clients(id) on delete set null,
  process_id uuid references public.hbs_processes(id) on delete set null,
  cor text not null default 'roxo',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  created_by uuid
);
grant select, insert, update, delete on public.hbs_compromissos to authenticated;
grant all on public.hbs_compromissos to service_role;
revoke all on public.hbs_compromissos from anon;
alter table public.hbs_compromissos enable row level security;
create policy "authenticated_all" on public.hbs_compromissos for all to authenticated using (true) with check (true);
create trigger set_updated_at before update on public.hbs_compromissos for each row execute function public.hbs_update_updated_at_column();
create index idx_hbs_compromissos_data on public.hbs_compromissos(data);
create index idx_hbs_compromissos_cliente_id on public.hbs_compromissos(cliente_id);

create table public.hbs_avaliacoes (
  id uuid primary key default gen_random_uuid(),
  entidade_solicitante text not null default 'Prefeitura Municipal de Itabuna',
  secretaria_solicitante text,
  secretaria_destinataria text default 'Secretaria de Infraestrutura e Urbanismo',
  tipo_laudo text not null default 'Laudo Técnico de Avaliação de Aluguel de Imóvel Urbano',
  finalidade text default 'Laudo de avaliação de bens para determinação do justo valor locatício de mercado, no âmbito da Administração Pública Municipal.',
  endereco_imovel text,
  municipio_uf text default 'Itabuna/BA',
  grau_fundamentacao text default 'Grau II',
  proprietario text,
  metodologia_aplicada text default 'Método Comparativo Direto de Dados de Mercado',
  tipo_imovel text,
  area_construida numeric,
  data_referencia timestamptz default now(),
  destinacao_uso text,
  uso_predominante text,
  tipologia text,
  numero_pavimentos integer,
  padrao_construtivo text,
  estado_conservacao text default 'O imóvel se encontra com estado de conservação regular, não havendo necessidade de custos de adaptação por parte do locatário/município, considerando que o locador entregará o imóvel em condições adequadas de uso.',
  observacoes_adicionais text,
  responsavel_nome text default 'Jádson Castro Santana',
  responsavel_registro text default 'Engenheiro Civil – CREA-BA nº 051598661-5',
  colaborador_nome text,
  colaborador_registro text,
  avaliador_nome text,
  avaliador_registro text,
  fator_redutor_percent numeric not null default 10,
  comparaveis jsonb not null default '[]'::jsonb,
  cidade_assinatura text default 'Itabuna',
  data_assinatura date default current_date,
  status text not null default 'Rascunho',
  logo_url text,
  fotos jsonb not null default '[]'::jsonb,
  fotos_por_pagina text not null default '4',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  created_by uuid
);
grant select, insert, update, delete on public.hbs_avaliacoes to authenticated;
grant all on public.hbs_avaliacoes to service_role;
revoke all on public.hbs_avaliacoes from anon;
alter table public.hbs_avaliacoes enable row level security;
create policy "authenticated_all" on public.hbs_avaliacoes for all to authenticated using (true) with check (true);
create trigger set_updated_at before update on public.hbs_avaliacoes for each row execute function public.hbs_update_updated_at_column();
create index idx_hbs_avaliacoes_status on public.hbs_avaliacoes(status);

revoke all on public.hbs_pessoas, public.hbs_participantes from anon;