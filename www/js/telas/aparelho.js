// Tela Aparelho: dados do plugin Device, estado da rede (Network Information)
// e situação do envio de pendências ao Firestore.
(function () {
    var NOMES_REDE = {
        wifi: 'Wi-Fi',
        cellular: 'Dados móveis',
        ethernet: 'Ethernet',
        '2g': 'Móvel 2G',
        '3g': 'Móvel 3G',
        '4g': 'Móvel 4G',
        '5g': 'Móvel 5G',
        unknown: 'Conectado (tipo desconhecido)'
    };

    function linha(rotulo, valor) {
        return '<p><strong>' + rotulo + ':</strong> ' + formato.texto(valor || 'Não informado') + '</p>';
    }

    function cartaoDispositivo() {
        if (typeof device === 'undefined') {
            return '<div class="cartao"><h2>Dispositivo</h2><p class="erro-campo">O plugin Device não está disponível.</p></div>';
        }
        return '<div class="cartao"><h2>Dispositivo</h2>' +
            linha('Fabricante', device.manufacturer) +
            linha('Modelo', device.model) +
            linha('Plataforma', device.platform) +
            linha('Versão do sistema', device.version) +
            '</div>';
    }

    // Retorna { conectado, descricao } ou null se o plugin não responde.
    function estadoRede() {
        var conexao = navigator.connection;
        if (!conexao || typeof conexao.type !== 'string') {
            return null;
        }
        if (conexao.type === 'none') {
            return { conectado: false, descricao: 'Sem conexão' };
        }
        return { conectado: true, descricao: NOMES_REDE[conexao.type] || conexao.type };
    }

    function cartaoRede(pendentes) {
        var rede = estadoRede();
        var estado = rede
            ? '<p class="situacao ' + (rede.conectado ? 'disponivel' : 'aguardando') + '">' +
                (rede.conectado ? 'Online' : 'Offline') + ' · ' + formato.texto(rede.descricao) + '</p>' +
                (rede.conectado ? '<p class="auxiliar">Estar online não garante acesso ao Firestore.</p>' : '')
            : '<p class="erro-campo">Não foi possível ler o estado da rede (plugin Network Information).</p>';

        var tentativa = remoto.ultimaTentativa();
        var resultado;
        if (!tentativa) {
            resultado = 'Nenhuma tentativa de envio desde que o app foi aberto.';
        } else if (tentativa.falhas) {
            resultado = 'Falhou em ' + formato.dataHora(tentativa.em) + ': ' + formato.texto(tentativa.erro || 'erro desconhecido') +
                '. O registro continua salvo no aparelho.';
        } else {
            resultado = 'Concluída em ' + formato.dataHora(tentativa.em) + ' (' + tentativa.enviadas + ' enviada(s)).';
        }

        return '<div class="cartao"><h2>Rede e envio</h2>' + estado +
            '<p><strong>Envios pendentes:</strong> ' + pendentes + '</p>' +
            '<p><strong>Última tentativa:</strong> ' + resultado + '</p>' +
            '<button type="button" class="botao" data-acao="enviar"' + (pendentes ? '' : ' disabled') + '>Tentar enviar agora</button>' +
            '</div>';
    }

    function desenhar(secao) {
        return banco.listarPendentes().then(function (pendentes) {
            secao.innerHTML = cartaoDispositivo() + cartaoRede(pendentes.length);
            var botao = secao.querySelector('[data-acao="enviar"]');
            botao.addEventListener('click', function () {
                botao.disabled = true;
                botao.textContent = 'Enviando…';
                remoto.enviarPendentes().then(function (r) {
                    if (r.falhas) {
                        app.mostrarMensagem('Não foi possível enviar agora. O registro continua salvo no aparelho', true);
                    } else {
                        app.mostrarMensagem('Sessões enviadas ao Firestore');
                    }
                });
            });
        });
    }

    app.registrarTela('aparelho', {
        titulo: 'Aparelho',
        mostrar: function (secao) {
            // Atualiza quando a conexão muda ou um envio termina, enquanto a tela existe.
            ['online', 'offline', 'envio-concluido'].forEach(function (nome) {
                document.addEventListener(nome, function aoMudar() {
                    if (!secao.isConnected) {
                        document.removeEventListener(nome, aoMudar);
                    } else if (!secao.hidden) {
                        desenhar(secao).catch(console.error);
                    }
                }, false);
            });
            return desenhar(secao);
        }
    });
})();
