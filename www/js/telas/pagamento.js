// Recebimento do pagamento integral. A nota fiscal é só o registro de uma nota
// já emitida: o app não emite nada.
(function () {
    var FORMAS = [
        ['dinheiro', 'Dinheiro'],
        ['pix', 'Pix'],
        ['debito', 'Débito'],
        ['credito', 'Crédito']
    ];

    function opcao(forma) {
        return '<label class="opcao"><input type="radio" name="forma" value="' + forma[0] + '">' + forma[1] + '</label>';
    }

    function desenharFormulario(secao, parametros, comanda) {
        secao.innerHTML =
            '<form class="tela" novalidate>' +
            '<div class="cartao">' +
            '<p class="linha-total"><span>Total a receber</span><strong>' + formato.moeda(comanda.total_centavos) + '</strong></p>' +
            '</div>' +
            '<fieldset class="cartao">' +
            '<legend>Forma de pagamento</legend>' +
            FORMAS.map(opcao).join('') +
            '<p class="erro-campo" id="erro-forma" role="alert" hidden></p>' +
            '</fieldset>' +
            '<div class="cartao">' +
            '<h2>Nota fiscal já emitida</h2>' +
            '<p class="auxiliar">Opcional.</p>' +
            '<div class="campo"><label for="nota-numero">Número da nota</label>' +
            '<input id="nota-numero" type="text" inputmode="numeric" maxlength="44" autocomplete="off"></div>' +
            '<div class="campo"><label for="nota-data">Data da nota</label>' +
            '<input id="nota-data" type="date"></div>' +
            '</div>' +
            '<button type="submit" class="botao">Confirmar pagamento</button>' +
            '</form>';

        var formulario = secao.querySelector('form');
        var botao = secao.querySelector('button');
        var erro = secao.querySelector('.erro-campo');
        var numero = secao.querySelector('#nota-numero');

        // O "Enter" do teclado só fecha o teclado: o pagamento não tem volta e
        // exige o toque no botão.
        numero.addEventListener('keydown', function (evento) {
            if (evento.key === 'Enter') {
                evento.preventDefault();
                numero.blur();
            }
        });

        formulario.addEventListener('submit', function (evento) {
            evento.preventDefault();
            if (botao.disabled) {
                return; // Já está registrando.
            }

            var forma = formulario.querySelector('[name="forma"]:checked');
            if (!forma) {
                erro.textContent = 'Escolha a forma de pagamento.';
                erro.hidden = false;
                erro.scrollIntoView({ block: 'nearest' });
                return;
            }

            botao.disabled = true;
            botao.textContent = 'Registrando…';
            erro.hidden = true;

            banco.registrarPagamento(parametros.comandaId, forma.value, {
                numero: numero.value.trim(),
                data: secao.querySelector('#nota-data').value
            }).then(function () {
                notificacoes.cancelar(parametros.comandaId);
                app.mostrarMensagem('Pagamento registrado. Mesa ' + parametros.mesa + ' disponível.');
                // Se o garçom já saiu do formulário, não troca a tela dele.
                if (secao.isConnected) {
                    app.irPara('mesas');
                }
            }, function (falha) {
                app.mostrarMensagem(falha.message, true);
                botao.disabled = false;
                botao.textContent = 'Confirmar pagamento';
            });
        });
    }

    app.registrarTela('pagamento', {
        titulo: function (parametros) { return 'Pagamento da mesa ' + parametros.mesa; },
        mostrar: function (secao, parametros) {
            return banco.buscarComanda(parametros.comandaId).then(function (comanda) {
                if (!comanda || comanda.status !== 'aguardando_pagamento') {
                    secao.innerHTML = '<p class="aviso">Esta comanda não está aguardando pagamento.</p>';
                    return;
                }
                desenharFormulario(secao, parametros, comanda);
            });
        }
    });
})();
