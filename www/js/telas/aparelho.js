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

    // Ícone Lucide "chevron-down".
    var SETA = '<svg class="icone" viewBox="0 0 24 24" aria-hidden="true"><path d="m6 9 6 6 6-6"/></svg>';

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
            ? '<p class="situacao ' + (rede.conectado ? 'disponivel' : 'sem-conexao') + '">' +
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

    // Os dados vêm do serviço remoto: todo texto é escapado.
    function comandaRemota(comanda) {
        var itens = (comanda.itens || []).map(function (item) {
            return '<li><div class="item-descricao">' +
                '<span>' + formato.texto(item.quantidade) + ' × ' + formato.texto(item.nome) + '</span>' +
                '<span class="preco">' + formato.moeda(item.preco_centavos * item.quantidade) + '</span>' +
                '</div></li>';
        }).join('');

        return '<div>' +
            '<p class="item-descricao"><strong>Mesa ' + formato.texto(comanda.mesa) + '</strong>' +
            '<strong class="preco">' + formato.moeda(comanda.total_centavos) + '</strong></p>' +
            (itens ? '<ul class="itens">' + itens + '</ul>' : '<p class="auxiliar">Nenhum item lançado.</p>') +
            '</div>';
    }

    function sessaoRemota(sessao) {
        var comandas = sessao.comandas || [];

        return '<li class="cartao">' +
            '<h3>Sessão de ' + formato.dataHora(sessao.aberta_em) + '</h3>' +
            '<p class="auxiliar">Encerrada em ' + formato.dataHora(sessao.encerrada_em) + '</p>' +
            '<p>' + formato.texto(formato.clientes(sessao.clientes_atendidos)) +
            ' · Total recebido: ' + formato.moeda(sessao.total_recebido_centavos) + '</p>' +
            (comandas.length
                ? '<details class="expansivel">' +
                    '<summary><strong>Comandas (' + comandas.length + ')</strong>' + SETA + '</summary>' +
                    comandas.map(comandaRemota).join('') +
                    '</details>'
                : '<p class="auxiliar">Nenhuma comanda nesta sessão.</p>') +
            '</li>';
    }

    function prepararConsulta(secao) {
        secao.innerHTML =
            '<div class="cartao"><h2>Sessões no Firestore</h2>' +
            '<button type="button" class="botao secundario" data-consultar>Consultar Firestore</button>' +
            '<p data-consulta role="status">Consulte para ver as sessões enviadas pelo grupo.</p></div>' +
            '<ul class="lista" aria-label="Sessões lidas do Firestore"></ul>';

        var consultar = secao.querySelector('[data-consultar]');
        var consulta = secao.querySelector('[data-consulta]');
        var lista = secao.querySelector('ul');

        consultar.addEventListener('click', async function () {
            consultar.disabled = true;
            lista.replaceChildren();
            consulta.classList.remove('erro-campo');
            consulta.textContent = 'Consultando o Firestore…';
            try {
                var sessoes = await remoto.listarSessoes();
                lista.innerHTML = sessoes.map(sessaoRemota).join('');
                consulta.textContent = sessoes.length ? 'Sessões recebidas do Firestore: ' + sessoes.length + '.' :
                    'Nenhuma sessão encontrada no Firestore.';
            } catch (erro) {
                lista.replaceChildren();
                consulta.classList.add('erro-campo');
                consulta.textContent = 'Não foi possível consultar o Firestore. Tente novamente. ' + erro.message;
            } finally {
                consultar.disabled = false;
            }
        });
    }

    function desenhar(secao) {
        return banco.listarPendentes().then(function (pendentes) {
            secao.querySelector('[data-rede]').innerHTML = cartaoRede(pendentes.length);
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
            if (secao.querySelector('[data-rede]')) return desenhar(secao);
            secao.innerHTML = cartaoDispositivo() + '<div data-rede></div><div class="tela" data-firestore></div>';
            prepararConsulta(secao.querySelector('[data-firestore]'));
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
