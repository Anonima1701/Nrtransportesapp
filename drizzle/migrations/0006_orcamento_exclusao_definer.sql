ALTER FUNCTION public.guard_exclusao_orcamento() SECURITY DEFINER;
REVOKE EXECUTE ON FUNCTION public.guard_exclusao_orcamento() FROM PUBLIC, anon, authenticated;