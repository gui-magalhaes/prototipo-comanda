// Documentos para impressão / PDF (cordova-plugin-printer). Fundo branco, texto
// preto e sem navegação: o HTML é independente do tema escuro do app.
var impressao = (function () {
    var FORMAS = { dinheiro: 'Dinheiro', pix: 'Pix', debito: 'Débito', credito: 'Crédito' };
    var ESTILO = '<style>' +
        'body{background:#fff;color:#000;font-family:sans-serif;font-size:14px;margin:0;padding:8px}' +
        'h1{font-size:20px;margin:0 0 4px}h2{font-size:16px;margin:16px 0 4px}' +
        'p{margin:2px 0}table{width:100%;border-collapse:collapse;margin-top:6px}' +
        'th,td{text-align:left;padding:4px 2px;border-bottom:1px solid #000}' +
        'td.valor,th.valor{text-align:right}tr{page-break-inside:avoid}' +
        '.total{font-size:16px;font-weight:bold;margin-top:10px}' +
        '</style>';

    function documento(corpo) {
        return '<!DOCTYPE html><html lang="pt-BR"><head><meta charset="utf-8">' + ESTILO + '</head><body>' + corpo + '</body></html>';
    }

    function traco(valor, formatar) {
        return valor === null ? '—' : formatar(valor);
    }

    function pagamento(comanda) {
        if (comanda.status !== 'paga') {
            return '<p>Pagamento: ainda não registrado</p>';
        }
        var nota = [
            comanda.nota_numero ? 'nº ' + formato.texto(comanda.nota_numero) : '',
            comanda.nota_data ? 'de ' + formato.data(comanda.nota_data) : ''
        ].join(' ').trim();
        return '<p>Pagamento: ' + FORMAS[comanda.forma_pagamento] + ' em ' + formato.dataHora(comanda.paga_em) + '</p>' +
            '<p>Nota fiscal: ' + (nota || 'não registrada') + '</p>';
    }

    function htmlComanda(comanda) {
        var linhas = comanda.itens.map(function (item) {
            return '<tr><td>' + formato.texto(item.nome) + '</td><td>' + item.quantidade + '</td>' +
                '<td class="valor">' + formato.moeda(item.preco_centavos) + '</td>' +
                '<td class="valor">' + formato.moeda(item.subtotal_centavos) + '</td></tr>';
        }).join('');

        return documento(
            '<h1>Comanda — Mesa ' + comanda.mesa + '</h1>' +
            '<p>Clientes: ' + comanda.pessoas + '</p>' +
            '<p>Aberta em ' + formato.dataHora(comanda.aberta_em) + '</p>' +
            (linhas
                ? '<table><tr><th>Item</th><th>Qtd.</th><th class="valor">Preço</th><th class="valor">Subtotal</th></tr>' + linhas + '</table>'
                : '<p>Nenhum item lançado.</p>') +
            '<p class="total">Total: ' + formato.moeda(comanda.total_centavos) + '</p>' +
            pagamento(comanda)
        );
    }

    function htmlResumo(detalhe) {
        var sessao = detalhe.sessao;
        var resumo = detalhe.resumo;
        var linhas = detalhe.comandas.map(function (c) {
            return '<tr><td>Mesa ' + c.mesa + '</td><td>' + c.pessoas + '</td>' +
                '<td>' + (c.status === 'paga' ? FORMAS[c.forma_pagamento] : 'Não paga') + '</td>' +
                '<td class="valor">' + formato.moeda(c.total_centavos) + '</td></tr>';
        }).join('');

        return documento(
            '<h1>Resumo da sessão</h1>' +
            '<p>Sessão ' + formato.texto(sessao.id.slice(0, 8)) + '</p>' +
            '<p>Início: ' + formato.dataHora(sessao.aberta_em) + '</p>' +
            '<p>Término: ' + (sessao.encerrada_em ? formato.dataHora(sessao.encerrada_em) : 'sessão aberta') + '</p>' +
            '<p>Duração: ' + formato.duracao(resumo.duracao_ms) + '</p>' +
            '<p>Clientes atendidos: ' + resumo.clientes_atendidos + '</p>' +
            '<p>Comandas pagas: ' + resumo.comandas_pagas + '</p>' +
            '<p class="total">Total recebido: ' + formato.moeda(resumo.total_recebido_centavos) + '</p>' +
            '<p>Média por cliente: ' + traco(resumo.media_por_cliente_centavos, formato.moeda) + '</p>' +
            '<p>Tempo médio de atendimento: ' + traco(resumo.tempo_medio_atendimento_ms, formato.duracao) + '</p>' +
            (resumo.comandas_pendentes
                ? '<p>Contas não recebidas: ' + resumo.comandas_pendentes + ' (' + formato.moeda(resumo.total_pendente_centavos) + ')</p>'
                : '') +
            '<h2>Comandas</h2>' +
            (linhas
                ? '<table><tr><th>Mesa</th><th>Clientes</th><th>Pagamento</th><th class="valor">Total</th></tr>' + linhas + '</table>'
                : '<p>Nenhuma comanda nesta sessão.</p>')
        );
    }

    // Abre o fluxo nativo de impressão / "Salvar como PDF" do Android. Resolve com
    // true se o garçom confirmou a impressão e com false se cancelou. Não altera dados.
    function imprimir(html, nome) {
        return new Promise(function (resolver, rejeitar) {
            var plugin = typeof cordova !== 'undefined' && cordova.plugins && cordova.plugins.printer;
            if (!plugin) {
                rejeitar(new Error('A impressão não está disponível neste aparelho.'));
                return;
            }
            try {
                plugin.print(html, { name: nome }, function (concluida) { resolver(!!concluida); });
            } catch (erro) {
                rejeitar(new Error('Não foi possível abrir a impressão.'));
            }
        });
    }

    // Mostra o resultado sem tratar cancelamento como impressão concluída.
    function imprimirComAviso(html, nome) {
        return imprimir(html, nome).then(function (concluida) {
            app.mostrarMensagem(concluida ? 'Enviado para impressão' : 'Impressão cancelada', !concluida);
        }, function (erro) {
            app.mostrarMensagem(erro.message, true);
        });
    }

    return {
        htmlComanda: htmlComanda,
        htmlResumo: htmlResumo,
        imprimir: imprimir,
        imprimirComAviso: imprimirComAviso
    };
})();
