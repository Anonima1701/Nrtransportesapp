-- Executar no SQL Editor como proprietário, após criar conta admin pelo app e confirmar e-mail.
-- Substitua somente o e-mail abaixo; não execute com endereço fictício.
BEGIN;
DO $$
DECLARE alvo uuid; email_alvo text := 'SUBSTITUA_PELO_EMAIL_DO_ADMIN';
BEGIN
 PERFORM pg_advisory_xact_lock(817234);
 IF EXISTS(SELECT 1 FROM public.user_roles WHERE role='admin') THEN RAISE EXCEPTION 'Já existe administrador; use o painel de aprovação'; END IF;
 SELECT u.id INTO STRICT alvo FROM auth.users u JOIN public.admin_requests r ON r.user_id=u.id WHERE lower(u.email)=lower(email_alvo) AND u.email_confirmed_at IS NOT NULL AND r.status='pendente';
 UPDATE public.user_roles SET role='admin' WHERE user_id=alvo AND role='cliente';
 IF NOT FOUND THEN RAISE EXCEPTION 'Perfil pendente não encontrado'; END IF;
 UPDATE public.admin_requests SET status='aprovado',approved_at=now() WHERE user_id=alvo;
END $$;
COMMIT;
