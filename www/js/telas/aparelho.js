// A tela de aparelho também concentra as ações manuais de envio e consulta.
(function () {
    function texto(pai, tag, valor) {
        var elemento = document.createElement(tag);
        elemento.textContent = valor;
        pai.appendChild(elemento);
        return elemento;
    }

    function desenharLista(lista, sessoes) {
        lista.replaceChildren();
        sessoes.forEach(function (sessao) {
            var cartao = document.createElement('li');
            cartao.className = 'cartao';
            texto(cartao, 'h3', 'Sessão de ' + formato.dataHora(sessao.aberta_em));
            texto(cartao, 'p', 'Encerrada em ' + formato.dataHora(sessao.encerrada_em));
            texto(cartao, 'p', formato.clientes(sessao.clientes_atendidos) +
                ' · Total recebido: ' + formato.moeda(sessao.total_recebido_centavos));

            var detalhes = document.createElement('details');
            texto(detalhes, 'summary', 'Comandas (' + sessao.comandas_pagas + ')');
            (sessao.comandas || []).forEach(function (comanda) {
                texto(detalhes, 'h4', 'Mesa ' + comanda.mesa + ' · ' + formato.moeda(comanda.total_centavos));
                var itens = document.createElement('ul');
                (comanda.itens || []).forEach(function (item) {
                    texto(itens, 'li', item.quantidade + ' × ' + item.nome + ' · ' +
                        formato.moeda(item.preco_centavos * item.quantidade));
                });
                detalhes.appendChild(itens);
            });
            cartao.appendChild(detalhes);
            lista.appendChild(cartao);
        });
    }

    function mostrar(secao) {
        secao.innerHTML =
            '<div class="cartao"><h2>Pendências neste aparelho</h2>' +
            '<p data-pendencias role="status"></p>' +
            '<button type="button" class="botao" data-enviar>Enviar pendências</button>' +
            '<p data-envio role="status"></p></div>' +
            '<div class="cartao"><h2>Sessões no Firestore</h2>' +
            '<button type="button" class="botao secundario" data-consultar>Consultar Firestore</button>' +
            '<p data-consulta role="status">Consulte para ver as sessões enviadas pelo grupo.</p></div>' +
            '<ul class="lista" aria-label="Sessões lidas do Firestore"></ul>';

        var enviar = secao.querySelector('[data-enviar]');
        var consultar = secao.querySelector('[data-consultar]');
        var pendencias = secao.querySelector('[data-pendencias]');
        var envio = secao.querySelector('[data-envio]');
        var consulta = secao.querySelector('[data-consulta]');
        var lista = secao.querySelector('ul');

        async function atualizarContagem() {
            try {
                var registros = await banco.listarPendentes();
                pendencias.textContent = registros.length === 1 ? '1 sessão pendente.' :
                    registros.length + ' sessões pendentes.';
            } catch (erro) {
                pendencias.textContent = 'Não foi possível consultar as pendências deste aparelho.';
            }
        }

        enviar.addEventListener('click', async function () {
            enviar.disabled = true;
            envio.textContent = 'Enviando…';
            try {
                var resultado = await remoto.enviarPendentes();
                if (resultado.falhas) {
                    envio.textContent = 'Enviadas: ' + resultado.enviadas + '. Continuam pendentes: ' +
                        resultado.falhas + '. Tente novamente. ' + resultado.erro;
                } else {
                    envio.textContent = resultado.enviadas ? 'Sessões enviadas: ' + resultado.enviadas + '.' :
                        'Nenhuma sessão pendente de envio.';
                }
            } catch (erro) {
                envio.textContent = 'Falha ao enviar. Confira as pendências e tente novamente. ' + erro.message;
            } finally {
                await atualizarContagem();
                enviar.disabled = false;
            }
        });

        consultar.addEventListener('click', async function () {
            consultar.disabled = true;
            lista.replaceChildren();
            consulta.textContent = 'Consultando o Firestore…';
            try {
                var sessoes = await remoto.listarSessoes();
                desenharLista(lista, sessoes);
                consulta.textContent = sessoes.length ? 'Sessões recebidas do Firestore: ' + sessoes.length + '.' :
                    'Nenhuma sessão encontrada no Firestore.';
            } catch (erro) {
                lista.replaceChildren();
                consulta.textContent = 'Não foi possível consultar o Firestore. Tente novamente. ' + erro.message;
            } finally {
                consultar.disabled = false;
            }
        });

        return atualizarContagem();
    }

    app.registrarTela('aparelho', { titulo: 'Aparelho', mostrar: mostrar });
})();
