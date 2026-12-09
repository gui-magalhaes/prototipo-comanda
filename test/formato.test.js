const { test } = require('node:test');
const assert = require('node:assert/strict');
const { carregar } = require('./apoio');

const formato = carregar('formato.js', 'formato', {});

test('data e hora saem no formato brasileiro, no horário do aparelho', () => {
    const iso = new Date(2026, 0, 5, 9, 7).toISOString();

    assert.equal(formato.dataHora(iso), '05/01/2026 às 09:07');
});
