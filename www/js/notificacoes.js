// Notificação local "Mesa N aguardando pagamento" (cordova-plugin-local-notification).
// Só avisa neste aparelho. Falta de plugin ou de permissão nunca bloqueia o atendimento:
// todas as funções resolvem normalmente, mesmo quando a notificação não pôde ser exibida.
var notificacoes = (function () {
    function plugin() {
        return typeof cordova !== 'undefined' && cordova.plugins && cordova.plugins.notification
            ? cordova.plugins.notification.local
            : null;
    }

    // O Android exige ID numérico: deriva um inteiro estável do ID (UUID) da comanda,
    // para que pedir a conta de novo substitua o aviso antigo em vez de duplicá-lo.
    function idNumerico(comandaId) {
        var codigo = 0;
        for (var i = 0; i < comandaId.length; i++) {
            codigo = (codigo * 31 + comandaId.charCodeAt(i)) % 2147483647;
        }
        return codigo + 1;
    }

    function pedirPermissao(local) {
        return new Promise(function (resolver) {
            local.hasPermission(function (concedida) {
                if (concedida) {
                    resolver(true);
                } else {
                    local.requestPermission(function (resposta) { resolver(!!resposta); });
                }
            });
        });
    }

    // Resolve com true se a notificação foi agendada.
    function avisarConta(comandaId, mesa) {
        var local = plugin();
        if (!local) {
            return Promise.resolve(false);
        }
        return pedirPermissao(local).then(function (concedida) {
            if (!concedida) {
                return false;
            }
            var id = idNumerico(comandaId);
            return new Promise(function (resolver) {
                local.cancel(id, function () {
                    local.schedule({
                        id: id,
                        title: 'Mesa ' + mesa + ' aguardando pagamento',
                        text: 'Toque para abrir a comanda.',
                        foreground: true,
                        data: { comandaId: comandaId, mesa: mesa }
                    }, function () { resolver(true); });
                });
            });
        }).catch(function (erro) {
            console.error(erro);
            return false;
        });
    }

    function cancelar(comandaId) {
        var local = plugin();
        if (!local) {
            return Promise.resolve();
        }
        return new Promise(function (resolver) {
            local.cancel(idNumerico(comandaId), resolver);
        }).catch(function (erro) { console.error(erro); });
    }

    // aoTocar({ comandaId, mesa }) é chamado ao tocar numa notificação, com o app
    // aberto, em segundo plano ou iniciado por ela.
    function aoTocar(funcao) {
        var local = plugin();
        if (!local) {
            return;
        }
        local.on('click', function (notificacao) {
            if (notificacao && notificacao.data && notificacao.data.comandaId) {
                funcao(notificacao.data);
            }
        });
        // Libera os toques que chegaram antes de haver quem os tratasse.
        local.fireQueuedEvents();
    }

    return {
        idNumerico: idNumerico,
        avisarConta: avisarConta,
        cancelar: cancelar,
        aoTocar: aoTocar
    };
})();
