// Tela Cardápio: lista fixa, somente leitura, lida do banco do aparelho.
(function () {
    function linhaProduto(produto) {
        return '<li><span>' + produto.nome + '</span>' +
            '<span class="preco">' + formato.moeda(produto.preco_centavos) + '</span></li>';
    }

    // Os produtos chegam com os de uma mesma categoria em sequência.
    function agrupar(produtos) {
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

    function cartaoCategoria(grupo) {
        return '<div class="cartao categoria">' +
            '<h2>' + grupo.categoria + '</h2>' +
            '<ul class="produtos">' + grupo.produtos.map(linhaProduto).join('') + '</ul>' +
            '</div>';
    }

    app.registrarTela('cardapio', {
        titulo: 'Cardápio',
        mostrar: function (secao) {
            return banco.listarProdutos().then(function (produtos) {
                secao.innerHTML = produtos.length
                    ? '<p class="auxiliar">' + produtos.length + ' produtos salvos no aparelho (SQLite)</p>' +
                        agrupar(produtos).map(cartaoCategoria).join('')
                    : '<p class="aviso">Nenhum produto cadastrado.</p>';
            });
        }
    });
})();
