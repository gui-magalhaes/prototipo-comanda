// Inicialização e navegação. Cada tela se registra com app.registrarTela e é
// desenhada em um <section> próprio. Detalhes e formulários são empilhados com
// app.abrir, e app.voltar retorna à tela anterior sem perder o que estava nela.
// Os toques em notificações só são entregues depois que o app está pronto para tratá-los.
window.skipLocalNotificationReady = true;

var app = (function () {
    var telas = {};
    var pilha = []; // [{ nome, parametros, elemento }]
    var temporizadorMensagem = null;

    function elemento(id) {
        return document.getElementById(id);
    }

    // definicao: { titulo: texto ou função(parametros), mostrar: função(secao, parametros) }
    function registrarTela(nome, definicao) {
        telas[nome] = definicao;
    }

    function empilhar(nome, parametros) {
        var secao = document.createElement('section');
        secao.className = 'tela';
        elemento('conteudo').appendChild(secao);
        pilha.push({ nome: nome, parametros: parametros || {}, elemento: secao });
        exibirTopo();
    }

    // mostrar() roda de novo ao voltar para a tela, para atualizar os dados.
    function exibirTopo() {
        var topo = pilha[pilha.length - 1];
        var tela = telas[topo.nome];

        pilha.forEach(function (item) {
            item.elemento.hidden = item !== topo;
        });

        elemento('titulo').textContent = typeof tela.titulo === 'function' ? tela.titulo(topo.parametros) : tela.titulo;
        elemento('voltar').hidden = pilha.length === 1;

        Promise.resolve()
            .then(function () { return tela.mostrar(topo.elemento, topo.parametros); })
            .catch(function (erro) {
                console.error(erro);
                mostrarMensagem('Não foi possível carregar esta tela.', true);
            });
    }

    // Abre um dos quatro destinos da barra inferior, descartando o que estava empilhado.
    function irPara(nome) {
        pilha.forEach(function (item) { item.elemento.remove(); });
        pilha = [];

        elemento('navegacao').querySelectorAll('button').forEach(function (botao) {
            if (botao.dataset.tela === nome) {
                botao.setAttribute('aria-current', 'page');
            } else {
                botao.removeAttribute('aria-current');
            }
        });

        elemento('conteudo').scrollTop = 0;
        empilhar(nome);
    }

    // Abre um detalhe ou formulário dentro do destino atual.
    function abrir(nome, parametros) {
        empilhar(nome, parametros);
        elemento('conteudo').scrollTop = 0;
    }

    function voltar() {
        if (pilha.length > 1) {
            pilha.pop().elemento.remove();
            exibirTopo();
        }
    }

    function mostrarMensagem(texto, ehErro) {
        var caixa = elemento('mensagem');
        caixa.textContent = texto;
        caixa.classList.toggle('erro', !!ehErro);
        caixa.hidden = false;
        clearTimeout(temporizadorMensagem);
        temporizadorMensagem = setTimeout(function () { caixa.hidden = true; }, 4000);
    }

    // Botão físico/gesto de voltar do Android.
    function aoVoltarNoAndroid() {
        if (pilha.length > 1) {
            voltar();
        } else if (pilha.length === 1 && pilha[0].nome !== 'mesas') {
            irPara('mesas');
        } else {
            navigator.app.exitApp();
        }
    }

    // Toque numa notificação: abre a comanda, ou avisa que ela já foi encerrada.
    function abrirPelaNotificacao(dados) {
        banco.buscarComanda(dados.comandaId).then(function (comanda) {
            if (!comanda || comanda.status === 'paga') {
                mostrarMensagem('Este atendimento já foi encerrado.', true);
                return;
            }
            irPara('mesas');
            abrir('comanda', { mesa: dados.mesa, comandaId: dados.comandaId });
        }).catch(function (erro) {
            console.error(erro);
        });
    }

    function mostrarFalhaDeInicializacao() {
        var conteudo = elemento('conteudo');
        conteudo.innerHTML =
            '<section class="tela">' +
            '<div class="cartao" role="alert">' +
            '<h2>Não foi possível iniciar</h2>' +
            '<p>O banco de dados do aparelho não abriu. Os dados salvos não foram apagados.</p>' +
            '<button type="button" class="botao">Tentar novamente</button>' +
            '</div></section>';
        conteudo.querySelector('button').addEventListener('click', function () {
            window.location.reload();
        });
    }

    // Recursos nativos só podem ser usados depois do deviceready.
    function iniciar() {
        banco.abrir().then(function () {
            elemento('carregando').remove();

            elemento('navegacao').querySelectorAll('button').forEach(function (botao) {
                botao.disabled = false;
                botao.addEventListener('click', function () { irPara(botao.dataset.tela); });
            });
            elemento('voltar').addEventListener('click', voltar);
            document.addEventListener('backbutton', aoVoltarNoAndroid, false);

            // Conexão recuperada: tenta enviar as pendências (sem envios simultâneos,
            // pois remoto.enviarPendentes reaproveita o envio em andamento).
            document.addEventListener('online', function () {
                remoto.enviarPendentes().catch(function (erro) { console.error(erro); });
            }, false);

            irPara('mesas');
            notificacoes.aoTocar(abrirPelaNotificacao);
        }).catch(function (erro) {
            console.error('Erro ao iniciar o banco: ' + erro.message);
            mostrarFalhaDeInicializacao();
        });
    }

    document.addEventListener('deviceready', iniciar, false);

    return {
        registrarTela: registrarTela,
        irPara: irPara,
        abrir: abrir,
        voltar: voltar,
        mostrarMensagem: mostrarMensagem
    };
})();
