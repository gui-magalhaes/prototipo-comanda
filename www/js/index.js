var db = null;

document.addEventListener('deviceready', onDeviceReady, false);

function onDeviceReady() {
    db = window.sqlitePlugin.openDatabase({
        name: 'plataforma_comanda.db',
        location: 'default'
    })

    iniciarTabelas()
}


const SCHEMA = [
    `
        CREATE TABLE IF NOT EXISTS comanda (
            numero INTEGER PRIMARY KEY,
            valor_total REAL NOT NULL,
            pessoas INTEGER NOT NULL,
            aberta_em TEXT NOT NULL,
            atualizado_em TEXT NOT NULL,
            status TEXT NOT NULL DEFAULT 'livre' CHECK (status IN ('livre', 'ocupada')),
            status_sincronizacao TEXT NOT NULL DEFAULT 'sincronizado' CHECK (status_sincronizacao IN ('sincronizado', 'pendente'))
        );
`,
    `
        CREATE TABLE IF NOT EXISTS itens_comanda (
            id TEXT PRIMARY KEY,
            comanda_num INT NOT NULL REFERENCES comanda(numero),
            nome TEXT NOT NULL,
            preco_unit REAL NOT NULL,
            qntd INTEGER NOT NULL DEFAULT 1,
            atualizado_em TEXT NOT NULL,
            status_sincronizacao TEXT NOT NULL DEFAULT 'sincronizado' CHECK (status_sincronizacao IN ('sincronizado', 'pendente'))
        );
`
];

function iniciarTabelas() {
    db.executeSql('PRAGMA foreign_keys = ON', [], criarTabelas, erroBanco);
}

function criarTabelas() {
    db.transaction(function (tx) {
        SCHEMA.forEach(function (sql) {
            tx.executeSql(sql)
        });
    }, erroBanco, function () {
        console.log("Tabelas prontas!");
    })
}

function buscarComandas(aoReceber) {
    db.executeSql('SELECT * FROM comanda ORDER BY numero', [], function (resultado) {
        var comandas = [];

        for (var i = 0; i < resultado.rows.length; i++) {
            comandas.push(resultado.rows.item(i));
        }

        aoReceber(comandas);
    }, erroBanco);
}

function erroBanco(erro) {
    console.error(`Erro encontrando no banco: ${erro}`);
}