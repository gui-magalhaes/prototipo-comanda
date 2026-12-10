const { test } = require('node:test');
const assert = require('node:assert/strict');
const { carregar, novoBanco, pluginSqliteFalso } = require('./apoio');

async function comComandaAberta() {
    const banco = await novoBanco();
    await banco.abrirSessao();
    const comandaId = await banco.abrirComanda(1, 2);
    return { banco, comandaId };
}

test('inicializar de novo não duplica mesas nem cardápio', async () => {
    const banco = await novoBanco();
    const produtos = await banco.listarProdutos();

    await banco.abrir();

    assert.equal((await banco.listarMesas()).length, 9);
    assert.equal((await banco.listarProdutos()).length, produtos.length);
});

test('o cardápio vem com cada categoria junta e preços em centavos', async () => {
    const banco = await novoBanco();

    const produtos = await banco.listarProdutos();

    const categorias = produtos.map((p) => p.categoria).filter((c, i, lista) => c !== lista[i - 1]);
    assert.deepEqual(categorias, ['Bebidas', 'Porções', 'Lanches', 'Pratos', 'Sobremesas']);
    assert.equal(produtos[0].nome, 'Água mineral');
    assert.ok(produtos.every((p) => Number.isInteger(p.preco_centavos) && p.preco_centavos > 0));
});

test('só existe uma sessão aberta por vez', async () => {
    const banco = await novoBanco();
    await banco.abrirSessao();

    await assert.rejects(banco.abrirSessao(), /Já existe uma sessão aberta/);
});

test('a mesma mesa não recebe duas comandas', async () => {
    const { banco } = await comComandaAberta();

    await assert.rejects(banco.abrirComanda(1, 3), /não está disponível/);
});

test('o total em centavos acompanha os itens', async () => {
    const { banco, comandaId } = await comComandaAberta();

    await banco.adicionarItem(comandaId, 1, 2); // 2 águas de 400
    await banco.adicionarItem(comandaId, 5); // 1 batata de 2200
    let comanda = await banco.buscarComanda(comandaId);
    assert.equal(comanda.total_centavos, 3000);

    await banco.alterarQuantidade(comanda.itens[0].id, 1);
    await banco.removerItem(comanda.itens[1].id);
    comanda = await banco.buscarComanda(comandaId);
    assert.equal(comanda.total_centavos, 400);
});

test('pedir a conta bloqueia o consumo até retomar o atendimento', async () => {
    const { banco, comandaId } = await comComandaAberta();
    await banco.pedirConta(comandaId);

    await assert.rejects(banco.adicionarItem(comandaId, 1), /mesa ocupada/);

    await banco.retomarAtendimento(comandaId);
    await banco.adicionarItem(comandaId, 1);
    assert.equal((await banco.buscarComanda(comandaId)).total_centavos, 400);
});

test('o pagamento libera a mesa e não pode ser repetido', async () => {
    const { banco, comandaId } = await comComandaAberta();
    await banco.adicionarItem(comandaId, 1);
    await banco.pedirConta(comandaId);

    assert.equal(await banco.registrarPagamento(comandaId, 'pix'), 400);

    assert.equal((await banco.listarMesas())[0].status, 'disponivel');
    await assert.rejects(banco.registrarPagamento(comandaId, 'pix'), /Peça a conta/);
});

test('a sessão não encerra com comanda sem pagamento', async () => {
    const { banco } = await comComandaAberta();

    await assert.rejects(banco.encerrarSessao(), /mesas: 1/);
    assert.notEqual(await banco.sessaoAberta(), null);
});

test('resumo sem comandas pagas deixa as médias nulas', async () => {
    const banco = await novoBanco();
    await banco.abrirSessao();
    const sessaoId = await banco.encerrarSessao();

    const { resumo } = await banco.detalharSessao(sessaoId);

    assert.equal(resumo.media_por_cliente_centavos, null);
    assert.equal(resumo.tempo_medio_atendimento_ms, null);
});

test('a comanda aguardando pagamento também impede encerrar a sessão', async () => {
    const { banco, comandaId } = await comComandaAberta();
    await banco.pedirConta(comandaId);

    await assert.rejects(banco.encerrarSessao(), /mesas: 1/);
});

test('não se abre comanda sem sessão aberta', async () => {
    const banco = await novoBanco();

    await assert.rejects(banco.abrirComanda(1, 2), /Abra uma sessão/);
});

test('reabrir o app mantém a mesma sessão aberta', async () => {
    const banco = await novoBanco();
    const sessao = await banco.abrirSessao();

    await banco.abrir();

    const restaurada = await banco.sessaoAberta();
    assert.equal(restaurada.id, sessao.id);
    assert.equal(restaurada.aberta_em, sessao.aberta_em);
});

test('encerrar registra o término uma vez, guarda o histórico e deixa o envio pendente', async () => {
    const banco = await novoBanco();
    await banco.abrirSessao();
    const sessaoId = await banco.encerrarSessao();
    const [encerrada] = await banco.listarSessoes();

    await assert.rejects(banco.encerrarSessao(), /Não há sessão aberta/);

    assert.equal(await banco.sessaoAberta(), null);
    assert.deepEqual(await banco.listarSessoes(), [encerrada]);
    assert.equal(encerrada.id, sessaoId);
    assert.ok(encerrada.encerrada_em);
    assert.deepEqual((await banco.listarPendentes()).map((s) => s.id), [sessaoId]);
});

test('a comanda exige uma quantidade inteira positiva de clientes', async () => {
    const banco = await novoBanco();
    await banco.abrirSessao();

    for (const pessoas of [0, -1, 2.5, NaN]) {
        await assert.rejects(banco.abrirComanda(1, pessoas), /quantidade de clientes/);
    }

    assert.equal((await banco.listarMesas())[0].status, 'disponivel');
});

test('abrir a comanda ocupa a mesa na sessão aberta e persiste ao reabrir o app', async () => {
    const banco = await novoBanco();
    const sessao = await banco.abrirSessao();
    const comandaId = await banco.abrirComanda(5, 3);

    await banco.abrir();

    const mesa = (await banco.listarMesas())[4];
    assert.deepEqual([mesa.status, mesa.comanda_id, mesa.pessoas], ['ocupada', comandaId, 3]);
    assert.equal((await banco.buscarComanda(comandaId)).sessao_id, sessao.id);
});

test('dois pedidos seguidos de abertura criam uma só comanda', async () => {
    const banco = await novoBanco();
    await banco.abrirSessao();

    const resultados = await Promise.allSettled([banco.abrirComanda(2, 2), banco.abrirComanda(2, 2)]);

    assert.deepEqual(resultados.map((r) => r.status), ['fulfilled', 'rejected']);
    const sessaoId = (await banco.sessaoAberta()).id;
    assert.equal((await banco.detalharSessao(sessaoId)).comandas.length, 1);
});

test('o item guarda o nome e o preço do momento do lançamento', async () => {
    const plugin = pluginSqliteFalso();
    const banco = carregar('db.js', 'banco', { window: { sqlitePlugin: plugin } });
    await banco.abrir();
    await banco.abrirSessao();
    const comandaId = await banco.abrirComanda(1, 2);
    await banco.adicionarItem(comandaId, 1);

    plugin.openDatabase().executeSql(
        "UPDATE produto SET nome = 'Água com gás', preco_centavos = 500 WHERE id = 1",
        [], () => {}, assert.fail
    );
    await banco.adicionarItem(comandaId, 1); // novo preço, linha separada

    const comanda = await banco.buscarComanda(comandaId);
    assert.deepEqual(
        comanda.itens.map((i) => [i.nome, i.preco_centavos, i.subtotal_centavos]),
        [['Água mineral', 400, 400], ['Água com gás', 500, 500]]
    );
    assert.equal(comanda.total_centavos, 900);
});

test('lançar o mesmo produto soma na mesma linha', async () => {
    const { banco, comandaId } = await comComandaAberta();

    await banco.adicionarItem(comandaId, 1);
    await banco.adicionarItem(comandaId, 1);

    const { itens } = await banco.buscarComanda(comandaId);
    assert.deepEqual(itens.map((i) => [i.quantidade, i.subtotal_centavos]), [[2, 800]]);
});

test('quantidade que não é inteira positiva não muda o consumo', async () => {
    const { banco, comandaId } = await comComandaAberta();
    await banco.adicionarItem(comandaId, 1, 2);
    const antes = await banco.buscarComanda(comandaId);

    for (const quantidade of [0, -1, 1.5, NaN]) {
        await assert.rejects(banco.adicionarItem(comandaId, 1, quantidade), /Quantidade inválida/);
        await assert.rejects(banco.alterarQuantidade(antes.itens[0].id, quantidade), /Quantidade inválida/);
    }

    assert.deepEqual(await banco.buscarComanda(comandaId), antes);
});

test('mesa fechada e comanda paga não deixam alterar nem remover itens', async () => {
    const { banco, comandaId } = await comComandaAberta();
    await banco.adicionarItem(comandaId, 1);
    const [item] = (await banco.buscarComanda(comandaId)).itens;

    async function conferirBloqueio() {
        await assert.rejects(banco.adicionarItem(comandaId, 1), /mesa ocupada/);
        await assert.rejects(banco.alterarQuantidade(item.id, 3), /mesa ocupada/);
        await assert.rejects(banco.removerItem(item.id), /mesa ocupada/);
        assert.equal((await banco.buscarComanda(comandaId)).total_centavos, 400);
    }

    await banco.pedirConta(comandaId);
    await conferirBloqueio();
    await banco.registrarPagamento(comandaId, 'dinheiro');
    await conferirBloqueio();
});

test('os itens e o total continuam salvos ao reabrir o app', async () => {
    const { banco, comandaId } = await comComandaAberta();
    await banco.adicionarItem(comandaId, 5, 2);
    const antes = await banco.buscarComanda(comandaId);

    await banco.abrir();

    assert.deepEqual(await banco.buscarComanda(comandaId), antes);
    assert.equal((await banco.listarMesas())[0].total_centavos, 4400);
});

test('pedir a conta registra o horário sem encerrar a comanda nem liberar a mesa', async () => {
    const { banco, comandaId } = await comComandaAberta();

    await banco.pedirConta(comandaId);

    const comanda = await banco.buscarComanda(comandaId);
    assert.equal(comanda.status, 'aguardando_pagamento');
    assert.ok(comanda.conta_pedida_em);
    assert.equal(comanda.paga_em, null);
    assert.equal((await banco.listarMesas())[0].status, 'aguardando_pagamento');
});

test('retomar o atendimento mantém os itens e o horário de abertura', async () => {
    const { banco, comandaId } = await comComandaAberta();
    await banco.adicionarItem(comandaId, 1);
    const antes = await banco.buscarComanda(comandaId);

    await banco.pedirConta(comandaId);
    await banco.retomarAtendimento(comandaId);

    assert.deepEqual(await banco.buscarComanda(comandaId), antes);
    assert.equal((await banco.listarMesas())[0].status, 'ocupada');
    await banco.pedirConta(comandaId);
});

test('o pagamento guarda o total, o horário e a forma; a nota é opcional', async () => {
    const { banco, comandaId } = await comComandaAberta();
    await banco.adicionarItem(comandaId, 5, 2);
    await banco.pedirConta(comandaId);
    await banco.registrarPagamento(comandaId, 'credito', { numero: '', data: '' });
    const outraId = await banco.abrirComanda(1, 1);
    await banco.pedirConta(outraId);
    await banco.registrarPagamento(outraId, 'debito', { numero: '123', data: '2026-12-08' });

    const semNota = await banco.buscarComanda(comandaId);
    assert.deepEqual(
        [semNota.status, semNota.total_centavos, semNota.forma_pagamento, semNota.nota_numero, semNota.nota_data],
        ['paga', 4400, 'credito', null, null]
    );
    assert.ok(semNota.paga_em);
    const comNota = await banco.buscarComanda(outraId);
    assert.deepEqual([comNota.nota_numero, comNota.nota_data], ['123', '2026-12-08']);
});

test('dois toques em confirmar registram um só pagamento', async () => {
    const { banco, comandaId } = await comComandaAberta();
    await banco.pedirConta(comandaId);

    const resultados = await Promise.allSettled([
        banco.registrarPagamento(comandaId, 'pix'),
        banco.registrarPagamento(comandaId, 'dinheiro')
    ]);

    assert.deepEqual(resultados.map((r) => r.status), ['fulfilled', 'rejected']);
    assert.equal((await banco.buscarComanda(comandaId)).forma_pagamento, 'pix');
});

test('sem forma de pagamento válida a mesa continua aguardando', async () => {
    const { banco, comandaId } = await comComandaAberta();
    await banco.pedirConta(comandaId);

    await assert.rejects(banco.registrarPagamento(comandaId, 'cheque'), /forma de pagamento/);

    assert.equal((await banco.listarMesas())[0].status, 'aguardando_pagamento');
});

const MINUTO = 60000;

// Duas comandas pagas (20 e 40 min) e uma pendente, com o relógio controlado.
async function sessaoComMovimento(t) {
    t.mock.timers.enable({ apis: ['Date'], now: Date.parse('2026-12-08T18:00:00Z') });
    const banco = await novoBanco();
    const { id: sessaoId } = await banco.abrirSessao();

    const primeira = await banco.abrirComanda(1, 2);
    const segunda = await banco.abrirComanda(2, 1);
    const pendente = await banco.abrirComanda(3, 5);
    await banco.adicionarItem(primeira, 5); // 2200
    await banco.adicionarItem(segunda, 1, 2); // 800
    await banco.adicionarItem(pendente, 9); // 2800

    t.mock.timers.tick(20 * MINUTO);
    await banco.pedirConta(primeira);
    await banco.registrarPagamento(primeira, 'pix');

    t.mock.timers.tick(10 * MINUTO);
    await banco.pedirConta(segunda);
    await banco.retomarAtendimento(segunda);
    t.mock.timers.tick(10 * MINUTO);
    await banco.pedirConta(segunda);
    await banco.registrarPagamento(segunda, 'dinheiro');

    return { banco, sessaoId, pendente };
}

test('o resumo soma só as comandas pagas e mostra as pendentes à parte', async (t) => {
    const { banco, sessaoId } = await sessaoComMovimento(t);

    const { resumo, comandas } = await banco.detalharSessao(sessaoId);

    assert.deepEqual(resumo, {
        duracao_ms: 40 * MINUTO, // sessão aberta: até agora
        clientes_atendidos: 3,
        comandas_pagas: 2,
        total_recebido_centavos: 3000,
        media_por_cliente_centavos: 1000,
        tempo_medio_atendimento_ms: 30 * MINUTO, // retomar não reinicia a contagem
        comandas_pendentes: 1,
        total_pendente_centavos: 2800
    });
    assert.deepEqual(comandas.map((c) => c.itens.length), [1, 1, 1]);
});

test('o resumo da sessão encerrada não muda com o tempo nem ao reabrir o app', async (t) => {
    const { banco, sessaoId, pendente } = await sessaoComMovimento(t);
    await banco.pedirConta(pendente);
    await banco.registrarPagamento(pendente, 'credito');
    await banco.encerrarSessao();
    const antes = await banco.detalharSessao(sessaoId);

    t.mock.timers.tick(120 * MINUTO);
    await banco.abrir();

    assert.equal(antes.resumo.duracao_ms, 40 * MINUTO);
    assert.deepEqual(await banco.detalharSessao(sessaoId), antes);
});
