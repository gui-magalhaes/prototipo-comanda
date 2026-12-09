# AGENTS.md — Protótipo Comanda

Guia para quem (pessoa ou agente de IA) for produzir código neste repositório. Ele resume **o que** o aplicativo precisa fazer, **até onde** ir e **o que deve orientar** as decisões de implementação.

- Enunciado da atividade: [docs/atividade.md](docs/atividade.md)
- Identidade visual e padrões de interface: [docs/DESIGN_SYSTEM.md](docs/DESIGN_SYSTEM.md)
- Planejamento do trabalho: issues #2 a #14 de `gui-magalhaes/prototipo-comanda` no GitHub

## 1. O que é o aplicativo

Um aplicativo de **comanda para Android**, feito com **Apache Cordova** (HTML, CSS e JavaScript puro), usado pelo **garçom** durante o atendimento.

Fluxo principal:

1. O garçom **abre uma sessão** de atendimento (o "turno"). Só existe uma sessão aberta por vez no aparelho.
2. Na tela de **Mesas** (grade 3×3, mesas 1 a 9), escolhe uma mesa **disponível**, informa a **quantidade de clientes** e **abre a comanda**. A mesa passa a **ocupada**.
3. Na comanda, **adiciona itens** do cardápio, ajusta quantidades ou remove itens. O total é recalculado a cada alteração.
4. Quando o cliente pede, o garçom **pede a conta**: a mesa fica **fechada / aguardando pagamento**, o consumo é bloqueado e uma **notificação local** "Mesa N aguardando pagamento" é exibida. É possível **retomar o atendimento** (volta a ocupada, sem perder itens).
5. O garçom **registra o pagamento integral** (dinheiro, Pix, débito ou crédito; número e data de nota fiscal já emitida são opcionais). A comanda é encerrada e a mesa volta a **disponível**, numa única operação.
6. A comanda pode ser **impressa / salva em PDF** pelo fluxo nativo de impressão do Android.
7. Ao final, o garçom **encerra a sessão** (só é permitido sem comandas abertas ou aguardando pagamento) e vê o **resumo** com indicadores. A sessão encerrada fica pendente de **envio para o Firestore**.

Ciclo de estados da mesa:

```text
Disponível (verde) → Ocupada (amarelo) → Fechada / Aguardando pagamento (vermelho) → Disponível
                          ↑__________ Retomar atendimento __________|
```

Tudo é salvo em **dois níveis de persistência**:

- **Local (SQLite)**: fonte da verdade da operação. O app funciona inteiro sem internet, e os dados sobrevivem a fechar e reabrir o app.
- **Remoto (Firebase Firestore)**: recebe as sessões encerradas com suas comandas e itens, e permite consultar o que está lá. O que não pôde ser enviado fica marcado como **pendente** e é reenviado depois, sem duplicar.

## 2. Requisitos obrigatórios da atividade

Do enunciado ([docs/atividade.md](docs/atividade.md)). Nada aqui pode ser cortado:

- Desenvolvido com **Apache Cordova** e compilado para **Android**, com **APK** instalável.
- **Pelo menos 4 telas**, com navegação entre elas.
- **Pelo menos 4 plugins com uso efetivo.** Plugin só instalado não conta. O SQLite conta como um deles.
- **Persistência local com SQLite** (via plugin): inserir e listar, com os dados mantidos após fechar e reabrir o app.
- **Persistência remota (Firestore)**: inserir **e listar** dados lidos do serviço remoto. A listagem remota precisa aparecer na interface, separada da listagem local.
- CRUD completo, autenticação e login **não** são exigidos.

Como a nota é distribuída (aplicativo vale 7 pontos), o que é o critério de prioridade:

| Critério | Pontos | Onde está no app |
| --- | --- | --- |
| Telas, layout e design | 1,5 | Mesas, Cardápio, Sessão, Aparelho, seguindo o design system. |
| Navegação | 0,5 | Barra inferior e retorno dos detalhes e formulários. |
| Proposta geral | 1,0 | Fluxo completo da comanda, coerente com o uso por um garçom. |
| Uso dos plugins | 1,5 | SQLite, Network Information, Device, Local Notification, Printer. |
| Persistência local | 1,25 | Sessões, comandas e itens no SQLite, preservados ao reabrir. |
| Persistência remota | 1,25 | Envio das sessões ao Firestore e tela que lista o que está lá. |

Os outros 3 pontos são do **vídeo narrado**, obrigatório para que o app seja corrigido. Ele mostra a ideia, as telas, a navegação, os plugins funcionando e a inserção e listagem local e remota. Por isso, cada funcionalidade deve ser **fácil de demonstrar na tela**: a origem dos dados (local ou remota) e o efeito de cada plugin precisam ficar visíveis.

Entregas: projeto Cordova compactado, APK da versão final, link do vídeo e identificação dos integrantes (no [README.md](README.md)).

## 3. Princípio que guia tudo: é um MVP

O objetivo é **demonstrar a ideia e mostrar que ela é viável**, não entregar um produto 100% robusto.

- Prefira a solução **mais simples que funcione** no fluxo principal. Não crie abstrações, camadas ou bibliotecas "para o futuro".
- **Não persiga todos os casos de borda.** Trate os que quebrariam a demonstração (toque duplo criando duas comandas, divisão por zero nas médias, perder dados ao reabrir o app, pagamento duplicado). Os demais podem ficar documentados como limitação.
- Os critérios de aceite das issues são a **referência de direção**. Quando um deles exigir esforço desproporcional para um protótipo, implemente a versão simples e registre a simplificação no PR ou na issue.
- **Não declare como testado o que não foi testado.** Se algo não foi validado no aparelho, diga isso.

## 4. Escopo

### Dentro do escopo

| Área | O que entregar | Issues |
| --- | --- | --- |
| Estrutura e navegação | 4 telas com barra inferior: **Mesas**, **Cardápio**, **Sessão**, **Aparelho**. Detalhes e formulários com botão de voltar. | #2 |
| Banco local | Tabelas de produtos, mesas, sessões, comandas e itens; 9 mesas e cardápio criados na inicialização, sem duplicar. | #3 |
| Cardápio | **Lista fixa, somente leitura**, já preenchida no banco. Serve de fonte para lançar itens. | #4 (reduzida) |
| Sessão | Abrir e encerrar com data e hora; restaurar a sessão aberta ao reabrir o app. | #5 |
| Mesas e comandas | Grade 3×3 com os três estados; abrir comanda com quantidade de clientes. | #6 |
| Consumo | Adicionar, alterar quantidade e remover itens; total em centavos. | #7 |
| Conta e pagamento | Pedir a conta, retomar atendimento, pagamento integral com forma de pagamento e nota fiscal opcional. | #8 |
| Resumo da sessão | Duração, clientes atendidos, comandas pagas, total recebido, média por cliente e tempo médio de atendimento. | #9 |
| Persistência remota | Envio de sessões encerradas ao Firestore, consulta dos dados remotos e reenvio de pendências sem duplicar. | #10 |
| Aparelho e rede | Dados do dispositivo e estado da conexão vindos dos plugins; tentativa de envio quando a conexão voltar. | #11 |
| Notificações | Notificação local ao pedir a conta; tocar abre a comanda correspondente. | #12 |
| Impressão / PDF | Imprimir a **comanda** (e, se der tempo, o resumo da sessão) com o plugin Printer. | #13 |
| Entrega | APK funcionando no Android e README com instruções. | #14 |

### Fora do escopo (não implementar)

- **Cadastro, edição e exclusão de produtos.** O cardápio é fixo e vem preenchido no banco. A issue #4 previa CRUD; para o MVP isso foi cortado.
- Pagamento parcial, divisão da conta, descontos e taxa de serviço.
- Emissão de nota fiscal (apenas registrar número e data de uma nota já emitida, se houver).
- Login de usuários e múltiplos garçons.
- Sincronização em tempo real das mesas entre aparelhos e notificações para outros aparelhos.
- Mais de uma sessão aberta ao mesmo tempo.

## 5. Plataforma e plugins

- Plataforma alvo: **Android** (`cordova-android`). Não há suporte planejado a iOS ou navegador.
- Todo recurso nativo deve ser inicializado **depois do evento `deviceready`**.

O enunciado exige no mínimo 4 plugins. O projeto planeja estes 5, todos **usados de verdade** e com efeito visível no vídeo. Se algum não funcionar a tempo, os outros quatro ainda cumprem o requisito:

| Plugin | Uso no app |
| --- | --- |
| `cordova-sqlite-storage` | Banco local com todas as entidades. |
| `cordova-plugin-network-information` | Estado da conexão na tela Aparelho e gatilho para reenviar pendências. |
| `cordova-plugin-device` | Modelo, fabricante, plataforma e versão do sistema na tela Aparelho; identificação da instalação no Firestore. **Ainda falta registrá-lo** em `package.json` → `cordova.plugins`. |
| `cordova-plugin-local-notification` | "Mesa N aguardando pagamento" ao pedir a conta. |
| `cordova-plugin-printer` | Impressão / PDF da comanda e do resumo da sessão. |

O Firestore deve ser acessado de forma compatível com o Cordova (por exemplo, SDK web do Firebase incluído localmente ou API REST). Não versionar credenciais administrativas. Ajuste a Content-Security-Policy do `index.html` para permitir os domínios do Firebase.

## 6. Regras de dados

Estas regras valem mesmo no MVP, porque evitam os erros que mais aparecem na demonstração:

- **Dinheiro em centavos inteiros** (`INTEGER`). Converter para `R$ 0,00` (pt-BR) apenas na exibição. O esquema atual usa `REAL`; deve ser migrado.
- **A comanda tem identidade própria**, separada do número da mesa. Uma mesa tem várias comandas ao longo do tempo; a tabela `comanda` atual usa `numero` (mesa) como chave e precisa mudar.
- **Itens guardam cópia do nome e do preço** do produto no momento do lançamento.
- **IDs estáveis** (por exemplo, UUID gerado no app) para sessão, comanda e item. Os mesmos IDs são usados no Firestore, o que permite reenviar sem duplicar (gravar com `set` no ID, não `add`).
- **Horários** gravados em ISO 8601. Retomar o atendimento não altera o horário de abertura da comanda.
- **Operações compostas em uma transação**: abrir comanda e ocupar a mesa; pagar, encerrar a comanda e liberar a mesa.
- **Inicialização idempotente**: criar tabelas, as 9 mesas e o cardápio fixo sem duplicar ao reabrir o app (`CREATE TABLE IF NOT EXISTS`, `INSERT OR IGNORE`).
- **Marcar envio como concluído só depois** que o Firestore confirmar a gravação de todos os dados da sessão.
- Uma rede detectada **não garante** acesso ao Firestore. Falhas mantêm o registro pendente e são exibidas ao usuário.

## 7. Interface

Siga o [design system](docs/DESIGN_SYSTEM.md). Em resumo:

- Tema escuro azul-petróleo, ações principais em azul-ciano e tokens CSS definidos no documento.
- Estado da mesa sempre por **cor e texto** (Disponível / Ocupada / Aguardando pagamento).
- Alvos de toque de pelo menos 48 px; botões ficam desabilitados enquanto a operação está em andamento, para evitar ações duplicadas.
- Fontes e ícones (Lucide) incluídos **localmente**, sem CDN.
- Mensagens curtas de retorno ("Pagamento registrado", "Não foi possível enviar agora. O registro continua salvo no aparelho").
- O documento impresso usa **fundo branco e texto preto**, sem navegação, com mesa, clientes, itens, quantidades, subtotais, total e pagamento.

## 8. Organização do código

- Código em `www/`: HTML, CSS e JS separados por responsabilidade. Por exemplo: `js/db.js` (acesso ao SQLite), `js/remoto.js` (Firestore), `js/telas/*.js` (uma por tela) e `js/app.js` (inicialização e navegação).
- **Acesso ao banco separado da interface.** As telas chamam funções como `abrirComanda(mesa, pessoas)`, e não SQL direto.
- JavaScript puro, sem frameworks nem etapa de build, a menos que o grupo decida o contrário.
- Nomes de funções, variáveis, tabelas e textos da interface em **português**.
- `platforms/` e `node_modules/` não são editados à mão.

## 9. Testes

A aplicação precisa ter uma **suíte de testes automatizados**, que cresce junto com as funcionalidades.

- Os testes ficam em `test/`, em arquivos `*.test.js`, e rodam com `npm test`.
- Usam só o que vem no Node 24 (`node:test`, `node:assert` e `node:sqlite`), sem dependências extras.
- O GitHub Actions ([.github/workflows/testes.yml](.github/workflows/testes.yml)) roda a suíte em **todo PR**. PR com teste falhando não deve ser mesclado.
- Toda regra de negócio nova ou corrigida (banco, cálculos, envio remoto) vem com teste no mesmo PR.
- Os testes não acessam o Firestore real nem dependem de `config-firebase.js`.
- Os testes **não substituem a validação no aparelho**: telas e plugins continuam sendo verificados no Android.

## 10. Fluxo de trabalho

- Uma branch por issue (por exemplo, `feature/BancoSQL`) e PR para `main` referenciando a issue.
- Commits no padrão Conventional Commits em português, como já é feito no histórico: `feat(db): ...`, `fix(mesas): ...`, `docs: ...`.
- Ordem sugerida, conforme as dependências das issues: #2 e #3 → #5 → #6 → #7 → #8 → #9 → #12, #13, #10 → #11 → #14.
- Ao terminar uma funcionalidade, valide no aparelho ou emulador Android (`cordova run android`) e diga no PR o que foi e o que não foi verificado.

## 11. Definição de pronto do MVP

O MVP está pronto quando, num aparelho Android com o APK instalado, é possível:

1. Abrir uma sessão, abrir comandas em mesas diferentes e lançar itens do cardápio fixo.
2. Pedir a conta, receber a notificação local, retomar o atendimento e pedir de novo.
3. Registrar o pagamento e ver a mesa voltar a disponível.
4. Imprimir ou salvar em PDF uma comanda.
5. Fechar e reabrir o app sem perder sessão, mesas, comandas e itens.
6. Encerrar a sessão, ver o resumo e enviá-lo ao Firestore; sem internet, o envio fica pendente e acontece depois, sem duplicar.
7. **Listar no app as sessões lidas do Firestore**, deixando claro que vêm do serviço remoto.
8. Ver na tela Aparelho os dados do dispositivo, o estado da rede e as pendências de envio.
9. Gravar o vídeo narrado demonstrando todos os itens acima, com o APK entregue correspondendo ao projeto compactado.
