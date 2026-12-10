// Detalhe da comanda, lançamento de itens e pedido da conta.
(function () {
    // Os botões só existem enquanto a mesa está ocupada.
    function linhaItem(item, editavel) {
        var descricao =
            '<div class="item-descricao">' +
            '<div><p><strong>' + item.nome + '</strong></p>' +
            '<p class="auxiliar">' + item.quantidade + ' × ' + formato.moeda(item.preco_centavos) + '</p></div>' +
            '<span class="preco">' + formato.moeda(item.subtotal_centavos) + '</span>' +
            '</div>';

        var acoes = editavel
            ? '<div class="item-acoes" data-item="' + item.id + '" data-quantidade="' + item.quantidade + '">' +
                '<button type="button" class="botao secundario" data-acao="diminuir" aria-label="Diminuir ' + item.nome + '"' +
                (item.quantidade === 1 ? ' disabled' : '') + '>−</button>' +
                '<span class="quantidade">' + item.quantidade + '</span>' +
                '<button type="button" class="botao secundario" data-acao="aumentar" aria-label="Aumentar ' + item.nome + '">+</button>' +
                '<button type="button" class="botao secundario remover" data-acao="remover">Remover</button>' +
                '</div>'
            : '';

        return '<li>' + descricao + acoes + '</li>';
    }

    function linhaTotal(total) {
        return '<p class="linha-total"><span>Total</span><strong>' + formato.moeda(total) + '</strong></p>';
    }

    // Bloqueia os botões durante a gravação (evita toque duplo) e redesenha com o
    // que ficou salvo, tanto no sucesso quanto na falha.
    function gravar(secao, operacao, redesenhar, sucesso) {
        secao.querySelectorAll('button').forEach(function (botao) { botao.disabled = true; });

        operacao.then(function () {
            if (sucesso) {
                app.mostrarMensagem(sucesso);
            }
        }, function (erro) {
            app.mostrarMensagem(erro.message, true);
        }).then(redesenhar).catch(function (erro) {
            console.error(erro);
        });
    }

    function ligarItens(secao, parametros) {
        function redesenhar() {
            return desenharComanda(secao, parametros);
        }

        secao.querySelectorAll('.item-acoes').forEach(function (acoes) {
            var itemId = acoes.dataset.item;
            var quantidade = Number(acoes.dataset.quantidade);

            function aoTocar(acao, funcao) {
                acoes.querySelector('[data-acao="' + acao + '"]').addEventListener('click', funcao);
            }

            aoTocar('diminuir', function () {
                gravar(secao, banco.alterarQuantidade(itemId, quantidade - 1), redesenhar);
            });
            aoTocar('aumentar', function () {
                gravar(secao, banco.alterarQuantidade(itemId, quantidade + 1), redesenhar);
            });
            // O primeiro toque pede confirmação; o segundo remove.
            aoTocar('remover', function (evento) {
                var botao = evento.currentTarget;
                if (botao.classList.contains('destrutivo')) {
                    gravar(secao, banco.removerItem(itemId), redesenhar, 'Item removido');
                    return;
                }
                botao.classList.replace('secundario', 'destrutivo');
                botao.textContent = 'Confirmar remoção';
            });
        });
    }

    // Com a mesa ocupada se lança e pede a conta; depois, se recebe ou se retoma.
    function acoesDaComanda(aguardando) {
        var botoes = aguardando
            ? '<button type="button" class="botao" data-acao="pagar">Registrar pagamento</button>' +
                '<button type="button" class="botao secundario" data-acao="retomar">Retomar atendimento</button>'
            : '<button type="button" class="botao" data-acao="adicionar">Adicionar itens</button>' +
                '<button type="button" class="botao secundario" data-acao="pedir-conta">Pedir a conta</button>';

        botoes += '<button type="button" class="botao secundario" data-acao="imprimir">Imprimir comanda</button>';

        return '<div class="acoes">' + botoes + '</div>';
    }

    function ligarAcoes(secao, parametros) {
        function aoTocar(acao, funcao) {
            var botao = secao.querySelector('[data-acao="' + acao + '"]');
            if (botao) {
                botao.addEventListener('click', funcao);
            }
        }

        function redesenhar() {
            return desenharComanda(secao, parametros);
        }

        aoTocar('adicionar', function () {
            app.abrir('adicionar-itens', parametros);
        });
        aoTocar('pedir-conta', function () {
            gravar(secao, banco.pedirConta(parametros.comandaId).then(function (mesa) {
                // A notificação é um extra: sem permissão, a conta continua pedida.
                notificacoes.avisarConta(parametros.comandaId, mesa);
            }), redesenhar, 'Conta pedida');
        });
        aoTocar('retomar', function () {
            gravar(secao, banco.retomarAtendimento(parametros.comandaId).then(function () {
                notificacoes.cancelar(parametros.comandaId);
            }), redesenhar, 'Atendimento retomado');
        });
        aoTocar('imprimir', function () {
            var botao = secao.querySelector('[data-acao="imprimir"]');
            botao.disabled = true;
            banco.buscarComanda(parametros.comandaId).then(function (comanda) {
                return impressao.imprimirComAviso(impressao.htmlComanda(comanda), 'Comanda mesa ' + comanda.mesa);
            }).catch(function (erro) {
                console.error(erro);
                app.mostrarMensagem('Não foi possível gerar a impressão.', true);
            }).then(function () {
                botao.disabled = false;
            });
        });
        aoTocar('pagar', function () {
            app.abrir('pagamento', parametros);
        });
    }

    function desenharComanda(secao, parametros) {
        return banco.buscarComanda(parametros.comandaId).then(function (comanda) {
            if (!comanda || comanda.status === 'paga') {
                secao.innerHTML = '<p class="aviso">Este atendimento já foi encerrado.</p>';
                return;
            }

            var aguardando = comanda.status === 'aguardando_pagamento';
            var itens = comanda.itens.map(function (item) { return linhaItem(item, !aguardando); }).join('');

            secao.innerHTML =
                '<div class="cartao">' +
                (aguardando
                    ? '<p class="situacao aguardando_pagamento">Aguardando pagamento</p>' +
                        '<p>A mesa só fica disponível depois do pagamento.</p>' +
                        '<p class="auxiliar">Conta pedida em ' + formato.dataHora(comanda.conta_pedida_em) + '</p>'
                    : '<p class="situacao ocupada">Ocupada</p>') +
                '<p>' + formato.clientes(comanda.pessoas) + '</p>' +
                '<p class="auxiliar">Aberta em ' + formato.dataHora(comanda.aberta_em) + '</p>' +
                linhaTotal(comanda.total_centavos) +
                '</div>' +
                acoesDaComanda(aguardando) +
                '<div class="cartao">' +
                '<h2>Itens</h2>' +
                (itens ? '<ul class="itens">' + itens + '</ul>' : '<p class="aviso">Nenhum item lançado.</p>') +
                '</div>';

            ligarAcoes(secao, parametros);
            if (!aguardando) {
                ligarItens(secao, parametros);
            }
        });
    }

    function linhaProduto(produto, quantidade) {
        return '<li><div><p>' + produto.nome + '</p>' +
            '<p class="auxiliar">' + formato.moeda(produto.preco_centavos) +
            (quantidade ? ' · ' + quantidade + ' na comanda' : '') + '</p></div>' +
            '<button type="button" class="botao secundario" data-produto="' + produto.id + '"' +
            ' aria-label="Adicionar ' + produto.nome + '">Adicionar</button></li>';
    }

    function desenharProdutos(secao, parametros) {
        return Promise.all([banco.listarProdutos(), banco.buscarComanda(parametros.comandaId)]).then(function (dados) {
            var produtos = dados[0];
            var comanda = dados[1];

            if (!comanda || comanda.status !== 'aberta') {
                secao.innerHTML = '<p class="aviso">Esta comanda não aceita novos itens.</p>';
                return;
            }

            var quantidades = comanda.itens.reduce(function (soma, item) {
                soma[item.produto_id] = (soma[item.produto_id] || 0) + item.quantidade;
                return soma;
            }, {});

            secao.innerHTML =
                '<div class="cartao total-fixo">' + linhaTotal(comanda.total_centavos) + '</div>' +
                formato.porCategoria(produtos).map(function (grupo) {
                    return '<div class="cartao categoria">' +
                        '<h2>' + grupo.categoria + '</h2>' +
                        '<ul class="produtos">' + grupo.produtos.map(function (produto) {
                            return linhaProduto(produto, quantidades[produto.id]);
                        }).join('') + '</ul>' +
                        '</div>';
                }).join('');

            produtos.forEach(function (produto) {
                secao.querySelector('[data-produto="' + produto.id + '"]').addEventListener('click', function () {
                    gravar(secao, banco.adicionarItem(parametros.comandaId, produto.id), function () {
                        return desenharProdutos(secao, parametros);
                    }, produto.nome + ' adicionado');
                });
            });
        });
    }

    app.registrarTela('comanda', {
        titulo: function (parametros) { return 'Mesa ' + parametros.mesa; },
        mostrar: desenharComanda
    });

    app.registrarTela('adicionar-itens', {
        titulo: function (parametros) { return 'Itens da mesa ' + parametros.mesa; },
        mostrar: desenharProdutos
    });
})();
