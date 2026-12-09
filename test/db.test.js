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
