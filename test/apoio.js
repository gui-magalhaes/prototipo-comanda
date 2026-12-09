// Carrega os scripts de www/js no Node, sem Cordova. O plugin SQLite é
// substituído pelo SQLite do próprio Node, então o SQL do app roda de verdade.
const fs = require('node:fs');
const path = require('node:path');
const { DatabaseSync } = require('node:sqlite');

// Os arquivos do app declaram uma variável global; aqui ela vira o retorno de uma
// função, e as globais do navegador de que ele depende entram como argumentos.
function carregar(arquivo, nome, globais) {
    const codigo = fs.readFileSync(path.join(__dirname, '..', 'www', 'js', arquivo), 'utf8');
    return new Function(...Object.keys(globais), codigo + '\nreturn ' + nome + ';')(...Object.values(globais));
}

// Imita a parte do cordova-sqlite-storage que o db.js usa: os comandos de uma
// transação entram numa fila, e qualquer erro desfaz todos eles.
function pluginSqliteFalso() {
    const sqlite = new DatabaseSync(':memory:');

    function executar(sql, parametros) {
        const linhas = sqlite.prepare(sql).all(...(parametros || []));
        return { rows: { length: linhas.length, item: (i) => linhas[i] } };
    }

    const db = {
        executeSql(sql, parametros, sucesso, falha) {
            let resultado;
            try {
                resultado = executar(sql, parametros);
            } catch (erro) {
                falha(erro);
                return;
            }
            sucesso(resultado);
        },
        transaction(fn, falha, sucesso) {
            const fila = [];
            const tx = {
                executeSql(sql, parametros, callback) {
                    fila.push({ sql, parametros, callback });
                }
            };
            sqlite.exec('BEGIN');
            try {
                fn(tx);
                while (fila.length) {
                    const comando = fila.shift();
                    const resultado = executar(comando.sql, comando.parametros);
                    if (comando.callback) {
                        comando.callback(tx, resultado);
                    }
                }
                sqlite.exec('COMMIT');
            } catch (erro) {
                sqlite.exec('ROLLBACK');
                falha(erro);
                return;
            }
            sucesso();
        }
    };

    return { openDatabase: () => db };
}

// Um banco vazio, em memória, já inicializado.
async function novoBanco() {
    const banco = carregar('db.js', 'banco', { window: { sqlitePlugin: pluginSqliteFalso() } });
    await banco.abrir();
    return banco;
}

module.exports = { carregar, novoBanco, pluginSqliteFalso };
