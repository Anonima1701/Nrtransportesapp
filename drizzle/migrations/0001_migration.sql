
create table public.manutencoes (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null default auth.uid(),
  veiculo_id uuid references public.veiculos(id) on delete cascade,
  tipo text not null default 'preventiva',
  descricao text not null,
  data date not null default current_date,
  km int,
  custo numeric(12,2) not null default 0,
  proxima_data date,
  status text not null default 'agendada',
  created_at timestamptz not null default now()
);
grant select, insert, update, delete on public.manutencoes to authenticated;
grant all on public.manutencoes to service_role;
alter table public.manutencoes enable row level security;
create policy "owner_all" on public.manutencoes for all to authenticated using (owner_id = auth.uid()) with check (owner_id = auth.uid());
