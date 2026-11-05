# 🚗 Sistema Inteligente de Gestão de Manutenção Preventiva Automotiva

## 📖 Sobre o Projeto

Este projeto consiste no desenvolvimento de um sistema web inteligente para gestão de manutenção preventiva automotiva, criado como Trabalho de Conclusão de Curso (TCC).

O objetivo é auxiliar oficinas mecânicas no controle de revisões, histórico de serviços e relacionamento com clientes, utilizando informações reais de uso dos veículos para gerar recomendações personalizadas de manutenção.

Diferentemente dos sistemas tradicionais, que trabalham apenas com períodos fixos de revisão, esta solução considera fatores como quilometragem, frequência de uso e tipo de trajeto para ajustar automaticamente os intervalos de manutenção, aproximando-se de um modelo de manutenção preditiva.

---

## 🎯 Problema

Muitas oficinas ainda realizam o controle de manutenção de forma manual ou pouco estruturada, o que pode gerar:

* Perda de histórico de serviços;
* Esquecimento de revisões periódicas;
* Falhas mecânicas evitáveis;
* Dificuldade na fidelização de clientes;
* Baixa eficiência operacional.

Além disso, proprietários de veículos frequentemente não possuem um acompanhamento adequado das manutenções realizadas e futuras.

---

## 💡 Solução Proposta

O sistema permite:

* Cadastro de clientes;
* Cadastro de veículos;
* Registro de manutenções realizadas;
* Controle de quilometragem;
* Histórico completo de serviços;
* Planejamento de futuras revisões;
* Notificações automáticas para clientes;
* Simulação de custos preventivos e corretivos;
* Recomendações inteligentes de manutenção.

---

## 🚀 Diferenciais

### Manutenção Adaptativa

O sistema ajusta automaticamente os períodos de manutenção considerando:

* Quilometragem mensal;
* Frequência de uso;
* Tipo de trajeto:

  * Urbano;
  * Rodoviário;
  * Misto;
* Histórico de manutenções anteriores.

### Notificações Inteligentes

Envio automático de lembretes antes do vencimento das revisões.

### Simulação de Custos

Comparação entre:

* Custo da manutenção preventiva;
* Possíveis custos corretivos decorrentes do atraso da manutenção.

### Fidelização de Clientes

Geração de mensagens personalizadas para comunicação com os clientes.

---

## 🏗️ Arquitetura do Sistema

```text
Frontend (HTML, CSS, JavaScript)
          │
          ▼
API REST (Node.js + Express)
          │
          ▼
Banco de Dados (MySQL)
```

### Camadas

#### Frontend

* Interface web responsiva;
* Cadastro e consulta de informações;
* Visualização de relatórios e notificações.

#### Backend

* Regras de negócio;
* Processamento dos cálculos de manutenção;
* Geração de notificações;
* Recomendações inteligentes.

#### Banco de Dados

* Clientes;
* Veículos;
* Histórico de serviços;
* Notificações;
* Revisões programadas.

---

## 🛠️ Tecnologias Utilizadas

### Frontend

* HTML5
* CSS3
* JavaScript

### Backend

* Node.js
* Express.js

### Banco de Dados

* MySQL

### Versionamento

* Git
* GitHub

### Hospedagem

* Vercel (Frontend)
* Railway (Backend)

---

## 📋 Funcionalidades

### Gestão de Clientes

* Cadastro
* Edição
* Exclusão
* Consulta

### Gestão de Veículos

* Cadastro de veículos
* Controle de quilometragem
* Associação ao proprietário

### Gestão de Manutenções

* Registro de serviços
* Histórico completo
* Consulta por veículo

### Inteligência de Manutenção

* Cálculo automático de revisões
* Ajuste de intervalos conforme uso
* Recomendações preventivas

### Comunicação

* Notificações automáticas
* Mensagens personalizadas

### Relatórios

* Histórico de manutenções
* Veículos com revisão próxima
* Indicadores de manutenção

---

## 📈 Resultados Esperados

* Redução de falhas mecânicas;
* Melhor organização das oficinas;
* Redução de manutenções fora do prazo;
* Aumento da fidelização de clientes;
* Maior conscientização sobre manutenção preventiva;
* Melhor planejamento operacional.

---

## 🔮 Trabalhos Futuros

* Integração com dispositivos OBD-II;
* Aplicativo mobile;
* Machine Learning para previsão de falhas;
* Dashboard analítico avançado;
* Integração com WhatsApp Business;
* Coleta automática de dados dos veículos.

---

## 👨‍💻 Autor

**Jeliel Flores Moura**

Projeto desenvolvido como Trabalho de Conclusão de Curso (TCC) na área de Engenharia de Software.

---

## 📄 Licença

Este projeto está disponível para fins acadêmicos e educacionais.

Sinta-se livre para utilizar como referência, respeitando os créditos do autor.

## Tecnologias
- HTML, CSS e JavaScript
- Node.js e Express
- MySQL

## Configuração
1. Executar database/schema.sql no MySQL.
2. Entrar na pasta backend.
3. Executar npm install.
4. Copiar .env.example para .env.
5. Preencher os dados da conexão local.
6. Executar npm run dev.
7. Abrir http://localhost:3000.

## Verificação
A rota GET /api/status verifica a conexão com o banco.

