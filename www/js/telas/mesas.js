// Tela Mesas: grade das 9 mesas e abertura de comanda.
(function () {
    // O estado aparece sempre por cor (classe) e texto.
    var SITUACOES = {
        disponivel: 'Disponível',
        ocupada: 'Ocupada',
        aguardando_pagamento: 'Aguardando pagamento'
    };

    function botaoMesa(mesa) {
        var clientes = mesa.comanda_id
            ? '<span class="mesa-clientes">' + formato.clientes(mesa.pessoas) + '</span>'
            : '';

        return '<li><button type="button" class="mesa ' + mesa.status + '" data-mesa="' + mesa.numero + '">' +
            '<span>Mesa <strong>' + mesa.numero + '</strong></span>' +
            '<span class="mesa-situacao">' + SITUACOES[mesa.status] + '</span>' +
            clientes +
            '</button></li>';
    }

    function desenharSemSessao(secao) {
        secao.innerHTML =
            '<div class="cartao">' +
            '<h2>Nenhuma sessão aberta</h2>' +
            '<p>Abra uma sessão antes de atender.</p>' +
            '<button type="button" class="botao">Ir para Sessão</button>' +
            '</div>';
        secao.querySelector('button').addEventListener('click', function () {
            app.irPara('sessao');
        });
    }

    function desenharGrade(secao, mesas) {
        secao.innerHTML = '<ul class="grade-mesas">' + mesas.map(botaoMesa).join('') + '</ul>';

        mesas.forEach(function (mesa) {
            secao.querySelector('[data-mesa="' + mesa.numero + '"]').addEventListener('click', function () {
                if (mesa.comanda_id) {
                    app.abrir('comanda', { mesa: mesa.numero, comandaId: mesa.comanda_id });
                } else {
                    app.abrir('abrir-comanda', { mesa: mesa.numero });
                }
            });
        });
    }

    app.registrarTela('mesas', {
        titulo: 'Mesas',
        mostrar: function (secao) {
            return Promise.all([banco.sessaoAberta(), banco.listarMesas()]).then(function (dados) {
                // Sem sessão não há atendimento.
                if (dados[0]) {
                    desenharGrade(secao, dados[1]);
                } else {
                    desenharSemSessao(secao);
                }
            });
        }
    });

    app.registrarTela('abrir-comanda', {
        titulo: function (parametros) { return 'Mesa ' + parametros.mesa; },
        mostrar: function (secao, parametros) {
            secao.innerHTML =
                '<form class="cartao" novalidate>' +
                '<h2>Abrir comanda</h2>' +
                '<div class="campo">' +
                '<label for="pessoas">Quantidade de clientes</label>' +
                '<input id="pessoas" type="text" inputmode="numeric" maxlength="2" autocomplete="off" aria-describedby="erro-pessoas">' +
                '<p class="erro-campo" id="erro-pessoas" role="alert" hidden></p>' +
                '</div>' +
                '<button type="submit" class="botao">Abrir comanda</button>' +
                '</form>';

            var campo = secao.querySelector('input');
            var botao = secao.querySelector('button');
            var erroCampo = secao.querySelector('.erro-campo');

            secao.querySelector('form').addEventListener('submit', function (evento) {
                evento.preventDefault();
                if (botao.disabled) {
                    return; // Já está abrindo.
                }
                botao.disabled = true;
                botao.textContent = 'Abrindo…';
                erroCampo.hidden = true;

                banco.abrirComanda(parametros.mesa, Number(campo.value)).then(function (comandaId) {
                    app.mostrarMensagem('Comanda aberta na mesa ' + parametros.mesa);
                    // Se o garçom já saiu do formulário, não troca a tela dele.
                    if (secao.isConnected) {
                        app.voltar(); // O voltar do detalhe deve levar à grade.
                        app.abrir('comanda', { mesa: parametros.mesa, comandaId: comandaId });
                    }
                }, function (erro) {
                    erroCampo.textContent = erro.message;
                    erroCampo.hidden = false;
                    botao.disabled = false;
                    botao.textContent = 'Abrir comanda';
                });
            });
        }
    });
})();
