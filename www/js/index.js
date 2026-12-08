document.addEventListener('deviceready', onDeviceReady, false);

function onDeviceReady() {
    banco.abrir().then(function () {
        console.log('Banco pronto!');
    }).catch(function (erro) {
        console.error('Erro ao iniciar o banco: ' + erro.message);
        alert('Não foi possível abrir o banco de dados do aparelho.');
    });
}
