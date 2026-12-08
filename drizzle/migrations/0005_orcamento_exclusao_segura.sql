CREATE OR REPLACE FUNCTION public.guard_exclusao_orcamento()
 RETURNS trigger LANGUAGE plpgsql SET search_path TO 'public' AS $$
BEGIN
 IF EXISTS(SELECT 1 FROM servicos WHERE orcamento_id=OLD.id) THEN
  RAISE EXCEPTION 'Este orçamento já gerou um serviço na agenda e não pode ser excluído. Arquive ou cancele para preservar o histórico.';
 END IF;
 IF EXISTS(SELECT 1 FROM pagamentos WHERE orcamento_id=OLD.id) THEN
  RAISE EXCEPTION 'Este orçamento possui pagamentos registrados e não pode ser excluído. Arquive ou cancele para preservar o histórico.';
 END IF;
 DELETE FROM motorista_autorizacoes WHERE orcamento_id=OLD.id;
 RETURN OLD;
END $$;
CREATE TRIGGER orcamento_exclusao_guard BEFORE DELETE ON public.orcamentos FOR EACH ROW EXECUTE FUNCTION public.guard_exclusao_orcamento();