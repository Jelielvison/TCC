# JM Moura Mecânica Automotiva | Portfólio de Engenharia de Software

**Projeto individual de portfólio**, desenvolvido por **Jeliel Flores Moura** como Trabalho de Conclusão de Curso (TCC) em Engenharia de Software. O sistema nasceu de uma conversa com um mecânico da JM Moura sobre uma dificuldade da oficina: depois que um carro sai do atendimento, como saber quando chamar o cliente para a próxima revisão?

O projeto reúne o histórico de serviços, as leituras do hodômetro e o perfil de uso do veículo. Com esses dados, a oficina pode consultar o que já foi feito, identificar revisões próximas ou atrasadas e preparar o contato com o proprietário.

## O que este portfólio demonstra

- **Modelagem relacional:** um atendimento reúne vários serviços, e cada serviço registra as peças utilizadas e os valores praticados naquela ocasião.
- **Regras de negócio:** o cálculo distingue a quilometragem medida da estimada. Se faltar uma leitura recente, a oficina pode pedir a confirmação antes de comunicar um atraso.
- **Desenvolvimento e implantação:** a interface em JavaScript consome uma API REST em Node.js e Express, com persistência em MySQL e publicação na AWS.

## Fluxo da oficina

1. Cadastre o cliente, o veículo, sua quilometragem, a média mensal de uso e o tipo de trajeto predominante.
2. Configure cada serviço com três intervalos em quilômetros (cidade, rural e rodovia) e um prazo comum em meses.
3. Abra uma manutenção, selecione os serviços e informe mão de obra e peças utilizadas. Cada peça aplicada pode ter quantidade, custo, preço cobrado, fornecedor e descrição próprios daquele atendimento.
4. Passe de **esperando iniciar** para **em andamento** e, ao terminar, para **finalizado**. A finalização registra a leitura de quilometragem e fornece a referência para a próxima revisão.
5. Consulte o painel, as previsões e as pendências. A oficina pode copiar uma mensagem agrupada por cliente e veículo e registrar o contato realizado. O envio é manual.

O histórico por veículo também permite imprimir os atendimentos finalizados ou salvá-los como PDF pelo navegador. O relatório do cliente apresenta mão de obra e peças pelo valor cobrado, sem expor custos internos ou fornecedores.

## Como a revisão é calculada

O backend parte da **última execução finalizada do mesmo serviço no mesmo veículo**. Soma o intervalo do perfil de uso à quilometragem daquela execução e o prazo em meses à data do atendimento. A média mensal permite estimar quando o veículo chegará à quilometragem limite. Para planejar a revisão, vale o primeiro dos dois limites: tempo ou quilometragem.

Por exemplo, se a última troca de óleo ocorreu aos **50.000 km** e o intervalo rural configurado é de **5.000 km**, a próxima troca tem limite de **55.000 km**. Uma leitura de **54.000 km** deixa **1.000 km** restantes. Se a projeção indicar que o veículo já deveria ter atingido o limite, mas não houver leitura que confirme isso e o prazo por tempo não tiver vencido, o sistema pede **confirmação da quilometragem**. Uma estimativa sozinha não confirma atraso.

As revisões previstas para os próximos 30 dias aparecem no acompanhamento. Sem histórico finalizado ou sem os intervalos necessários, o sistema sinaliza a pendência em vez de inventar uma data.

## Arquitetura e hospedagem

| Componente | Tecnologia | Responsabilidade |
|---|---|---|
| Interface | HTML, CSS e JavaScript no AWS Amplify | Entregar as páginas e encaminhar as chamadas relativas a `/api/`. |
| Entrada da API | Amazon API Gateway | Receber as chamadas por HTTPS e preservar o caminho ao encaminhá-las ao backend. |
| Backend | Node.js e Express no AWS Elastic Beanstalk | Validar dados, registrar atendimentos, calcular previsões e responder em JSON. |
| Banco | MySQL no Amazon RDS | Armazenar os cadastros, serviços, leituras, manutenções e notificações. O backend acessa o banco com `mysql2`. |

```mermaid
flowchart TD
    U["Navegador da oficina"] -->|"HTTPS"| A["AWS Amplify"]
    A -->|"Arquivos HTML, CSS e JavaScript"| U
    A -->|"Reescrita de /api/* por HTTPS"| G["Amazon API Gateway"]
    G -->|"HTTP na implantação atual"| B["Elastic Beanstalk: Node.js e Express"]
    B -->|"SQL via mysql2"| D[("Amazon RDS: MySQL")]
```

O Amplify está conectado à branch `main` do GitHub e publica os arquivos de `frontend/`. O backend é implantado separadamente no Elastic Beanstalk com um ZIP contendo `src/`, `package.json` e `package-lock.json` na raiz. As credenciais ficam nas propriedades de ambiente do backend e não devem entrar no ZIP nem no Git.

## Onde encontrar o código

| Caminho | O que consultar |
|---|---|
| `frontend/` | Páginas da oficina, estilos e scripts de cada tela em `js/`. |
| `backend/src/server.js` | Inicialização do Express, registro das rotas e verificação de conexão. |
| `backend/src/config/database.js` | Pool de conexões MySQL e leitura das variáveis `DB_*`. |
| `backend/src/routes/` e `backend/src/controllers/` | Endereços da API, validações e operações de cadastro, consulta e finalização. |
| `backend/src/services/previsaoService.js` | Cálculo dos limites por tempo e quilometragem. |
| `database/schema.sql` | Estrutura das tabelas e relacionamentos. |

## Como executar localmente

Use Git, Node.js 22 com npm e uma instância local do MySQL. Os comandos abaixo são para PowerShell.

```powershell
git clone https://github.com/Jelielvison/TCC.git
cd TCC
```

No MySQL Workbench, conecte-se ao **banco local**, abra `database/schema.sql` e execute o script. Confirme a criação do schema `tcc_oficina`. Em instalações que diferenciam maiúsculas de minúsculas, os nomes das tabelas devem coincidir com os usados nas consultas, como `Cliente`, `Carro` e `Manutencao`.

```powershell
cd backend
npm ci
Copy-Item .env.example .env
```

Edite `backend/.env` com os dados do seu MySQL local. Substitua os valores de exemplo por um usuário com acesso ao schema e pela respectiva senha:

```dotenv
PORT=3000
DB_HOST=localhost
DB_PORT=3306
DB_USER=usuario_local
DB_PASSWORD=senha_local
DB_NAME=tcc_oficina
```

Na pasta `backend`, execute `npm run dev`. Abra [o sistema local](http://localhost:3000) para usar a interface. Para verificar a conexão, acesse [GET /api/status](http://localhost:3000/api/status). O resultado esperado é:

```json
{"api":"online","banco":"conectado"}
```

Se a API responder com banco indisponível, confira o serviço MySQL, as credenciais e o nome do schema. Esse teste verifica a conexão; para validar a aplicação, consulte também os cadastros e finalize um atendimento de exemplo.

## Escopo da versão acadêmica

O acompanhamento usa regras configuradas por serviço. Ele apoia o planejamento da oficina e depende de leituras atualizadas; não diagnostica falhas mecânicas. A versão descrita ainda não implementa login nem controle de permissões. Use dados fictícios nas demonstrações.

## Próximos passos

A prioridade antes do uso com dados reais é implementar autenticação e permissões de acesso. Outras possibilidades de evolução são integrar um canal de mensagens, como o WhatsApp Business, e coletar leituras do veículo por OBD-II. Esses recursos são propostas para versões futuras.

## Autoria e uso acadêmico

**Jeliel Flores Moura** · Engenharia de Software. Este repositório integra meu portfólio e pode ser consultado como referência acadêmica e educacional, com os devidos créditos.

