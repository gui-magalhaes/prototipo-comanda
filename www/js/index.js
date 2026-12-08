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
        CREATE TABLE IF NOT EXISTS comanda(
            id TEXT PRIMARY KEY,
            numero INTEGER NOT NULL,
            valor_total REAL NOT NULL DEFAULT 0,
            pessoas INTEGER NOT NULL,
            aberta_em TEXT NOT NULL,
            fechada_em TEXT,
            atualizado_em TEXT NOT NULL,
            status TEXT NOT NULL DEFAULT 'aberta' CHECK (status IN ('aberta', 'fechada')),
            status_sincronizacao TEXT NOT NULL DEFAULT 'sincronizado' CHECK (status_sincronizacao IN ('sincronizado', 'pendente'))
        );
`,
    `
        CREATE TABLE IF NOT EXISTS itens_comanda(
            id TEXT PRIMARY KEY,
            comanda_id TEXT NOT NULL REFERENCES comanda(id),
            nome TEXT NOT NULL,
            preco_unit REAL NOT NULL,
            qntd INTEGER NOT NULL DEFAULT 1,
            atualizado_em TEXT NOT NULL,
            status_sincronizacao TEXT NOT NULL DEFAULT 'sincronizado' CHECK (status_sincronizacao IN ('sincronizado', 'pendente'))
        );
`,
    `
        CREATE UNIQUE INDEX IF NOT EXISTS idx_comandas_abertas
            ON comanda(numero)
            WHERE status = 'aberta'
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
    db.executeSql('SELECT * FROM comanda WHERE status  = ? ORDER BY numero', ['aberta'], function (resultado) {
        var comandas = [];

        for (var i = 0; i < resultado.rows.length; i++) {
            comandas.push(resultado.rows.item(i));
        }

        aoReceber(comandas);
    }, erroBanco);
}

function erroBanco(erro) {
    console.error(`Erro encontrando no banco: ${erro.message}`);
}