-- Executar como responsável pelo banco, após backup. Reaplicável.
begin;
-- Cadastro com perfil solicitado; administradores adicionais exigem aprovação.
create or replace function public.handle_new_user_role()
returns trigger language plpgsql security definer set search_path = public as $$
declare solicitado text := new.raw_user_meta_data->>'perfil';
begin
  perform pg_advisory_xact_lock(817234);
  insert into public.user_roles(user_id, role) values (new.id,
    case when solicitado = 'motorista' then 'motorista'::public.app_role
         when solicitado = 'admin' and not exists (select 1 from public.user_roles where role = 'admin') then 'admin'::public.app_role
         else 'cliente'::public.app_role end);
  return new;
end $$;

-- Somente administradores podem acessar os dados operacionais existentes.
do $$ declare t text; begin
  foreach t in array array['clientes','motoristas','veiculos','servicos','orcamentos','pagamentos','manutencoes'] loop
    execute format('drop policy if exists cadastro_admin_only on public.%I', t);
    execute format('create policy cadastro_admin_only on public.%I as restrictive for all to authenticated using (public.has_role(auth.uid(), ''admin'')) with check (public.has_role(auth.uid(), ''admin''))', t);
  end loop;
end $$;
drop policy if exists cadastro_admin_only on public.motorista_autorizacoes;
create policy cadastro_admin_only on public.motorista_autorizacoes as restrictive for all to authenticated using (public.has_role(auth.uid(), 'admin')) with check (public.has_role(auth.uid(), 'admin'));

create or replace function public.solicitacoes_admin()
returns table(user_id uuid, email text, nome text) language plpgsql stable security definer set search_path = public as $$
begin
  if auth.uid() is null or not public.has_role(auth.uid(), 'admin') then raise exception 'Acesso negado'; end if;
  return query select u.id, u.email::text, coalesce(u.raw_user_meta_data->>'nome','')
    from auth.users u join public.user_roles r on r.user_id = u.id
    where r.role = 'cliente' and not public.has_role(u.id, 'admin') and u.raw_user_meta_data->>'perfil' = 'admin' and u.email_confirmed_at is not null;
end $$;
create or replace function public.aprovar_admin(_id uuid)
returns void language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is null or not public.has_role(auth.uid(), 'admin') then raise exception 'Acesso negado'; end if;
  update public.user_roles r set role = 'admin' where r.user_id = _id and r.role = 'cliente' and not public.has_role(_id, 'admin')
    and exists (select 1 from auth.users u where u.id = _id and u.raw_user_meta_data->>'perfil' = 'admin' and u.email_confirmed_at is not null);
  if not found then raise exception 'Solicitação não encontrada'; end if;
end $$;
revoke all on function public.solicitacoes_admin() from public;
revoke all on function public.aprovar_admin(uuid) from public;
grant execute on function public.solicitacoes_admin() to authenticated;
grant execute on function public.aprovar_admin(uuid) to authenticated;

revoke all on function public.solicitacoes_admin() from anon;
revoke all on function public.aprovar_admin(uuid) from anon;
notify pgrst, 'reload schema';
commit;
