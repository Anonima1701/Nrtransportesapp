-- Banco NOVO. Execute após 0000 a 0010, antes de abrir cadastros.
CREATE TABLE public.admin_requests (
 user_id uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
 nome text NOT NULL DEFAULT '', requested_at timestamptz NOT NULL DEFAULT now(),
 status text NOT NULL DEFAULT 'pendente' CHECK (status IN ('pendente','aprovado','recusado')),
 approved_by uuid REFERENCES auth.users(id) ON DELETE SET NULL, approved_at timestamptz
);
ALTER TABLE public.admin_requests ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.admin_requests FROM PUBLIC, anon, authenticated;
GRANT ALL ON public.admin_requests TO service_role;
REVOKE ALL ON public.user_roles FROM PUBLIC, anon, authenticated;
GRANT SELECT ON public.user_roles TO authenticated;
CREATE OR REPLACE FUNCTION public.handle_new_user_role()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE solicitado text := NEW.raw_user_meta_data->>'perfil';
BEGIN
 INSERT INTO public.user_roles(user_id,role) VALUES (NEW.id, CASE WHEN solicitado='motorista' THEN 'motorista'::public.app_role ELSE 'cliente'::public.app_role END);
 IF solicitado='admin' THEN INSERT INTO public.admin_requests(user_id,nome) VALUES(NEW.id,coalesce(NEW.raw_user_meta_data->>'nome','')); END IF;
 RETURN NEW;
END $$;
REVOKE ALL ON FUNCTION public.handle_new_user_role() FROM PUBLIC, anon, authenticated;
DO $$ DECLARE t text; BEGIN
 FOREACH t IN ARRAY ARRAY['clientes','motoristas','veiculos','servicos','orcamentos','pagamentos','manutencoes','motorista_autorizacoes'] LOOP
 EXECUTE format('REVOKE ALL ON public.%I FROM PUBLIC, anon',t);
 EXECUTE format('CREATE POLICY cadastro_admin_only ON public.%I AS RESTRICTIVE FOR ALL TO authenticated USING (public.has_role(auth.uid(), ''admin'')) WITH CHECK (public.has_role(auth.uid(), ''admin''))',t);
 END LOOP;
END $$;
CREATE OR REPLACE FUNCTION public.solicitacoes_admin()
RETURNS TABLE(user_id uuid,email text,nome text) LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = '' AS $$
BEGIN
 IF auth.uid() IS NULL OR NOT public.has_role(auth.uid(),'admin') THEN RAISE EXCEPTION 'Acesso negado' USING ERRCODE='42501'; END IF;
 RETURN QUERY SELECT r.user_id,u.email::text,r.nome FROM public.admin_requests r JOIN auth.users u ON u.id=r.user_id WHERE r.status='pendente' AND u.email_confirmed_at IS NOT NULL ORDER BY r.requested_at;
END $$;
CREATE OR REPLACE FUNCTION public.aprovar_admin(_id uuid)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
BEGIN
 IF auth.uid() IS NULL OR NOT public.has_role(auth.uid(),'admin') THEN RAISE EXCEPTION 'Acesso negado' USING ERRCODE='42501'; END IF;
 UPDATE public.admin_requests r SET status='aprovado',approved_by=auth.uid(),approved_at=now() WHERE r.user_id=_id AND r.status='pendente' AND EXISTS(SELECT 1 FROM auth.users u WHERE u.id=_id AND u.email_confirmed_at IS NOT NULL);
 IF NOT FOUND THEN RAISE EXCEPTION 'Solicitação não encontrada ou e-mail não confirmado'; END IF;
 UPDATE public.user_roles SET role='admin' WHERE user_id=_id AND role='cliente';
 IF NOT FOUND THEN RAISE EXCEPTION 'Perfil pendente não encontrado'; END IF;
END $$;
REVOKE ALL ON FUNCTION public.solicitacoes_admin(),public.aprovar_admin(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.solicitacoes_admin(),public.aprovar_admin(uuid) TO authenticated;
REVOKE ALL ON FUNCTION public.has_role(uuid,public.app_role) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.has_role(uuid,public.app_role) TO authenticated;
REVOKE ALL ON FUNCTION public.resumo_orcamento(uuid),public.agendar_se_quitado(uuid),public.aceitar_orcamento(uuid,text),public.registrar_recebimento(uuid,numeric,text),public.situacao_motorista(uuid,timestamptz,timestamptz,uuid,uuid),public.validar_atribuicao_motorista(uuid,timestamptz,timestamptz,uuid,uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.resumo_orcamento(uuid),public.agendar_se_quitado(uuid),public.aceitar_orcamento(uuid,text),public.registrar_recebimento(uuid,numeric,text),public.situacao_motorista(uuid,timestamptz,timestamptz,uuid,uuid),public.validar_atribuicao_motorista(uuid,timestamptz,timestamptz,uuid,uuid) TO authenticated;
NOTIFY pgrst, 'reload schema';
