const { test } = require('node:test');
const assert = require('node:assert/strict');
const { carregar } = require('./apoio');

const formato = carregar('formato.js', 'formato', {});

test('data e hora saem no formato brasileiro, no horário do aparelho', () => {
    const iso = new Date(2026, 0, 5, 9, 7).toISOString();

    assert.equal(formato.dataHora(iso), '05/01/2026 às 09:07');
});

test('centavos viram reais e a quantidade de clientes concorda com o número', () => {
    // O toLocaleString separa "R$" do valor com um espaço não separável.
    assert.equal(formato.moeda(250000).replace(/\s/g, ' '), 'R$ 2.500,00');
    assert.equal(formato.clientes(1), '1 cliente');
    assert.equal(formato.clientes(4), '4 clientes');
});

test('durações aparecem em horas e minutos', () => {
    assert.equal(formato.duracao(0), '0 min');
    assert.equal(formato.duracao(25 * 60000), '25 min');
    assert.equal(formato.duracao(85 * 60000), '1 h 25 min');
});

test('a data da nota não muda de dia e o texto digitado não vira HTML', () => {
    assert.equal(formato.data('2026-12-08'), '08/12/2026');
    assert.equal(formato.texto('<b>"1" & 2</b>'), '&lt;b&gt;&quot;1&quot; &amp; 2&lt;/b&gt;');
});
