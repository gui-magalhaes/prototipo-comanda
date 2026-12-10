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

    // "2026-12-08" (campo de data) -> "08/12/2026", sem passar por fuso horário.
    function data(dia) {
        return dia.split('-').reverse().join('/');
    }

    // Milissegundos -> "1 h 25 min", arredondado para o minuto mais próximo.
    function duracao(ms) {
        var minutos = Math.round(ms / 60000);
        var horas = Math.floor(minutos / 60);
        return (horas ? horas + ' h ' : '') + (minutos % 60) + ' min';
    }

    // Escapa texto digitado pelo usuário antes de entrar no HTML.
    function texto(valor) {
        return String(valor).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
    }

    // Centavos inteiros -> "R$ 25,00".
    function moeda(centavos) {
        return (centavos / 100).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
    }

    function clientes(quantidade) {
        return quantidade + (quantidade === 1 ? ' cliente' : ' clientes');
    }

    // [{ categoria, produtos }]. Os produtos chegam do banco com os de uma mesma
    // categoria em sequência.
    function porCategoria(produtos) {
        return produtos.reduce(function (grupos, produto) {
            var ultimo = grupos[grupos.length - 1];
            if (ultimo && ultimo.categoria === produto.categoria) {
                ultimo.produtos.push(produto);
            } else {
                grupos.push({ categoria: produto.categoria, produtos: [produto] });
            }
            return grupos;
        }, []);
    }

    return {
        dataHora: dataHora,
        data: data,
        duracao: duracao,
        texto: texto,
        moeda: moeda,
        clientes: clientes,
        porCategoria: porCategoria
    };
})();
