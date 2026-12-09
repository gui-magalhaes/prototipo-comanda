// Formatos de exibição em pt-BR (docs/DESIGN_SYSTEM.md).
var formato = (function () {
    function doisDigitos(numero) {
        return String(numero).padStart(2, '0');
    }

    // ISO 8601 -> "08/12/2026 às 19:30", no horário do aparelho.
    function dataHora(iso) {
        var data = new Date(iso);
        return doisDigitos(data.getDate()) + '/' + doisDigitos(data.getMonth() + 1) + '/' + data.getFullYear() +
            ' às ' + doisDigitos(data.getHours()) + ':' + doisDigitos(data.getMinutes());
    }

    // Centavos inteiros -> "R$ 25,00".
    function moeda(centavos) {
        return (centavos / 100).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
    }

    function clientes(quantidade) {
        return quantidade + (quantidade === 1 ? ' cliente' : ' clientes');
    }

    return {
        dataHora: dataHora,
        moeda: moeda,
        clientes: clientes
    };
})();
