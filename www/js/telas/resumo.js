// Resumo de uma sessão, aberta ou encerrada: indicadores e comandas com itens,
// pagamento e nota fiscal. Tudo vem do SQLite do aparelho.
(function () {
    var SITUACOES = {
        aberta: ['ocupada', 'Ocupada'],
        aguardando_pagamento: ['aguardando_pagamento', 'Aguardando pagamento'],
        paga: ['disponivel', 'Paga']
    };
    var FORMAS = { dinheiro: 'Dinheiro', pix: 'Pix', debito: 'Débito', credito: 'Crédito' };

    function indicador(rotulo, valor) {
        return '<div><dt>' + rotulo + '</dt><dd>' + valor + '</dd></div>';
    }

    // Média sem dados chega nula e aparece como "—".
    function ouTraco(valor, formatar) {
        return valor === null ? '—' : formatar(valor);
    }

    function cartaoSessao(sessao, resumo) {
        return '<div class="cartao">' +
            '<h2>' + (sessao.encerrada_em ? 'Sessão encerrada' : 'Sessão aberta') + '</h2>' +
            '<p>Início: ' + formato.dataHora(sessao.aberta_em) + '</p>' +
            (sessao.encerrada_em
                ? '<p>Término: ' + formato.dataHora(sessao.encerrada_em) + '</p>'
                : '<p class="auxiliar">Valores calculados até agora.</p>') +
            '<dl class="indicadores">' +
            indicador('Duração', formato.duracao(resumo.duracao_ms)) +
            indicador('Clientes atendidos', resumo.clientes_atendidos) +
            indicador('Comandas pagas', resumo.comandas_pagas) +
            indicador('Total recebido', formato.moeda(resumo.total_recebido_centavos)) +
            indicador('Média por cliente', ouTraco(resumo.media_por_cliente_centavos, formato.moeda)) +
            indicador('Tempo médio de atendimento', ouTraco(resumo.tempo_medio_atendimento_ms, formato.duracao)) +
            '</dl>' +
            '</div>';
    }

    // Contas ainda não recebidas ficam fora dos indicadores acima.
    function cartaoPendentes(resumo) {
        if (!resumo.comandas_pendentes) {
            return '';
        }
        return '<div class="cartao">' +
            '<h2>Contas pendentes</h2>' +
            '<p class="auxiliar">Ainda não recebidas; não entram no total.</p>' +
            '<dl class="indicadores">' +
            indicador('Comandas', resumo.comandas_pendentes) +
            indicador('Valor a receber', formato.moeda(resumo.total_pendente_centavos)) +
            '</dl>' +
            '</div>';
    }

    function pagamento(comanda) {
        if (comanda.status !== 'paga') {
            return '<p class="auxiliar">Pagamento ainda não registrado.</p>';
        }
        return '<p>Pago em ' + formato.dataHora(comanda.paga_em) + ' · ' + FORMAS[comanda.forma_pagamento] + '</p>' +
            // O número da nota é digitado pelo garçom: precisa ser escapado.
            '<p class="auxiliar">Nota fiscal: ' +
            (comanda.nota_numero || comanda.nota_data
                ? [
                    comanda.nota_numero ? 'nº ' + formato.texto(comanda.nota_numero) : '',
                    comanda.nota_data ? 'de ' + formato.data(comanda.nota_data) : ''
                ].join(' ').trim()
                : 'não registrada') +
            '</p>';
    }

    // Tocar na comanda abre os detalhes.
    function linhaComanda(comanda) {
        var situacao = SITUACOES[comanda.status];
        var itens = comanda.itens.map(function (item) {
            return '<li><div class="item-descricao">' +
                '<span>' + item.quantidade + ' × ' + item.nome + '</span>' +
                '<span class="preco">' + formato.moeda(item.subtotal_centavos) + '</span>' +
                '</div></li>';
        }).join('');

        return '<li><details class="cartao">' +
            '<summary>' +
            '<span class="item-descricao"><strong>Mesa ' + comanda.mesa + '</strong>' +
            '<strong class="preco">' + formato.moeda(comanda.total_centavos) + '</strong></span>' +
            '<span class="item-descricao"><span class="auxiliar">' + formato.dataHora(comanda.aberta_em) + '</span>' +
            '<span class="situacao ' + situacao[0] + '">' + situacao[1] + '</span></span>' +
            '</summary>' +
            '<p>' + formato.clientes(comanda.pessoas) + '</p>' +
            (itens ? '<ul class="itens">' + itens + '</ul>' : '<p class="auxiliar">Nenhum item lançado.</p>') +
            pagamento(comanda) +
            '</details></li>';
    }

    app.registrarTela('resumo-sessao', {
        titulo: 'Resumo da sessão',
        mostrar: function (secao, parametros) {
            return banco.detalharSessao(parametros.sessaoId).then(function (detalhe) {
                if (!detalhe) {
                    secao.innerHTML = '<p class="aviso">Sessão não encontrada.</p>';
                    return;
                }

                secao.innerHTML =
                    cartaoSessao(detalhe.sessao, detalhe.resumo) +
                    (detalhe.sessao.encerrada_em
                        ? '<button type="button" class="botao secundario" data-acao="imprimir">Imprimir resumo</button>'
                        : '') +
                    cartaoPendentes(detalhe.resumo) +
                    '<h2>Comandas</h2>' +
                    (detalhe.comandas.length
                        ? '<p class="auxiliar">Toque em uma comanda para ver itens e pagamento.</p>' +
                            '<ul class="lista">'+ detalhe.comandas.map(linhaComanda).join('') + '</ul>'
                        : '<p class="aviso">Nenhuma comanda nesta sessão.</p>');

                var imprimir = secao.querySelector('[data-acao="imprimir"]');
                if (imprimir) {
                    imprimir.addEventListener('click', function () {
                        imprimir.disabled = true;
                        impressao.imprimirComAviso(impressao.htmlResumo(detalhe), 'Resumo da sessão').then(function () {
                            imprimir.disabled = false;
                        });
                    });
                }
            });
        }
    });
})();
