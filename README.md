## 🚐 NR Transportes

Sistema de gestão para transporte turístico e fretamento intermunicipal de passageiros, desenvolvido para a empresa NR Transportes, localizada em São Luís, Maranhão, Brasil.

[**NR Transportes — Aplicativo Mobile**](#aplicativo-mobile) · [**Desenvolver no Lovable**](https://lovable.dev/projects/18edaf1b-db2b-5ae2-b125-89e663483cf5)

## 📋 Sobre o projeto

A **NR Transportes** é uma empresa com aproximadamente 20 anos de atuação no transporte turístico e fretamento de passageiros. Seus serviços incluem viagens para destinos como Barreirinhas e Santo Amaro, além de outros destinos turísticos e serviços de fretamento no Maranhão e na região Nordeste.

O projeto **Northeast Route Master** tem como objetivo centralizar e digitalizar a gestão operacional e financeira da empresa, substituindo controles dispersos em conversas de WhatsApp, calendários e anotações manuais por um sistema organizado e acessível.

A aplicação é projetada com foco na rotina do proprietário, na organização dos serviços e na comunicação com clientes e motoristas.

## 📱 Aplicativo Mobile

O NR Transportes está sendo desenvolvido para oferecer uma experiência mobile voltada à gestão de transporte turístico e fretamento de passageiros.
O acesso ao aplicativo será disponibilizado após a conclusão do desenvolvimento e a preparação para distribuição.

**Status:** Em desenvolvimento.

## 🎯 Objetivos

- Centralizar as informações operacionais da empresa.
- Organizar os serviços de transporte turístico e fretamento.
- Facilitar a elaboração e o acompanhamento de orçamentos.
- Controlar pagamentos e pendências financeiras.
- Gerenciar cadastros de clientes, motoristas e veículos.
- Melhorar o acompanhamento dos serviços e das viagens.
- Disponibilizar um Dashboard com indicadores operacionais e financeiros.
- Facilitar o acesso às informações por meio de uma interface adaptada a dispositivos móveis.

## ✨ Módulos do sistema

### 📊 Dashboard
- Painel inicial de gestão que reúne informações importantes da empresa, permitindo acompanhar a situação operacional e financeira em um único ambiente.
- Resumo financeiro com valores recebidos, pendentes e a receber.
- Indicadores de orçamentos, separados por situação.
- Visualização dos próximos serviços e viagens agendadas.
- Acompanhamento da disponibilidade dos motoristas.
- Visão geral da situação dos veículos.
- Indicadores de serviços realizados e em andamento.
- Acesso rápido aos principais módulos do sistema.
  
### 👥 Clientes
- Cadastro e gerenciamento de clientes.
- Consulta de informações cadastrais.
- Associação de clientes aos serviços contratados.
- Histórico de serviços e atendimentos, conforme implementado.

### 🗓️ Fretes e serviços de transporte
- Organização dos serviços de fretamento de passageiros.
- Registro de origem, destino e informações da viagem.
- Acompanhamento de datas, valores e status dos serviços.
- Associação dos serviços aos clientes, motoristas e veículos, conforme as regras do sistema.

### 💰 Orçamentos
- Registro das informações necessárias para cotação.
- Cálculo de valores conforme os critérios configurados.
- Inclusão de custos adicionais, quando aplicável.
- Acompanhamento das cotações e confirmações de serviços.

### 💳 Gestão financeira
- Registro e acompanhamento de pagamentos.
- Consulta de valores pagos e pendentes.
- Associação dos pagamentos aos respectivos serviços.
- Organização das informações financeiras para apoiar o controle da empresa.

### 🚘 Motoristas
- Cadastro e consulta de motoristas.
- Registro de informações de contato.
- Controle de disponibilidade.
- Associação de motoristas aos serviços de transporte.

### 🚌 Veículos
- Cadastro e gerenciamento de veículos.
- Registro de placa, modelo, ano e status.
- Associação de veículos aos serviços.
- Possibilidade de organizar informações de manutenção, conforme implementado.

> **Nota:** a lista descreve o escopo funcional do projeto. A disponibilidade de cada recurso depende da implementação e configuração atual da aplicação.

## 🛠️ Tecnologias utilizadas

- **React:** construção da interface da aplicação.
- **TypeScript:** tipagem estática e organização do código.
- **Tailwind CSS:** estilização e criação de interfaces responsivas.
- **Supabase:** autenticação, banco de dados PostgreSQL e armazenamento de arquivos, quando configurados.
- **PostgreSQL:** banco de dados relacional utilizado por meio do Supabase.
- **Git:** controle de versão do código-fonte.
- **GitHub:** hospedagem do repositório e histórico de alterações.
- **Lovable:** plataforma de desenvolvimento assistido por inteligência artificial.

## 🏗️ Arquitetura e funcionamento

A aplicação utiliza uma estrutura baseada em componentes reutilizáveis, permitindo organizar a interface em partes independentes e facilitar a manutenção do código.

O Supabase é a solução prevista para os serviços de autenticação, persistência de dados e armazenamento de arquivos. A disponibilidade desses recursos depende da configuração das integrações e das políticas de acesso correspondentes.

A interface é desenvolvida com foco em dispositivos móveis e na rotina operacional da transportadora.

## 🚀 Como executar o projeto localmente

### Pré-requisitos

- Node.js em uma versão compatível com as dependências do projeto.
- npm.
- Git.
- Acesso às configurações do Supabase, caso a aplicação dependa de um projeto Supabase configurado.

### 1. Clonar o repositório

```bash
git clone https://github.com/lauannav/northeast-route-master.git
cd northeast-route-master
```

### 2. Instalar as dependências

```bash
npm install
```

### 3. Configurar as variáveis de ambiente

Consulte os arquivos de configuração e o código do projeto para identificar as variáveis necessárias.

Se a aplicação utilizar Supabase, configure as credenciais públicas apropriadas no arquivo de ambiente esperado pelo projeto, seguindo o padrão do `.env.example`, caso exista.

**Nunca envie senhas, tokens privados ou arquivos `.env` com credenciais reais para o GitHub.**

### 4. Iniciar a aplicação

```bash
npm run dev
```

Abra no navegador o endereço local informado pelo terminal.

> Os comandos acima pressupõem que o projeto possui um `package.json` com o script `dev` configurado. Consulte os arquivos do repositório caso os comandos ou requisitos sejam diferentes.

## 🔄 Integração com Lovable e GitHub

O projeto é desenvolvido com o Lovable e utiliza o GitHub para versionamento e armazenamento do código-fonte.

Quando a integração está configurada corretamente:

- As alterações feitas no Lovable são sincronizadas com o repositório conectado.
- O histórico de commits permite acompanhar a evolução do projeto.
- As alterações feitas na branch sincronizada do GitHub podem ser refletidas no Lovable.
- O código pode ser clonado e desenvolvido localmente, respeitando a configuração de sincronização.

Repositório: [URL do](https://github.com/lauannav/northeast-route-master.git)

## 🔐 Segurança e boas práticas

- Proteger as informações pessoais dos clientes e motoristas.
- Configurar autenticação e permissões adequadas para cada perfil de usuário.
- Utilizar políticas de acesso no banco de dados, incluindo as políticas RLS do Supabase quando aplicáveis.
- Não armazenar senhas em código-fonte ou no repositório.
- Validar os dados recebidos e enviados pela aplicação.
- Manter as dependências atualizadas.
- Realizar backups e testar os procedimentos de recuperação de dados.

## 🗺️ Evolução do projeto

As próximas melhorias devem ser definidas de acordo com as necessidades operacionais da empresa e o estado atual da implementação.
Possíveis áreas de evolução:

- Aprimorar o acompanhamento dos serviços de transporte.
- Expandir relatórios operacionais e financeiros.
- Melhorar o histórico de serviços dos clientes.
- Aprimorar a experiência em dispositivos móveis.
- Revisar os controles de acesso e os procedimentos de backup.
- Ampliar a documentação técnica e funcional.

## 👨‍💻 Desenvolvimento

Projeto desenvolvido para a NR Transportes com auxílio do Lovable, utilizando tecnologias modernas para aplicações web.

- Empresa: NR Transportes
- Localização: São Luís, Maranhão, Brasil
- Projeto: Northeast Route Master

## 📄 Licença

A licença de distribuição do projeto ainda deve ser definida pelo responsável. Até que isso seja feito, não presuma que o código está liberado para reutilização ou redistribuição por terceiros.
