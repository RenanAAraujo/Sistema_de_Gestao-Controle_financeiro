💰 Controle Financeiro

Uma aplicação web completa, moderna e responsiva para gestão de finanças pessoais, cartões de crédito/débito, extrato mensal detalhado e categorias customizadas.

📌 Sobre o Projeto

O Controle Financeiro é um sistema completo para controle de receitas, despesas e faturas de cartão de crédito. Ele permite acompanhar saldos mensais, calcular fechamentos de faturas, simular parcelamentos, personalizar temas visuais e realizar sincronização automática na nuvem ou backups manuais via JSON e CSV.

A aplicação funciona diretamente no navegador (client-side), armazenando dados no localStorage com suporte opcional a sincronização remota via Firebase Realtime Database ou Supabase.

✨ Funcionalidades

📊 Visão Geral Dinâmica:

Métricas em tempo real: Saldo do Mês, Gastos em Cartões, Pix, Dinheiro e Custos Fixos.

Gráfico interativo alternável (por Meio de Pagamento, Categoria ou Fixos vs. Variáveis).

Lista resumida das principais movimentações do mês.

💳 Gestão de Cartões & Contas:

Cadastro de cartões de crédito, débito e contas com limite total e personalização de ícones/logos.

Cálculo automático de fatura por data de fechamento/melhor dia de compra e vencimento.

Controle de limite disponível/utilizado e status de faturas (Paga / Em aberto).

Reordenação visual de cartões via drag-and-drop (clicar e arrastar).

📋 Extrato Detalhado & Filtros:

Busca por descrição e filtros avançados (Meio de pagamento, Condição: Fixo/Parcelado/À vista, Tipo: Receita/Despesa).

Lançamentos recorrentes (fixos) com opção de definir mês de encerramento ou pular meses específicos.

🏷️ Categorias Personalizadas:

Gestão completa de categorias de despesas e receitas com reordenação personalizada.

🎨 Sistema de Temas Completo:

Dezenas de paletas de cores (Branco Puro, Dark/Preto Obsidiana, Tons Pastéis, Cores Primárias e Secundárias).

☁️ Sincronização & Backup:

Importação e Exportação de planilhas no formato .CSV (compatível com Google Sheets e Excel).

Exportação e Restauração de backup completo em formato .JSON.

Sincronização automática em nuvem entre múltiplos dispositivos (via chave de espaço no Firebase/Supabase).

📁 Estrutura do Projeto

controle-financeiro/
├── index.html            # Estrutura principal da interface
├── style/
│   └── style.css         # Temas visuais, utilitários e responsividade
├── script/
│   └── script.js         # Regras de negócio, cálculos de fatura, gráficos e sync
└── README.md             # Documentação do projeto


🚀 Como Executar o Projeto

Clone o repositório:

git clone https://github.com/SeuUsuario/controle.git
cd controle


Abra a aplicação:

Dê um duplo clique no arquivo index.html para abrir diretamente no navegador web.

Ou utilize a extensão Live Server no VS Code.

🛠️ Tecnologias Utilizadas

HTML5: Marcação semântica e suporte a telas responsivas.

Tailwind CSS: Estilização ágil e utility-first.

JavaScript (ES6+): Manipulação de DOM, cálculos financeiros e controle de persistência local/remota.

Chart.js: Renderização de gráficos dinâmicos de pizza, rosca e barras.

📄 Licença

Este projeto está sob a licença MIT. Fique à vontade para usar, modificar e contribuir!
