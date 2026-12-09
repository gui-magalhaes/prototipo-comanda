const { test } = require('node:test');
const assert = require('node:assert/strict');
const { novoBanco } = require('./apoio');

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
