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
