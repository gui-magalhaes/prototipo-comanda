const { test } = require('node:test');
const assert = require('node:assert/strict');
const { carregar, novoBanco } = require('./apoio');

// O Firestore é sempre falso: os testes não acessam a rede nem usam a chave real.
function novoRemoto(banco, fetch) {
    const CONFIG_FIREBASE = { projectId: 'projeto-teste', apiKey: 'chave-teste' };
    return carregar('remoto.js', 'remoto', { banco, CONFIG_FIREBASE, fetch });
}

async function comSessaoPendente() {
    const banco = await novoBanco();
    await banco.abrirSessao();
    const sessaoId = await banco.encerrarSessao();
    return { banco, sessaoId };
}

const sucesso = () => Promise.resolve({ ok: true, json: () => Promise.resolve({}) });

test('envio confirmado grava no ID da sessão e remove a pendência', async () => {
    const { banco, sessaoId } = await comSessaoPendente();
    const chamadas = [];
    const remoto = novoRemoto(banco, (url, opcoes) => {
        chamadas.push({ url, metodo: opcoes.method });
        return sucesso();
    });

    const resultado = await remoto.enviarPendentes();

    assert.equal(resultado.enviadas, 1);
    assert.equal(chamadas.length, 1);
    assert.equal(chamadas[0].metodo, 'PATCH');
    assert.ok(chamadas[0].url.includes('/sessoes/' + sessaoId + '?'));
    assert.equal((await banco.listarPendentes()).length, 0);
});

test('falha no envio mantém a sessão pendente', async () => {
    const { banco } = await comSessaoPendente();
    const remoto = novoRemoto(banco, () => Promise.reject(new Error('sem rede')));

    const resultado = await remoto.enviarPendentes();

    assert.equal(resultado.falhas, 1);
    assert.equal((await banco.listarPendentes()).length, 1);
});

test('chamadas simultâneas não enviam duas vezes', async () => {
    const { banco } = await comSessaoPendente();
    let envios = 0;
    const remoto = novoRemoto(banco, () => {
        envios++;
        return sucesso();
    });

    await Promise.all([remoto.enviarPendentes(), remoto.enviarPendentes()]);

    assert.equal(envios, 1);
});

test('a listagem converte os documentos do Firestore', async () => {
    const corpo = {
        documents: [{
            name: 'projects/p/databases/(default)/documents/sessoes/abc',
            fields: { comandas_pagas: { integerValue: '3' }, comandas: { arrayValue: {} } }
        }]
    };
    const remoto = novoRemoto(null, () => Promise.resolve({ ok: true, json: () => Promise.resolve(corpo) }));

    assert.deepEqual(await remoto.listarSessoes(), [{ id: 'abc', comandas_pagas: 3, comandas: [] }]);
});

test('falha em uma sessão não impede as demais e o reenvio reaproveita o ID', async () => {
    const banco = await novoBanco();
    await banco.abrirSessao();
    const primeira = await banco.encerrarSessao();
    await banco.abrirSessao();
    const segunda = await banco.encerrarSessao();
    const urls = [];
    let falhar = true;
    const remoto = novoRemoto(banco, (url) => {
        urls.push(url);
        if (falhar && url.includes('/sessoes/' + primeira + '?')) {
            return Promise.resolve({ ok: false, status: 503 });
        }
        return sucesso();
    });

    const parcial = await remoto.enviarPendentes();
    assert.equal(parcial.enviadas, 1);
    assert.equal(parcial.falhas, 1);
    assert.deepEqual((await banco.listarPendentes()).map((s) => s.id), [primeira]);

    falhar = false;
    const final = await remoto.enviarPendentes();
    assert.equal(final.enviadas, 1);
    assert.equal((await banco.listarPendentes()).length, 0);
    assert.equal(urls.filter((u) => u.includes('/sessoes/' + primeira + '?')).length, 2);
    assert.equal(urls.filter((u) => u.includes('/sessoes/' + segunda + '?')).length, 1);
});

test('guarda o resultado da última tentativa de envio', async () => {
    const { banco } = await comSessaoPendente();
    let falhar = true;
    const remoto = novoRemoto(banco, () => falhar ? Promise.reject(new Error('sem rede')) : sucesso());

    assert.equal(remoto.ultimaTentativa(), null);

    await remoto.enviarPendentes();
    assert.equal(remoto.ultimaTentativa().falhas, 1);
    assert.equal(remoto.ultimaTentativa().erro, 'sem rede');

    falhar = false;
    await remoto.enviarPendentes();
    assert.equal(remoto.ultimaTentativa().enviadas, 1);
    assert.equal(remoto.ultimaTentativa().falhas, 0);
});
