const { test } = require('node:test');
const assert = require('node:assert/strict');
const { carregar, novoBanco } = require('./apoio');

const formato = carregar('formato.js', 'formato', {});

function novaImpressao(cordova, app = { mostrarMensagem() {} }) {
    return carregar('impressao.js', 'impressao', { formato, cordova, app });
}

const comanda = {
    mesa: 3, pessoas: 2, status: 'paga', aberta_em: '2026-12-08T20:00:00', paga_em: '2026-12-08T21:00:00',
    forma_pagamento: 'pix', nota_numero: '<b>77</b>', nota_data: '2026-12-08', total_centavos: 5000,
    itens: [{ nome: 'Chopp <x>', quantidade: 2, preco_centavos: 2500, subtotal_centavos: 5000 }]
};

test('a comanda impressa tem fundo branco, itens, total e pagamento escapados', () => {
    const html = novaImpressao(undefined).htmlComanda(comanda);

    assert.ok(html.includes('background:#fff') && html.includes('color:#000'));
    assert.ok(html.includes('Mesa 3'));
    assert.ok(html.includes('Chopp &lt;x&gt;'));
    assert.ok(html.includes('Pix'));
    assert.ok(html.includes('&lt;b&gt;77&lt;/b&gt;'));
    assert.ok(/Total: R\$\s50,00/.test(html));
});

test('o resumo impresso corresponde aos indicadores da sessão', async () => {
    const banco = await novoBanco();
    await banco.abrirSessao();
    const sessaoId = await banco.encerrarSessao();
    const detalhe = await banco.detalharSessao(sessaoId);

    const html = novaImpressao(undefined).htmlResumo(detalhe);

    assert.ok(html.includes('Resumo da sessão'));
    assert.ok(html.includes('Clientes atendidos: 0'));
    assert.ok(html.includes('Média por cliente: —'));
    assert.ok(html.includes('Nenhuma comanda nesta sessão.'));
});

test('imprimir resolve com false quando o garçom cancela', async () => {
    const cordova = { plugins: { printer: { print: (html, opcoes, cb) => cb(false) } } };

    assert.equal(await novaImpressao(cordova).imprimir('<p>x</p>', 'x'), false);
});

test('cancelar a impressão não é apresentado como sucesso', async () => {
    const mensagens = [];
    const cordova = { plugins: { printer: { print: (html, opcoes, cb) => cb(false) } } };
    const impressao = novaImpressao(cordova, { mostrarMensagem: (t, erro) => mensagens.push([t, erro]) });

    await impressao.imprimirComAviso('<p>x</p>', 'x');

    assert.deepEqual(mensagens, [['Impressão cancelada', true]]);
});

test('sem o plugin, imprimir falha com mensagem compreensível', async () => {
    await assert.rejects(novaImpressao(undefined).imprimir('<p>x</p>', 'x'), /não está disponível/);
});
