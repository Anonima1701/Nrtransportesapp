# Etapa 1 — Cadastro e login

1. Faça backup do banco e dos arquivos. Extraia este pacote sobre a pasta original, mantendo o `.env` local e `.git`.
2. Aplique `drizzle/migrations/0011_cadastro_perfis.sql` uma única vez no banco Supabase conectado ao app, após as migrações 0000–0010. Se usar a ferramenta de migração do projeto, não execute também manualmente. Valide primeiro em um banco de teste.
3. Execute `npm run dev` na pasta original. Caso necessário, instale as dependências com `npm install`.
4. Na tela de login, selecione Criar conta, informe nome, e-mail, senha, confirmação e tipo de conta. Confirme o e-mail se exigido pelo Supabase. Configure URLs de redirecionamento permitidas no Supabase para o ambiente utilizado.
5. O primeiro cadastro explícito de administrador, se não houver nenhum administrador, recebe o perfil admin. Em produção, crie essa conta antes de abrir o cadastro público. Administradores posteriores precisam de aprovação pelo painel de um administrador existente. Motoristas têm painel próprio inicial. Perfis antigos são preservados; contas antigas sem perfil administrativo podem ficar sem acesso aos módulos operacionais.
6. Teste motorista, administrador, solicitação pendente, acesso direto a /financeiro por motorista e logout. Para atualizar o perfil após aprovação, saia e entre novamente.

Limites: a agenda individual do motorista ainda não foi integrada; o cadastro de acesso não cria vínculo com a tabela operacional motoristas. Administradores continuam vendo apenas seus próprios registros (owner_id), como no sistema original. Não foi feita conexão ao banco de produção. TypeScript sem erros; 33 testes existentes passaram, mas não cobrem a nova autenticação em banco real.
