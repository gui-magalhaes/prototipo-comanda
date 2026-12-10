const { test } = require('node:test');
const assert = require('node:assert/strict');
const { carregar } = require('./apoio');

// Plugin falso: registra o que o app pediu, sem notificação de verdade.
function novoPlugin({ permissao = true } = {}) {
    const chamadas = [];
    const local = {
        hasPermission: (cb) => cb(permissao),
        requestPermission: (cb) => { chamadas.push('pedir-permissao'); cb(permissao); },
        cancel: (id, cb) => { chamadas.push(['cancelar', id]); cb(); },
        schedule: (opcoes, cb) => { chamadas.push(['agendar', opcoes]); cb(); }
    };
    const cordova = { plugins: { notification: { local } } };
    return { chamadas, notificacoes: carregar('notificacoes.js', 'notificacoes', { cordova, console }) };
}

test('o ID numérico é estável, positivo e diferente entre comandas', () => {
    const { notificacoes } = novoPlugin();
    const a = notificacoes.idNumerico('3f2a9c10-aaaa-4bbb-8ccc-1234567890ab');

    assert.equal(a, notificacoes.idNumerico('3f2a9c10-aaaa-4bbb-8ccc-1234567890ab'));
    assert.ok(Number.isInteger(a) && a > 0 && a <= 2147483647);
    assert.notEqual(a, notificacoes.idNumerico('3f2a9c10-aaaa-4bbb-8ccc-1234567890ac'));
});

test('pedir a conta substitui o aviso antigo e mostra a mesa', async () => {
    const { chamadas, notificacoes } = novoPlugin();

    assert.equal(await notificacoes.avisarConta('c1', 4), true);

    assert.equal(chamadas[0][0], 'cancelar');
    assert.equal(chamadas[1][0], 'agendar');
    assert.equal(chamadas[1][1].title, 'Mesa 4 aguardando pagamento');
    assert.equal(chamadas[1][1].id, chamadas[0][1]);
    assert.deepEqual(chamadas[1][1].data, { comandaId: 'c1', mesa: 4 });
});

test('permissão negada não agenda nem dá erro', async () => {
    const { chamadas, notificacoes } = novoPlugin({ permissao: false });

    assert.equal(await notificacoes.avisarConta('c1', 4), false);
    assert.ok(!chamadas.some((c) => c[0] === 'agendar'));
});

test('sem o plugin, avisar e cancelar resolvem sem erro', async () => {
    const notificacoes = carregar('notificacoes.js', 'notificacoes', { cordova: undefined, console });

    assert.equal(await notificacoes.avisarConta('c1', 4), false);
    await notificacoes.cancelar('c1');
});

test('cancelar usa o mesmo ID do aviso', async () => {
    const { chamadas, notificacoes } = novoPlugin();

    await notificacoes.cancelar('c1');

    assert.deepEqual(chamadas, [['cancelar', notificacoes.idNumerico('c1')]]);
});
