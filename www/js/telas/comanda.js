// Detalhe da comanda. O lançamento de itens é da issue #7; conta e pagamento, da #8.
app.registrarTela('comanda', {
    titulo: function (parametros) { return 'Mesa ' + parametros.mesa; },
    mostrar: function (secao, parametros) {
        return banco.buscarComanda(parametros.comandaId).then(function (comanda) {
            if (!comanda || comanda.status === 'paga') {
                secao.innerHTML = '<p class="aviso">Este atendimento já foi encerrado.</p>';
                return;
            }

            var aguardando = comanda.status === 'aguardando_pagamento';

            secao.innerHTML =
                '<div class="cartao">' +
                (aguardando
                    ? '<p class="situacao aguardando_pagamento">Aguardando pagamento</p>' +
                        '<p>A mesa só fica disponível depois do pagamento.</p>'
                    : '<p class="situacao ocupada">Ocupada</p>') +
                '<p>' + formato.clientes(comanda.pessoas) + '</p>' +
                '<p class="auxiliar">Aberta em ' + formato.dataHora(comanda.aberta_em) + '</p>' +
                '<p class="linha-total"><span>Total</span><strong>' + formato.moeda(comanda.total_centavos) + '</strong></p>' +
                '</div>' +
                '<p class="aviso">O lançamento de itens ainda não foi implementado.</p>';
        });
    }
});
