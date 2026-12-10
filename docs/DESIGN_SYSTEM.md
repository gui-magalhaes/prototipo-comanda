# Design system — Comandaê

## Objetivo e referência

Este documento define a identidade visual e os padrões de interface do aplicativo de comandas desenvolvido com Apache Cordova para Android. Deve orientar a implementação das quatro telas e dos componentes compartilhados.

A direção visual se inspira no azul escuro das imagens de referência do aplicativo **Garçom | Anota AI**, com uma paleta própria. As cores abaixo são propostas para este projeto e não representam os códigos oficiais do aplicativo de referência.

O nome definitivo do aplicativo é **Comandaê**. Usar essa grafia nos títulos, na identificação do app e na documentação. **GarçOn** foi usado apenas como nome provisório na prévia visual.

## Princípios

- Priorizar a leitura rápida durante o atendimento.
- Manter o tema azul-petróleo escuro em todas as telas.
- Destacar as ações principais com azul-ciano.
- Identificar os estados das mesas por cor e texto.
- Usar os mesmos componentes, espaçamentos e formatos em todo o aplicativo.
- Exibir mensagens claras sobre operações locais e envios pendentes.

## Paleta de cores

| Token CSS | Cor | Aplicação |
| --- | --- | --- |
| `--color-background` | `#06283D` | Fundo principal das telas. |
| `--color-surface` | `#0B3C56` | Cartões, campos e áreas de conteúdo. |
| `--color-surface-raised` | `#124B66` | Superfícies destacadas e elementos selecionados secundários. |
| `--color-navigation` | `#052235` | Barra de navegação inferior. |
| `--color-border` | `#24546C` | Divisórias decorativas e bordas de superfícies. |
| `--color-primary` | `#38BDF8` | Botões principais, seleção na navegação e indicadores de foco. |
| `--color-on-primary` | `#06283D` | Texto e ícones sobre o azul-ciano. |
| `--color-text` | `#F1F5F9` | Títulos, textos e valores principais. |
| `--color-text-muted` | `#B8CCDA` | Descrições, horários e informações auxiliares. |
| `--color-table-available` | `#4ADE80` | Mesa disponível. |
| `--color-table-occupied` | `#FACC15` | Mesa ocupada. |
| `--color-table-awaiting-payment` | `#F87171` | Mesa fechada, aguardando pagamento. |
| `--color-danger` | `#F87171` | Exclusão, erros e ações destrutivas. |
| `--color-danger-text` | `#FCA5A5` | Texto de erro sobre o fundo e as superfícies (o `--color-danger` não atinge 4,5:1 sobre cartões). |
| `--color-on-status` | `#06283D` | Texto e ícones sobre os fundos de status. |

As cores de status devem usar texto azul escuro. Não usar texto branco sobre os fundos verde, amarelo, vermelho claro ou azul-ciano desta paleta.

O vermelho da mesa significa **pagamento pendente**, não erro no aplicativo. Ações destrutivas devem ser identificadas também por rótulos explícitos, como “Excluir produto”.

## Tipografia

Usar Roboto quando disponível, com alternativas locais. A interface deve funcionar sem baixar fontes da internet.

```css
font-family: Roboto, system-ui, -apple-system, "Segoe UI", sans-serif;
```

| Uso | Tamanho base | Peso | Entrelinha |
| --- | --- | --- | --- |
| Título da tela | 24 px | 600 | 1,3 |
| Título de seção | 20 px | 600 | 1,3 |
| Texto e campos | 16 px | 400 | 1,5 |
| Botões e destaques | 16 px | 600 | 1,4 |
| Informações auxiliares | 14 px | 400 | 1,5 |
| Rótulos da navegação | 12 px | 500 | 1,4 |

Implementar os tamanhos com unidades relativas e permitir ampliação do texto. Evitar textos longos em letras maiúsculas.

### Formatos de dados

- Moeda: `R$ 25,00`, no padrão `pt-BR`.
- Datas: `08/12/2026`.
- Horários: `19:30`.
- Durações: `1 h 25 min`.
- Valores em listas e resumos: alinhados à direita, com algarismos tabulares.

## Espaçamento e geometria

| Elemento | Padrão |
| --- | --- |
| Escala de espaçamento | 4, 8, 12, 16, 24 e 32 px. |
| Margem horizontal das telas | 16 px; pode chegar a 24 px em telas maiores. |
| Espaço entre seções | 24 px. |
| Espaçamento interno dos cartões | 16 px. |
| Cantos de cartões, campos e botões | 12 px. |
| Altura mínima de campos e botões | 48 px. |
| Ícones de ações e navegação | 24 px. |
| Espaço entre ícone e texto | 8 px. |

Priorizar a separação entre superfícies por cor e espaçamento, evitando sombras fortes. Respeitar as áreas seguras do aparelho e manter o conteúdo acima da navegação inferior.

## Estrutura e navegação

As quatro telas principais terão uma barra inferior com ícone e rótulo:

1. **Mesas** — ícone de grade.
2. **Cardápio** — ícone de talheres.
3. **Sessão** — ícone de recibo ou relatório.
4. **Aparelho** — ícone de smartphone.

O destino ativo usará azul-ciano; os demais, texto secundário. Informar a seleção também de forma programática, por exemplo com `aria-current="page"`.

Usar ícones de uma única família, preferencialmente Lucide, incluídos localmente no aplicativo. Não depender de CDN para carregar ícones.

Detalhes de comanda, formulários e confirmações serão abertos dentro do fluxo correspondente. Essas visualizações terão título e ação de voltar, preservando os dados já preenchidos quando possível.

## Componentes

### Botões

- **Principal:** fundo azul-ciano com texto azul escuro. Exemplos: “Salvar produto”, “Adicionar à comanda” e “Confirmar pagamento”.
- **Secundário:** fundo azul de superfície, texto claro e contorno visível. Exemplos: “Cancelar” e “Imprimir resumo”.
- **Destrutivo:** fundo vermelho claro e texto azul escuro. Exemplo: “Excluir produto”. Solicitar confirmação antes da exclusão.
- **Carregando:** manter o rótulo contextual, como “Salvando…”, e impedir acionamentos duplicados.
- **Desabilitado:** indicar indisponibilidade visual e programaticamente. Explicar o motivo quando necessário.

Cada grupo de ações deve ter uma ação principal claramente destacada. Botões de ícone precisam de nome acessível; ações importantes devem ter rótulo visível.

### Campos e formulários

- Fundo de superfície, texto claro e rótulo persistente acima do campo.
- Usar contorno com contraste suficiente para distinguir o campo; `--color-text-muted` pode ser usado para sua borda. A borda decorativa da paleta não deve ser o único indicador de um campo.
- Destacar o foco com contorno azul-ciano.
- Não usar o placeholder como substituto do rótulo.
- Exibir erros abaixo do campo, com mensagem específica, como “Informe um preço maior que zero”.
- Oferecer teclado adequado para preço e quantidade.
- Manter os dados preenchidos quando houver erro de validação.

### Listas e cartões

- Produtos: nome em destaque, preço alinhado à direita e acesso identificado à edição.
- Comandas: mesa, horário, situação e total; detalhes mostram os itens e o pagamento.
- Indicadores da sessão: rótulo, valor e unidade claros.
- Listas vazias: explicar a situação e oferecer uma ação quando aplicável, como “Nenhum produto cadastrado” e “Adicionar produto”.

### Mensagens de retorno

Usar mensagens curtas, como “Produto salvo”, “Pagamento registrado” e “Não foi possível enviar agora. O registro continua salvo no aparelho”.

Exibir retorno de carregamento, sucesso, vazio e erro nas operações relevantes. Não comunicar estados apenas por cor e não exibir detalhes técnicos de plugins ao usuário.

## Tela de mesas

Apresentar as nove mesas em uma **grade de três colunas por três linhas**, com ordem numérica estável. Cada mesa será um botão contendo seu número e sua situação.

| Estado | Cor | Significado | Ação no fluxo |
| --- | --- | --- | --- |
| Disponível | Verde | Mesa livre para receber clientes. | Abrir comanda e informar quantidade de clientes. |
| Ocupada | Amarelo | Clientes em atendimento. | Consultar consumo, lançar itens e pedir a conta. |
| Fechada | Vermelho | Cliente pediu a conta e aguarda pagamento. | Consultar a conta e registrar o recebimento. |

Nos detalhes de uma mesa fechada, exibir **“Aguardando pagamento”**. Pedir a conta não libera a mesa. Somente a confirmação do pagamento encerra a comanda e retorna a mesa para disponível.

```text
Disponível → Ocupada → Fechada / Aguardando pagamento → Disponível
```

O detalhe da comanda deve destacar mesa, quantidade de clientes, itens, quantidades e total. O registro dos dados de uma nota fiscal já emitida pertence ao fluxo de recebimento; não representa emissão fiscal pelo app.

## Tela do cardápio

Apresentar os produtos em lista, agrupados por categoria, com nome e preço. No MVP o cardápio é fixo e somente leitura: não há cadastro, edição nem exclusão.

Indicar na tela que a lista está salva no aparelho.

Os itens lançados em uma comanda devem preservar nome e preço da venda.

## Tela da sessão

Destacar o estado da sessão e seus horários de início e término. Apresentar:

- Duração da sessão.
- Quantidade de clientes atendidos.
- Quantidade de comandas pagas.
- Valor total recebido.
- Valor médio por cliente.
- Tempo médio de atendimento, da abertura da comanda ao pagamento.

Exibir as comandas da sessão com acesso aos detalhes e à ação **“Imprimir resumo”**. Distinguir valores recebidos de contas ainda pendentes. Se não houver dados para uma média, mostrar “—”, evitando resultados inválidos.

Impedir o encerramento da sessão enquanto houver comandas sem pagamento e informar o motivo.

### Impressão

O documento impresso usará fundo branco e texto preto, independentemente do tema do aplicativo. Incluir identificação da sessão, período, indicadores e resumo das comandas, com valores monetários legíveis. Evitar fundos coloridos e elementos de navegação.

## Tela do aparelho

Agrupar as informações em seções simples:

- **Dispositivo:** modelo, fabricante, plataforma e versão do sistema.
- **Conexão:** estado informado pelo plugin de rede.
- **Envio de dados:** quantidade de registros pendentes e resultado da última tentativa, quando disponível.

Distinguir “Sem conexão”, “Enviando”, “Envio pendente” e “Dados enviados”. Uma conexão de rede detectada não garante acesso ao serviço remoto; confirmar o resultado pelo retorno da operação.

## Notificações

Ao pedir a conta, a notificação local deve identificar a mesa: **“Mesa 5 aguardando pagamento”**. Tocar nela deve abrir a comanda correspondente, se ainda existir, ou informar que o atendimento já foi encerrado.

As notificações aparecem no aparelho que executa o app. A interface de mesas continua mostrando a situação mesmo se a permissão de notificações não for concedida.

## Acessibilidade e adaptação

- Combinar cor, rótulo e contexto para todos os estados.
- Buscar contraste mínimo de 4,5:1 para texto comum e 3:1 para texto grande e indicadores essenciais; verificar as combinações na implementação.
- Usar elementos interativos semânticos, foco visível e nomes acessíveis.
- Manter alvos de toque com pelo menos 48 × 48 px.
- Permitir seleção e leitura de informações relevantes; evitar bloqueio global de seleção de texto.
- Permitir rolagem quando o conteúdo crescer, sem sobrepor a navegação às ações.
- Manter a grade 3×3 em larguras usuais de celular; com ampliação de texto, permitir a reorganização necessária para preservar a leitura.
- Respeitar preferências de redução de movimento e evitar animações piscantes.

## Tokens iniciais para implementação

```css
:root {
  color-scheme: dark;

  --color-background: #06283D;
  --color-surface: #0B3C56;
  --color-surface-raised: #124B66;
  --color-navigation: #052235;
  --color-border: #24546C;
  --color-primary: #38BDF8;
  --color-on-primary: #06283D;
  --color-text: #F1F5F9;
  --color-text-muted: #B8CCDA;
  --color-table-available: #4ADE80;
  --color-table-occupied: #FACC15;
  --color-table-awaiting-payment: #F87171;
  --color-danger: #F87171;
  --color-danger-text: #FCA5A5;
  --color-on-status: #06283D;

  --font-family: Roboto, system-ui, -apple-system, "Segoe UI", sans-serif;
  --space-1: 4px;
  --space-2: 8px;
  --space-3: 12px;
  --space-4: 16px;
  --space-6: 24px;
  --space-8: 32px;
  --radius-control: 12px;
  --touch-target-min: 48px;
}
```

## Critérios para revisão da interface

- [ ] As quatro telas compartilham paleta, tipografia e espaçamentos.
- [ ] As nove mesas exibem número e estado, com as cores definidas.
- [ ] Mesa fechada continua aguardando pagamento até a confirmação.
- [ ] Navegação, foco e ações principais são identificáveis.
- [ ] Formulários apresentam rótulos e erros compreensíveis.
- [ ] Há retorno de carregamento, sucesso, vazio e erro quando aplicável.
- [ ] Textos, preços e botões permanecem legíveis com ampliação de fonte.
- [ ] Ícones e fontes não dependem de conexão para aparecer.
- [ ] Estados locais e remotos são apresentados sem confundir rede com envio concluído.
- [ ] O resumo impresso é adequado para papel, sem o fundo escuro do app.

## Decisões em aberto

- Logotipo do aplicativo Comandaê.
- Campos exatos para registrar a nota fiscal já emitida.
- Serviço de persistência remota escolhido pelo grupo.

Essas decisões não impedem a implementação da base visual definida neste documento.
