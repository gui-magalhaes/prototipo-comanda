// Tela Sessão: abrir e encerrar o turno e ver o histórico deste aparelho.
(function () {
    // Última consulta ao Firestore, mantida enquanto o app está aberto.
    var consultaRemota = null; // { sessoes } ou { erro }

    function botaoResumo(sessaoId) {
        return '<button type="button" class="botao secundario" data-resumo="' + sessaoId + '">Ver resumo e comandas</button>';
    }

    // Estado atual + ação disponível. `comandas` são as mesas ainda sem pagamento.
    function cartaoAtual(sessao, comandas) {
        if (!sessao) {
            return '<div class="cartao">' +
                '<h2>Nenhuma sessão aberta</h2>' +
                '<p>Abra uma sessão para começar a atender.</p>' +
                '<button type="button" class="botao" data-acao="abrir">Abrir sessão</button>' +
                '</div>';
        }

        var motivo = comandas.length
            ? '<p class="erro-campo" id="motivo-encerramento">Não é possível encerrar. Há comandas sem pagamento nas mesas: ' +
                comandas.map(function (m) { return m.numero; }).join(', ') + '.</p>'
            : '';

        return '<div class="cartao">' +
            '<h2>Sessão aberta</h2>' +
            '<p>Início: ' + formato.dataHora(sessao.aberta_em) + '</p>' +
            botaoResumo(sessao.id) +
            motivo +
            '<button type="button" class="botao" data-acao="pedir-encerramento"' +
            (comandas.length ? ' disabled aria-describedby="motivo-encerramento"' : '') +
            '>Encerrar sessão</button>' +
            '<div class="confirmacao" hidden>' +
            '<p>Encerrar agora? Uma sessão encerrada não pode ser reaberta.</p>' +
            '<button type="button" class="botao" data-acao="encerrar">Confirmar encerramento</button>' +
            '<button type="button" class="botao secundario" data-acao="cancelar">Cancelar</button>' +
            '</div>' +
            '</div>';
    }

    function historico(sessoes) {
        var encerradas = sessoes.filter(function (s) { return s.encerrada_em; });
        var lista = encerradas.map(function (s) {
            return '<li class="cartao">' +
                '<p>Início: ' + formato.dataHora(s.aberta_em) + '</p>' +
                '<p>Término: ' + formato.dataHora(s.encerrada_em) + '</p>' +
                '<p class="auxiliar">' + (s.enviada_em ? 'Dados enviados' : 'Envio pendente') + '</p>' +
                botaoResumo(s.id) +
                '</li>';
        }).join('');

        return '<h2>Encerradas neste aparelho</h2>' +
            (lista ? '<ul class="lista">' + lista + '</ul>' : '<p class="aviso">Nenhuma sessão encerrada.</p>');
    }

    function listaRemota() {
        if (!consultaRemota) {
            return '<p class="aviso">Toque em "Consultar Firestore" para ler as sessões do serviço remoto.</p>';
        }
        if (consultaRemota.erro) {
            return '<p class="erro-campo" role="alert">' + formato.texto(consultaRemota.erro) + '</p>';
        }
        if (!consultaRemota.sessoes.length) {
            return '<p class="aviso">Nenhuma sessão no Firestore.</p>';
        }
        return '<ul class="lista">' + consultaRemota.sessoes.map(function (s) {
            var comandas = s.comandas || [];
            return '<li class="cartao">' +
                '<p>Início: ' + formato.dataHora(s.aberta_em) + '</p>' +
                '<p>' + comandas.length + ' comandas · ' + formato.moeda(s.total_recebido_centavos || 0) + ' recebidos</p>' +
                '<p class="auxiliar">Aparelho: ' + formato.texto((s.instalacao_id || '').slice(0, 8)) + '</p>' +
                '</li>';
        }).join('') + '</ul>';
    }

    // Envio das pendências e consulta ao serviço remoto, sempre por toque explícito.
    function cartaoRemoto(pendentes) {
        return '<h2>Firestore (remoto)</h2>' +
            '<div class="cartao">' +
            '<p>' + (pendentes.length
                ? pendentes.length + (pendentes.length === 1 ? ' sessão aguardando envio.' : ' sessões aguardando envio.')
                : 'Nenhum envio pendente.') + '</p>' +
            '<button type="button" class="botao" data-acao="enviar"' + (pendentes.length ? '' : ' disabled') + '>Enviar pendências</button>' +
            '<button type="button" class="botao secundario" data-acao="consultar">Consultar Firestore</button>' +
            '</div>' +
            '<h3>Sessões lidas do Firestore</h3>' + listaRemota();
    }

    function desenhar(secao) {
        return Promise.all([banco.sessaoAberta(), banco.listarMesas(), banco.listarSessoes(), banco.listarPendentes()]).then(function (dados) {
            var comandas = dados[1].filter(function (m) { return m.comanda_id; });
            secao.innerHTML = cartaoAtual(dados[0], comandas) + historico(dados[2]) + cartaoRemoto(dados[3]);
            ligarAcoes(secao);
        });
    }

    // Desabilita o botão durante a operação (evita toque duplo) e redesenha ao final.
    function executar(secao, botao, rotulo, operacao, sucesso) {
        botao.disabled = true;
        botao.textContent = rotulo;
        operacao().then(function () {
            app.mostrarMensagem(sucesso);
        }, function (erro) {
            app.mostrarMensagem(erro.message, true);
        }).then(function () {
            return desenhar(secao);
        }).catch(function (erro) {
            console.error(erro);
        });
    }

    function ligarAcoes(secao) {
        function botao(acao) {
            return secao.querySelector('[data-acao="' + acao + '"]');
        }

        function aoTocar(acao, funcao) {
            if (botao(acao)) {
                botao(acao).addEventListener('click', funcao);
            }
        }

        function confirmar(mostrar) {
            secao.querySelector('.confirmacao').hidden = !mostrar;
            botao('pedir-encerramento').hidden = mostrar;
        }

        secao.querySelectorAll('[data-resumo]').forEach(function (item) {
            item.addEventListener('click', function () {
                app.abrir('resumo-sessao', { sessaoId: item.dataset.resumo });
            });
        });

        aoTocar('enviar', function () {
            executar(secao, botao('enviar'), 'Enviando…', function () {
                return remoto.enviarPendentes().then(function (r) {
                    if (r.falhas) {
                        throw new Error('Não foi possível enviar agora. O registro continua salvo no aparelho. (' + r.erro + ')');
                    }
                });
            }, 'Sessões enviadas ao Firestore');
        });
        aoTocar('consultar', function () {
            executar(secao, botao('consultar'), 'Consultando…', function () {
                return remoto.listarSessoes().then(function (sessoes) {
                    consultaRemota = { sessoes: sessoes };
                }, function (erro) {
                    consultaRemota = { erro: 'Não foi possível consultar o Firestore. ' + erro.message };
                    throw new Error('Não foi possível consultar o Firestore.');
                });
            }, 'Consulta concluída');
        });
        aoTocar('abrir', function () {
            executar(secao, botao('abrir'), 'Abrindo…', banco.abrirSessao, 'Sessão aberta');
        });
        aoTocar('pedir-encerramento', function () { confirmar(true); });
        aoTocar('cancelar', function () { confirmar(false); });
        aoTocar('encerrar', function () {
            botao('cancelar').disabled = true;
            executar(secao, botao('encerrar'), 'Encerrando…', function () {
                return banco.encerrarSessao().then(function (sessaoId) {
                    // Mostra o resumo, a não ser que o garçom já tenha saído da tela.
                    if (secao.isConnected) {
                        app.abrir('resumo-sessao', { sessaoId: sessaoId });
                    }
                });
            }, 'Sessão encerrada. Envio pendente.');
        });
    }

    app.registrarTela('sessao', {
        titulo: 'Sessão',
        mostrar: desenhar
    });
})();
