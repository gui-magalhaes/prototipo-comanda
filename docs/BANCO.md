# Banco de dados

O SQLite do aparelho é a fonte da verdade. O Firestore recebe uma cópia das sessões encerradas.

- `www/js/db.js`: objeto `banco` (SQLite).
- `www/js/remoto.js`: objeto `remoto` (Firestore).
- `www/js/config-firebase.js`: dados do projeto Firebase.

As telas chamam essas funções e não escrevem SQL.

## Tabelas

| Tabela | Colunas | Observações |
| --- | --- | --- |
| `config` | `chave`, `valor` | `versao_esquema` e `instalacao_id`. |
| `produto` | `id`, `nome`, `preco_centavos`, `categoria` | Cardápio fixo, criado na inicialização. |
| `mesa` | `numero`, `status` | Mesas 1 a 9: `disponivel`, `ocupada`, `aguardando_pagamento`. |
| `sessao` | `id`, `aberta_em`, `encerrada_em`, `enviada_em` | Pendente de envio: encerrada e sem `enviada_em`. |
| `comanda` | `id`, `sessao_id`, `mesa`, `pessoas`, `status`, `total_centavos`, `aberta_em`, `conta_pedida_em`, `paga_em`, `forma_pagamento`, `nota_numero`, `nota_data` | `status`: `aberta`, `aguardando_pagamento`, `paga`. |
| `item_comanda` | `id`, `comanda_id`, `produto_id`, `nome`, `preco_centavos`, `quantidade`, `criado_em` | Nome e preço são cópias do momento do lançamento. |

Valores são inteiros em centavos, horários em ISO 8601 e IDs de sessão, comanda e item são UUIDs. Índices únicos impedem duas sessões abertas e duas comandas ativas na mesma mesa.

Se o aparelho tiver as tabelas da primeira versão (sem sessão, com `REAL`), elas são renomeadas para `legado_comanda` e `legado_itens_comanda`. Os dados ficam guardados, mas o app não os exibe. Mudanças futuras no esquema devem aumentar `VERSAO_ESQUEMA` e tratar a migração em `migrar()`.

## Funções de `banco`

Todas devolvem uma `Promise`. Quando uma regra é violada, ela é rejeitada com um `Error` cuja `message` pode ser exibida ao usuário, e nada é gravado.

| Função | Resultado |
| --- | --- |
| `abrir()` | Abre o banco e cria ou migra o esquema. Chamar após `deviceready`, antes das demais. |
| `instalacaoId()` | ID desta instalação. |
| `listarProdutos()` | Cardápio. |
| `listarMesas()` | 9 mesas, com `comanda_id`, `pessoas`, `total_centavos` e `aberta_em` da comanda ativa. |
| `sessaoAberta()` | Sessão aberta ou `null`. |
| `abrirSessao()` | Sessão criada. |
| `encerrarSessao()` | ID da sessão. Recusa se houver comanda sem pagamento. |
| `abrirComanda(mesa, pessoas)` | ID da comanda; a mesa fica ocupada. |
| `buscarComanda(comandaId)` | Comanda com `itens` e `subtotal_centavos`, ou `null`. |
| `adicionarItem(comandaId, produtoId, quantidade = 1)` | Lança ou soma o produto. |
| `alterarQuantidade(itemId, quantidade)` | Quantidade inteira positiva. |
| `removerItem(itemId)` | Remove o item. |
| `pedirConta(comandaId)` | Número da mesa; bloqueia o consumo. |
| `retomarAtendimento(comandaId)` | Número da mesa; libera o consumo. |
| `registrarPagamento(comandaId, forma, nota)` | Total pago em centavos. `forma`: `dinheiro`, `pix`, `debito`, `credito`. `nota` opcional: `{ numero, data }`. |
| `listarSessoes()` | Sessões locais, da mais recente para a mais antiga. |
| `detalharSessao(sessaoId)` | `{ sessao, comandas, resumo }`. Médias sem dados vêm como `null`. |
| `listarPendentes()` | Sessões encerradas ainda não enviadas. |
| `marcarEnviada(sessaoId)` | Usada por `remoto` após a confirmação do Firestore. |

## Funções de `remoto`

| Função | Resultado |
| --- | --- |
| `enviarPendentes()` | `{ enviadas, falhas, erro }`. Não inicia dois envios ao mesmo tempo. |
| `listarSessoes()` | Até 50 sessões lidas do Firestore, da mais recente para a mais antiga, de todas as instalações. |

## Contrato remoto

Documento `sessoes/{id da sessão}`:

```text
instalacao_id, aberta_em, encerrada_em,
clientes_atendidos, comandas_pagas, total_recebido_centavos,
comandas: [ { id, mesa, pessoas, total_centavos, aberta_em, paga_em,
              forma_pagamento, nota_numero, nota_data,
              itens: [ { id, nome, preco_centavos, quantidade } ] } ]
```

A gravação usa o ID da sessão, e as regras aceitam reenviar o mesmo conteúdo sem duplicar o documento. A sessão inteira vai num único documento (limite do Firestore: 1 MiB), então não há envio parcial.

Na tela **Sessão**, o cartão "Firestore (remoto)" tem **Enviar pendências** e **Consultar Firestore**. A lista lida do serviço aparece separada do histórico local ("Encerradas neste aparelho"). Se o envio falhar, a sessão continua pendente e o botão pode ser tocado de novo.

Na tela **Aparelho**: dados do plugin Device, estado da rede (Network Information), pendências e resultado da última tentativa. Ao voltar a conexão (`online`) o app tenta enviar as pendências sozinho; envios simultâneos reaproveitam o que já está em andamento. Estar online não garante acesso ao Firestore: se falhar, a sessão continua pendente.

## Configurar o Firestore

1. No [console do Firebase](https://console.firebase.google.com), abra o projeto didático do grupo ou crie um projeto exclusivo para a demonstração. Em **Firestore Database**, crie o banco **Standard** com o ID `(default)` e selecione a região.
2. Em **Visão geral do projeto**, registre um aplicativo **Web**. Em **Configurações do projeto → Seus aplicativos**, copie os valores públicos `projectId` e `apiKey` do app Web para os campos de mesmo nome em `www/js/config-firebase.js`. O Comandaê já usa a API REST. Essas são as únicas duas configurações que o código lê.
3. Na aba **Regras** do banco didático, publique as regras abaixo. Elas aceitam novas sessões e permitem repetir um envio com conteúdo idêntico.

```text
rules_version = '2';
service cloud.firestore {
  match /databases/{database}/documents {
    match /sessoes/{sessaoId} {
      allow read: if true;
      allow create: if request.resource.data.instalacao_id is string
                    && request.resource.data.aberta_em is string
                    && request.resource.data.encerrada_em is string
                    && request.resource.data.clientes_atendidos is int
                    && request.resource.data.comandas_pagas is int
                    && request.resource.data.total_recebido_centavos is int
                    && request.resource.data.comandas is list;
      allow update: if request.resource.data == resource.data;
      allow delete: if false;
    }
  }
}
```

O banco da demonstração permite leitura e criação de sessões sem login. Use dados fictícios e encerre o acesso público depois da avaliação.

## Demonstrar a persistência remota

1. No APK compilado com a configuração do grupo, abra uma sessão e uma comanda. Adicione um produto, peça a conta, registre o pagamento e encerre a sessão.
2. Em **Aparelho**, confira a quantidade de sessões pendentes. Se houver pendências, toque em **Tentar enviar agora**. Após a confirmação, confira a nova contagem.
3. Toque em **Consultar Firestore**. Confira a data, o total e os itens da comanda na lista remota. No console, a aba **Dados** mostra a mesma sessão na coleção `sessoes`.
4. Para testar a recuperação, encerre outra sessão sem internet e tente enviar. Ela deve continuar pendente. Reconecte o aparelho e repita o envio. Consulte o Firestore e confira que há apenas um documento para essa sessão.
