
create table public.clientes (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null default auth.uid(),
  nome text not null,
  telefone text,
  email text,
  documento text,
  cidade text,
  observacoes text,
  created_at timestamptz not null default now()
);
create table public.motoristas (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null default auth.uid(),
  nome text not null,
  telefone text,
  cnh text,
  cnh_validade date,
  ativo boolean not null default true,
  observacoes text,
  created_at timestamptz not null default now()
);
create table public.veiculos (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null default auth.uid(),
  modelo text not null,
  placa text not null,
  tipo text not null default 'van',
  capacidade int not null default 15,
  ano int,
  status text not null default 'disponivel',
  observacoes text,
  created_at timestamptz not null default now()
);
create table public.servicos (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null default auth.uid(),
  cliente_id uuid references public.clientes(id) on delete set null,
  motorista_id uuid references public.motoristas(id) on delete set null,
  veiculo_id uuid references public.veiculos(id) on delete set null,
  tipo text not null default 'turismo',
  origem text not null default 'São Luís',
  destino text not null,
  data_ida timestamptz not null,
  data_volta timestamptz,
  passageiros int not null default 1,
  valor numeric(12,2) not null default 0,
  status text not null default 'agendado',
  observacoes text,
  created_at timestamptz not null default now()
);
create table public.orcamentos (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null default auth.uid(),
  cliente_id uuid references public.clientes(id) on delete set null,
  destino text not null,
  data_prevista date,
  passageiros int not null default 1,
  valor numeric(12,2) not null default 0,
  status text not null default 'pendente',
  observacoes text,
  created_at timestamptz not null default now()
);
create table public.pagamentos (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null default auth.uid(),
  servico_id uuid references public.servicos(id) on delete cascade,
  valor numeric(12,2) not null,
  forma text not null default 'pix',
  status text not null default 'pendente',
  data date not null default current_date,
  observacoes text,
  created_at timestamptz not null default now()
);

do $$
declare t text;
begin
  foreach t in array array['clientes','motoristas','veiculos','servicos','orcamentos','pagamentos'] loop
    execute format('grant select, insert, update, delete on public.%I to authenticated', t);
    execute format('grant all on public.%I to service_role', t);
    execute format('alter table public.%I enable row level security', t);
    execute format('create policy "owner_all" on public.%I for all to authenticated using (owner_id = auth.uid()) with check (owner_id = auth.uid())', t);
  end loop;
end $$;
