// Acesso ao banco local (SQLite). As telas usam só as funções do objeto `banco`,
// nunca SQL direto. Documentação das tabelas e funções em docs/BANCO.md.
var banco = (function () {
    var db = null;

    var VERSAO_ESQUEMA = 1;
    var QUANTIDADE_MESAS = 9;
    var FORMAS_PAGAMENTO = ['dinheiro', 'pix', 'debito', 'credito'];

    // Cardápio fixo: [id, nome, preço em centavos, categoria]
    var CARDAPIO = [
        [1, 'Água mineral', 400, 'Bebidas'],
        [2, 'Refrigerante lata', 600, 'Bebidas'],
        [3, 'Suco natural', 900, 'Bebidas'],
        [4, 'Cerveja long neck', 1100, 'Bebidas'],
        [5, 'Batata frita', 2200, 'Porções'],
        [6, 'Mandioca frita', 2000, 'Porções'],
        [7, 'Isca de frango', 3200, 'Porções'],
        [8, 'X-salada', 1800, 'Lanches'],
        [9, 'Prato feito', 2800, 'Pratos'],
        [10, 'Filé de pintado', 5900, 'Pratos'],
        [11, 'Pudim', 1000, 'Sobremesas'],
        [12, 'Sorvete (2 bolas)', 1200, 'Sobremesas']
    ];

    var ESQUEMA = [
        `CREATE TABLE IF NOT EXISTS config(
            chave TEXT PRIMARY KEY,
            valor TEXT NOT NULL
        )`,
        `CREATE TABLE IF NOT EXISTS produto(
            id INTEGER PRIMARY KEY,
            nome TEXT NOT NULL,
            preco_centavos INTEGER NOT NULL CHECK (preco_centavos > 0),
            categoria TEXT NOT NULL
        )`,
        `CREATE TABLE IF NOT EXISTS mesa(
            numero INTEGER PRIMARY KEY,
            status TEXT NOT NULL DEFAULT 'disponivel'
                CHECK (status IN ('disponivel', 'ocupada', 'aguardando_pagamento'))
        )`,
        `CREATE TABLE IF NOT EXISTS sessao(
            id TEXT PRIMARY KEY,
            aberta_em TEXT NOT NULL,
            encerrada_em TEXT,
            enviada_em TEXT
        )`,
        // Só uma sessão sem encerramento no aparelho.
        `CREATE UNIQUE INDEX IF NOT EXISTS idx_sessao_aberta
            ON sessao((encerrada_em IS NULL))
            WHERE encerrada_em IS NULL`,
        `CREATE TABLE IF NOT EXISTS comanda(
            id TEXT PRIMARY KEY,
            sessao_id TEXT NOT NULL REFERENCES sessao(id),
            mesa INTEGER NOT NULL REFERENCES mesa(numero),
            pessoas INTEGER NOT NULL CHECK (pessoas > 0),
            status TEXT NOT NULL DEFAULT 'aberta'
                CHECK (status IN ('aberta', 'aguardando_pagamento', 'paga')),
            total_centavos INTEGER NOT NULL DEFAULT 0,
            aberta_em TEXT NOT NULL,
            conta_pedida_em TEXT,
            paga_em TEXT,
            forma_pagamento TEXT CHECK (forma_pagamento IN ('dinheiro', 'pix', 'debito', 'credito')),
            nota_numero TEXT,
            nota_data TEXT
        )`,
        // Só uma comanda ativa por mesa; as pagas ficam como histórico.
        `CREATE UNIQUE INDEX IF NOT EXISTS idx_comanda_ativa
            ON comanda(mesa)
            WHERE status <> 'paga'`,
        `CREATE TABLE IF NOT EXISTS item_comanda(
            id TEXT PRIMARY KEY,
            comanda_id TEXT NOT NULL REFERENCES comanda(id),
            produto_id INTEGER NOT NULL,
            nome TEXT NOT NULL,
            preco_centavos INTEGER NOT NULL,
            quantidade INTEGER NOT NULL CHECK (quantidade > 0),
            criado_em TEXT NOT NULL
        )`
    ];

    // ---------- Utilidades ----------

    function agora() {
        return new Date().toISOString();
    }

    function novoId() {
        // UUID v4
        return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, function (c) {
            var r = Math.random() * 16 | 0;
            return (c === 'x' ? r : (r & 0x3 | 0x8)).toString(16);
        });
    }

    function linhas(resultado) {
        var lista = [];
        for (var i = 0; i < resultado.rows.length; i++) {
            lista.push(resultado.rows.item(i));
        }
        return lista;
    }

    function ehInteiroPositivo(valor) {
        return Number.isInteger(valor) && valor > 0;
    }

    // Executa `fn` numa transação. Qualquer erro (inclusive um `throw` de regra de
    // negócio) desfaz tudo. A promessa resolve com o que `fn` passar para `retornar`.
    function transacao(fn) {
        return new Promise(function (resolver, rejeitar) {
            if (!db) {
                rejeitar(new Error('O banco ainda não foi aberto.'));
                return;
            }
            var valor;
            db.transaction(function (tx) {
                fn(tx, function (v) { valor = v; });
            }, rejeitar, function () {
                resolver(valor);
            });
        });
    }

    function consultar(sql, parametros) {
        return transacao(function (tx, retornar) {
            tx.executeSql(sql, parametros || [], function (tx, resultado) {
                retornar(linhas(resultado));
            });
        });
    }

    // ---------- Inicialização e migração ----------

    function abrir() {
        db = window.sqlitePlugin.openDatabase({
            name: 'plataforma_comanda.db',
            location: 'default'
        });

        return new Promise(function (resolver, rejeitar) {
            // Precisa rodar fora de transação para ter efeito.
            db.executeSql('PRAGMA foreign_keys = ON', [], resolver, rejeitar);
        }).then(migrar);
    }

    function migrar() {
        return transacao(function (tx) {
            tx.executeSql("SELECT name FROM sqlite_master WHERE type = 'table'", [], function (tx, resultado) {
                var tabelas = linhas(resultado).map(function (t) { return t.name; });

                // Versão 0: tabelas antigas, com valores REAL e sem sessão. São
                // renomeadas (e não apagadas) para os dados continuarem no aparelho.
                if (tabelas.indexOf('config') === -1 && tabelas.indexOf('comanda') !== -1) {
                    tx.executeSql('DROP INDEX IF EXISTS idx_comandas_abertas');
                    tx.executeSql('ALTER TABLE comanda RENAME TO legado_comanda');
                    if (tabelas.indexOf('itens_comanda') !== -1) {
                        tx.executeSql('ALTER TABLE itens_comanda RENAME TO legado_itens_comanda');
                    }
                    console.warn('Tabelas antigas preservadas com o prefixo legado_.');
                }

                criarEsquema(tx);
            });
        });
    }

    // Idempotente: pode rodar a cada abertura do app sem duplicar nada.
    function criarEsquema(tx) {
        ESQUEMA.forEach(function (sql) {
            tx.executeSql(sql);
        });

        for (var numero = 1; numero <= QUANTIDADE_MESAS; numero++) {
            tx.executeSql('INSERT OR IGNORE INTO mesa(numero) VALUES (?)', [numero]);
        }

        CARDAPIO.forEach(function (produto) {
            tx.executeSql('INSERT OR IGNORE INTO produto(id, nome, preco_centavos, categoria) VALUES (?, ?, ?, ?)', produto);
        });

        tx.executeSql('INSERT OR IGNORE INTO config(chave, valor) VALUES (?, ?)', ['instalacao_id', novoId()]);
        tx.executeSql('INSERT OR REPLACE INTO config(chave, valor) VALUES (?, ?)', ['versao_esquema', String(VERSAO_ESQUEMA)]);
    }

    function instalacaoId() {
        return consultar("SELECT valor FROM config WHERE chave = 'instalacao_id'").then(function (r) {
            return r[0].valor;
        });
    }

    // ---------- Cardápio e mesas ----------

    // Na ordem do CARDAPIO, com os produtos de cada categoria juntos. Ordenar por
    // nome no SQLite deixaria os acentuados ("Água") no fim.
    function listarProdutos() {
        return consultar('SELECT * FROM produto ORDER BY id');
    }

    // As 9 mesas, cada uma com os dados da comanda ativa (nulos se disponível).
    function listarMesas() {
        return consultar(
            `SELECT m.numero, m.status, c.id AS comanda_id, c.pessoas, c.total_centavos, c.aberta_em
             FROM mesa m
             LEFT JOIN comanda c ON c.mesa = m.numero AND c.status <> 'paga'
             ORDER BY m.numero`
        );
    }

    // ---------- Sessão ----------

    function sessaoAberta() {
        return consultar('SELECT * FROM sessao WHERE encerrada_em IS NULL').then(function (r) {
            return r[0] || null;
        });
    }

    function abrirSessao() {
        return transacao(function (tx, retornar) {
            tx.executeSql('SELECT id FROM sessao WHERE encerrada_em IS NULL', [], function (tx, r) {
                if (r.rows.length > 0) {
                    throw new Error('Já existe uma sessão aberta.');
                }
                var sessao = { id: novoId(), aberta_em: agora(), encerrada_em: null, enviada_em: null };
                tx.executeSql('INSERT INTO sessao(id, aberta_em) VALUES (?, ?)', [sessao.id, sessao.aberta_em]);
                retornar(sessao);
            });
        });
    }

    // A sessão encerrada fica pendente de envio (enviada_em nulo).
    function encerrarSessao() {
        return transacao(function (tx, retornar) {
            tx.executeSql('SELECT id FROM sessao WHERE encerrada_em IS NULL', [], function (tx, r) {
                if (r.rows.length === 0) {
                    throw new Error('Não há sessão aberta.');
                }
                var id = r.rows.item(0).id;

                tx.executeSql("SELECT mesa FROM comanda WHERE sessao_id = ? AND status <> 'paga' ORDER BY mesa", [id], function (tx, pendentes) {
                    if (pendentes.rows.length > 0) {
                        var mesas = linhas(pendentes).map(function (c) { return c.mesa; }).join(', ');
                        throw new Error('Há comandas sem pagamento nas mesas: ' + mesas + '.');
                    }
                    tx.executeSql('UPDATE sessao SET encerrada_em = ? WHERE id = ?', [agora(), id]);
                    retornar(id);
                });
            });
        });
    }

    // ---------- Comanda ----------

    function abrirComanda(mesa, pessoas) {
        return transacao(function (tx, retornar) {
            if (!ehInteiroPositivo(pessoas)) {
                throw new Error('Informe uma quantidade de clientes maior que zero.');
            }
            tx.executeSql('SELECT id FROM sessao WHERE encerrada_em IS NULL', [], function (tx, sessao) {
                if (sessao.rows.length === 0) {
                    throw new Error('Abra uma sessão antes de atender.');
                }
                tx.executeSql('SELECT status FROM mesa WHERE numero = ?', [mesa], function (tx, r) {
                    if (r.rows.length === 0 || r.rows.item(0).status !== 'disponivel') {
                        throw new Error('A mesa não está disponível.');
                    }
                    var id = novoId();
                    tx.executeSql(
                        'INSERT INTO comanda(id, sessao_id, mesa, pessoas, aberta_em) VALUES (?, ?, ?, ?, ?)',
                        [id, sessao.rows.item(0).id, mesa, pessoas, agora()]
                    );
                    tx.executeSql("UPDATE mesa SET status = 'ocupada' WHERE numero = ?", [mesa]);
                    retornar(id);
                });
            });
        });
    }

    // Comanda com a lista `itens`, cada um com `subtotal_centavos`. Nulo se não existir.
    function buscarComanda(comandaId) {
        return transacao(function (tx, retornar) {
            tx.executeSql('SELECT * FROM comanda WHERE id = ?', [comandaId], function (tx, r) {
                if (r.rows.length === 0) {
                    retornar(null);
                    return;
                }
                var comanda = Object.assign({}, r.rows.item(0));
                tx.executeSql(
                    `SELECT *, preco_centavos * quantidade AS subtotal_centavos
                     FROM item_comanda WHERE comanda_id = ? ORDER BY criado_em, rowid`,
                    [comandaId],
                    function (tx, itens) {
                        comanda.itens = linhas(itens);
                        retornar(comanda);
                    }
                );
            });
        });
    }

    // Segue só se a comanda estiver num dos status aceitos.
    function exigirComanda(tx, comandaId, statusAceitos, mensagem, continuar) {
        tx.executeSql('SELECT * FROM comanda WHERE id = ?', [comandaId], function (tx, r) {
            if (r.rows.length === 0 || statusAceitos.indexOf(r.rows.item(0).status) === -1) {
                throw new Error(mensagem);
            }
            continuar(r.rows.item(0));
        });
    }

    // ---------- Consumo ----------

    function recalcularTotal(tx, comandaId) {
        tx.executeSql(
            `UPDATE comanda SET total_centavos =
                (SELECT COALESCE(SUM(preco_centavos * quantidade), 0) FROM item_comanda WHERE comanda_id = ?)
             WHERE id = ?`,
            [comandaId, comandaId]
        );
    }

    var CONSUMO_BLOQUEADO = 'O consumo só pode ser alterado com a mesa ocupada.';

    // Lançar de novo um produto que já está na comanda soma na mesma linha.
    function adicionarItem(comandaId, produtoId, quantidade) {
        quantidade = quantidade === undefined ? 1 : quantidade;
        return transacao(function (tx) {
            if (!ehInteiroPositivo(quantidade)) {
                throw new Error('Quantidade inválida.');
            }
            exigirComanda(tx, comandaId, ['aberta'], CONSUMO_BLOQUEADO, function () {
                tx.executeSql('SELECT * FROM produto WHERE id = ?', [produtoId], function (tx, r) {
                    if (r.rows.length === 0) {
                        throw new Error('Produto não encontrado.');
                    }
                    var produto = r.rows.item(0);

                    tx.executeSql(
                        'SELECT id FROM item_comanda WHERE comanda_id = ? AND produto_id = ? AND preco_centavos = ?',
                        [comandaId, produtoId, produto.preco_centavos],
                        function (tx, existente) {
                            if (existente.rows.length > 0) {
                                tx.executeSql('UPDATE item_comanda SET quantidade = quantidade + ? WHERE id = ?',
                                    [quantidade, existente.rows.item(0).id]);
                            } else {
                                tx.executeSql(
                                    `INSERT INTO item_comanda(id, comanda_id, produto_id, nome, preco_centavos, quantidade, criado_em)
                                     VALUES (?, ?, ?, ?, ?, ?, ?)`,
                                    [novoId(), comandaId, produtoId, produto.nome, produto.preco_centavos, quantidade, agora()]
                                );
                            }
                            recalcularTotal(tx, comandaId);
                        }
                    );
                });
            });
        });
    }

    function alterarItem(itemId, sql, parametros) {
        return transacao(function (tx) {
            tx.executeSql('SELECT comanda_id FROM item_comanda WHERE id = ?', [itemId], function (tx, r) {
                if (r.rows.length === 0) {
                    throw new Error('Item não encontrado.');
                }
                var comandaId = r.rows.item(0).comanda_id;
                exigirComanda(tx, comandaId, ['aberta'], CONSUMO_BLOQUEADO, function () {
                    tx.executeSql(sql, parametros);
                    recalcularTotal(tx, comandaId);
                });
            });
        });
    }

    function alterarQuantidade(itemId, quantidade) {
        if (!ehInteiroPositivo(quantidade)) {
            return Promise.reject(new Error('Quantidade inválida.'));
        }
        return alterarItem(itemId, 'UPDATE item_comanda SET quantidade = ? WHERE id = ?', [quantidade, itemId]);
    }

    function removerItem(itemId) {
        return alterarItem(itemId, 'DELETE FROM item_comanda WHERE id = ?', [itemId]);
    }

    // ---------- Conta e pagamento ----------

    // Resolve com o número da mesa (usado na notificação).
    function pedirConta(comandaId) {
        return transacao(function (tx, retornar) {
            exigirComanda(tx, comandaId, ['aberta'], 'A conta desta comanda não pode ser pedida.', function (comanda) {
                tx.executeSql("UPDATE comanda SET status = 'aguardando_pagamento', conta_pedida_em = ? WHERE id = ?",
                    [agora(), comandaId]);
                tx.executeSql("UPDATE mesa SET status = 'aguardando_pagamento' WHERE numero = ?", [comanda.mesa]);
                retornar(comanda.mesa);
            });
        });
    }

    function retomarAtendimento(comandaId) {
        return transacao(function (tx, retornar) {
            exigirComanda(tx, comandaId, ['aguardando_pagamento'], 'Esta comanda não está aguardando pagamento.', function (comanda) {
                tx.executeSql("UPDATE comanda SET status = 'aberta', conta_pedida_em = NULL WHERE id = ?", [comandaId]);
                tx.executeSql("UPDATE mesa SET status = 'ocupada' WHERE numero = ?", [comanda.mesa]);
                retornar(comanda.mesa);
            });
        });
    }

    // Pagamento integral: o valor pago é o total da comanda. `nota` é opcional:
    // { numero: '123', data: '2026-12-08' }.
    function registrarPagamento(comandaId, forma, nota) {
        nota = nota || {};
        return transacao(function (tx, retornar) {
            if (FORMAS_PAGAMENTO.indexOf(forma) === -1) {
                throw new Error('Escolha a forma de pagamento.');
            }
            exigirComanda(tx, comandaId, ['aguardando_pagamento'], 'Peça a conta antes de registrar o pagamento.', function (comanda) {
                tx.executeSql(
                    `UPDATE comanda SET status = 'paga', paga_em = ?, forma_pagamento = ?, nota_numero = ?, nota_data = ?
                     WHERE id = ?`,
                    [agora(), forma, nota.numero || null, nota.data || null, comandaId]
                );
                tx.executeSql("UPDATE mesa SET status = 'disponivel' WHERE numero = ?", [comanda.mesa]);
                retornar(comanda.total_centavos);
            });
        });
    }

    // ---------- Resumo e histórico ----------

    function listarSessoes() {
        return consultar('SELECT * FROM sessao ORDER BY aberta_em DESC');
    }

    // Calcula os indicadores. Médias sem dados ficam nulas (a tela mostra "—").
    function calcularResumo(sessao, comandas) {
        var pagas = comandas.filter(function (c) { return c.status === 'paga'; });
        var pendentes = comandas.filter(function (c) { return c.status !== 'paga'; });

        function somar(lista, valor) {
            return lista.reduce(function (total, c) { return total + valor(c); }, 0);
        }

        var clientes = somar(pagas, function (c) { return c.pessoas; });
        var recebido = somar(pagas, function (c) { return c.total_centavos; });
        var atendimento = somar(pagas, function (c) { return new Date(c.paga_em) - new Date(c.aberta_em); });
        var fim = sessao.encerrada_em ? new Date(sessao.encerrada_em) : new Date();

        return {
            duracao_ms: fim - new Date(sessao.aberta_em),
            clientes_atendidos: clientes,
            comandas_pagas: pagas.length,
            total_recebido_centavos: recebido,
            media_por_cliente_centavos: clientes ? Math.round(recebido / clientes) : null,
            tempo_medio_atendimento_ms: pagas.length ? Math.round(atendimento / pagas.length) : null,
            comandas_pendentes: pendentes.length,
            total_pendente_centavos: somar(pendentes, function (c) { return c.total_centavos; })
        };
    }

    // { sessao, comandas: [{..., itens: []}], resumo }. Nulo se não existir.
    function detalharSessao(sessaoId) {
        return transacao(function (tx, retornar) {
            tx.executeSql('SELECT * FROM sessao WHERE id = ?', [sessaoId], function (tx, r) {
                if (r.rows.length === 0) {
                    retornar(null);
                    return;
                }
                var sessao = Object.assign({}, r.rows.item(0));

                tx.executeSql('SELECT * FROM comanda WHERE sessao_id = ? ORDER BY aberta_em', [sessaoId], function (tx, rc) {
                    var comandas = linhas(rc).map(function (c) {
                        return Object.assign({ itens: [] }, c);
                    });

                    tx.executeSql(
                        `SELECT i.*, i.preco_centavos * i.quantidade AS subtotal_centavos
                         FROM item_comanda i
                         JOIN comanda c ON c.id = i.comanda_id
                         WHERE c.sessao_id = ?
                         ORDER BY i.criado_em, i.rowid`,
                        [sessaoId],
                        function (tx, ri) {
                            linhas(ri).forEach(function (item) {
                                comandas.find(function (c) { return c.id === item.comanda_id; }).itens.push(item);
                            });
                            retornar({ sessao: sessao, comandas: comandas, resumo: calcularResumo(sessao, comandas) });
                        }
                    );
                });
            });
        });
    }

    // ---------- Pendências de envio ----------

    function listarPendentes() {
        return consultar('SELECT * FROM sessao WHERE encerrada_em IS NOT NULL AND enviada_em IS NULL ORDER BY aberta_em');
    }

    // Chamar somente depois que o Firestore confirmar todos os dados da sessão.
    function marcarEnviada(sessaoId) {
        return transacao(function (tx) {
            tx.executeSql('UPDATE sessao SET enviada_em = ? WHERE id = ? AND encerrada_em IS NOT NULL', [agora(), sessaoId]);
        });
    }

    return {
        abrir: abrir,
        instalacaoId: instalacaoId,
        listarProdutos: listarProdutos,
        listarMesas: listarMesas,
        sessaoAberta: sessaoAberta,
        abrirSessao: abrirSessao,
        encerrarSessao: encerrarSessao,
        abrirComanda: abrirComanda,
        buscarComanda: buscarComanda,
        adicionarItem: adicionarItem,
        alterarQuantidade: alterarQuantidade,
        removerItem: removerItem,
        pedirConta: pedirConta,
        retomarAtendimento: retomarAtendimento,
        registrarPagamento: registrarPagamento,
        listarSessoes: listarSessoes,
        detalharSessao: detalharSessao,
        listarPendentes: listarPendentes,
        marcarEnviada: marcarEnviada
    };
})();
