// Tela Cardápio: lista fixa, somente leitura, lida do banco do aparelho.
(function () {
    function linhaProduto(produto) {
        return '<li><span>' + produto.nome + '</span>' +
            '<span class="preco">' + formato.moeda(produto.preco_centavos) + '</span></li>';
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
                        formato.porCategoria(produtos).map(cartaoCategoria).join('')
                    : '<p class="aviso">Nenhum produto cadastrado.</p>';
            });
        }
    });
})();
