// Persistência remota: API REST do Cloud Firestore. Cada sessão encerrada vira um
// documento em `sessoes/{id da sessão}`, com as comandas e itens dentro dele.
var remoto = (function () {
    var TEMPO_LIMITE_MS = 15000;
    var envioEmAndamento = null;
    var ultimaTentativa = null; // { em, enviadas, falhas, erro } da última execução

    // ---------- Conversão para o formato do Firestore ----------

    function codificar(valor) {
        if (valor === null || valor === undefined) {
            return { nullValue: null };
        }
        if (Array.isArray(valor)) {
            return { arrayValue: { values: valor.map(codificar) } };
        }
        if (typeof valor === 'object') {
            return { mapValue: { fields: codificarCampos(valor) } };
        }
        if (typeof valor === 'number') {
            return Number.isInteger(valor) ? { integerValue: String(valor) } : { doubleValue: valor };
        }
        if (typeof valor === 'boolean') {
            return { booleanValue: valor };
        }
        return { stringValue: String(valor) };
    }

    function codificarCampos(objeto) {
        var campos = {};
        Object.keys(objeto).forEach(function (chave) {
            campos[chave] = codificar(objeto[chave]);
        });
        return campos;
    }

    function decodificar(valor) {
        if ('integerValue' in valor) {
            return Number(valor.integerValue);
        }
        if ('doubleValue' in valor) {
            return valor.doubleValue;
        }
        if ('booleanValue' in valor) {
            return valor.booleanValue;
        }
        if ('arrayValue' in valor) {
            return (valor.arrayValue.values || []).map(decodificar);
        }
        if ('mapValue' in valor) {
            return decodificarCampos(valor.mapValue.fields || {});
        }
        return 'stringValue' in valor ? valor.stringValue : null;
    }

    function decodificarCampos(campos) {
        var objeto = {};
        Object.keys(campos).forEach(function (chave) {
            objeto[chave] = decodificar(campos[chave]);
        });
        return objeto;
    }

    // ---------- Requisições ----------

    function requisitar(caminho, parametros, opcoes) {
        if (!CONFIG_FIREBASE.projectId || !CONFIG_FIREBASE.apiKey) {
            return Promise.reject(new Error('Firestore não configurado.'));
        }

        var url = 'https://firestore.googleapis.com/v1/projects/' + encodeURIComponent(CONFIG_FIREBASE.projectId) +
            '/databases/(default)/documents/' + caminho +
            '?key=' + encodeURIComponent(CONFIG_FIREBASE.apiKey) + (parametros || '');

        var controle = new AbortController();
        var limite = setTimeout(function () { controle.abort(); }, TEMPO_LIMITE_MS);
        opcoes = Object.assign({ signal: controle.signal }, opcoes);

        return fetch(url, opcoes).then(function (resposta) {
            if (!resposta.ok) {
                throw new Error('O Firestore recusou a operação (HTTP ' + resposta.status + ').');
            }
            return resposta.json();
        }).finally(function () {
            clearTimeout(limite);
        });
    }

    // ---------- Envio ----------

    function montarDocumento(detalhe, instalacao) {
        var resumo = detalhe.resumo;
        return {
            instalacao_id: instalacao,
            aberta_em: detalhe.sessao.aberta_em,
            encerrada_em: detalhe.sessao.encerrada_em,
            clientes_atendidos: resumo.clientes_atendidos,
            comandas_pagas: resumo.comandas_pagas,
            total_recebido_centavos: resumo.total_recebido_centavos,
            comandas: detalhe.comandas.map(function (c) {
                return {
                    id: c.id,
                    mesa: c.mesa,
                    pessoas: c.pessoas,
                    total_centavos: c.total_centavos,
                    aberta_em: c.aberta_em,
                    paga_em: c.paga_em,
                    forma_pagamento: c.forma_pagamento,
                    nota_numero: c.nota_numero,
                    nota_data: c.nota_data,
                    itens: c.itens.map(function (i) {
                        return {
                            id: i.id,
                            nome: i.nome,
                            preco_centavos: i.preco_centavos,
                            quantidade: i.quantidade
                        };
                    })
                };
            })
        };
    }

    // PATCH no ID da sessão cria ou sobrescreve: reenviar nunca duplica. Como a
    // sessão inteira é um documento só, não existe gravação pela metade.
    function enviarSessao(sessaoId, instalacao) {
        return banco.detalharSessao(sessaoId).then(function (detalhe) {
            return requisitar('sessoes/' + sessaoId, '', {
                method: 'PATCH',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ fields: codificarCampos(montarDocumento(detalhe, instalacao)) })
            });
        }).then(function () {
            return banco.marcarEnviada(sessaoId);
        });
    }

    function executarEnvio() {
        var resultado = { enviadas: 0, falhas: 0, erro: null };

        return Promise.all([banco.instalacaoId(), banco.listarPendentes()]).then(function (dados) {
            var instalacao = dados[0];
            // Uma de cada vez; uma falha não interrompe as demais.
            return dados[1].reduce(function (anterior, sessao) {
                return anterior.then(function () {
                    return enviarSessao(sessao.id, instalacao).then(function () {
                        resultado.enviadas++;
                    }, function (erro) {
                        resultado.falhas++;
                        resultado.erro = erro.message;
                    });
                });
            }, Promise.resolve());
        }, function (erro) {
            resultado.falhas++;
            resultado.erro = erro.message;
        }).then(function () {
            ultimaTentativa = { em: new Date().toISOString(), enviadas: resultado.enviadas, falhas: resultado.falhas, erro: resultado.erro };
            if (typeof document !== 'undefined') {
                document.dispatchEvent(new CustomEvent('envio-concluido'));
            }
            return resultado;
        });
    }

    // Resolve com { enviadas, falhas, erro }. Chamadas durante um envio em andamento
    // recebem o mesmo resultado, sem iniciar outro.
    function enviarPendentes() {
        if (!envioEmAndamento) {
            envioEmAndamento = executarEnvio().finally(function () {
                envioEmAndamento = null;
            });
        }
        return envioEmAndamento;
    }

    // ---------- Consulta ----------

    // As 50 sessões mais recentes lidas do Firestore.
    function listarSessoes() {
        return requisitar('sessoes', '&pageSize=50&orderBy=' + encodeURIComponent('aberta_em desc')).then(function (corpo) {
            return (corpo.documents || []).map(function (documento) {
                var sessao = decodificarCampos(documento.fields || {});
                sessao.id = documento.name.split('/').pop();
                return sessao;
            });
        });
    }

    return {
        enviarPendentes: enviarPendentes,
        ultimaTentativa: function () { return ultimaTentativa; },
        listarSessoes: listarSessoes
    };
})();
