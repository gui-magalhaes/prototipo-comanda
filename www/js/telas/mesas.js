// Tela Mesas. A grade de mesas é da issue #6.
app.registrarTela('mesas', {
    titulo: 'Mesas',
    mostrar: function (secao) {
        return banco.sessaoAberta().then(function (sessao) {
            if (sessao) {
                secao.innerHTML = '<p class="aviso">A grade de mesas ainda não foi implementada.</p>';
                return;
            }
            // Sem sessão não há atendimento.
            secao.innerHTML =
                '<div class="cartao">' +
                '<h2>Nenhuma sessão aberta</h2>' +
                '<p>Abra uma sessão antes de atender.</p>' +
                '<button type="button" class="botao">Ir para Sessão</button>' +
                '</div>';
            secao.querySelector('button').addEventListener('click', function () {
                app.irPara('sessao');
            });
        });
    }
});
