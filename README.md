# Comandaê

Trabalho final de Computação Móvel — aplicativo de comandas.
Comandaê é um aplicativo de comandas, desenvolvido em Apache Cordova para a matéria de Computação Móvel (Tópicos Especiais em Redes de Computadores I), ministrada pelo professor Jivago Medeiros, no curso de Sistemas de Informação da Universidade Federal de Mato Grosso.

Caso não esteja vendo isso no GitHub, você pode acessar a página do repositório e ver todos os commits e versões [clicando aqui.](https://github.com/gui-magalhaes/prototipo-comanda)

## Como gerar o APK

Ferramentas usadas na última compilação (ver [docs/VALIDACAO.md](docs/VALIDACAO.md)): Node 24, Cordova CLI 13.0.0, `cordova-android` 15.1, JDK 21, Android SDK com plataforma 36 e build-tools 36.0.0 (`ANDROID_HOME` apontando para o SDK).

```bash
npm install
# 1. Configure o Firestore (ver docs/BANCO.md): preencha projectId e apiKey em www/js/config-firebase.js
# 2. (apenas na primeira vez, ou se platforms/ não existir)
npx cordova platform add android
npx cordova prepare android
# 3. Compile
npx cordova build android
```

O APK sai em `platforms/android/app/build/outputs/apk/debug/app-debug.apk` (assinado com a chave de debug, suficiente para instalar e demonstrar).

Para instalar no aparelho (com a depuração USB ligada) e abrir o app:

```bash
adb install -r platforms/android/app/build/outputs/apk/debug/app-debug.apk
# ou, compilando e instalando de uma vez:
npx cordova run android
```

Também é possível copiar o APK para o celular e abri-lo (permitir "instalar apps desconhecidos"). O app funciona sem internet; só o envio ao Firestore precisa dela.

Os testes automatizados rodam com `npm test` (Node 24, sem dependências extras).

## Documentação

- [Design system: tema, componentes e padrões de interface](docs/DESIGN_SYSTEM.md)
- [Banco de dados: tabelas, funções e configuração do Firestore](docs/BANCO.md)
- [Validação no Android: o que foi e o que não foi verificado](docs/VALIDACAO.md)

## Desenvolvido por Cuiudos
- 202511316007 - Arthur Simõis Gomes
- 202511316029 - João Arthur Gervásio Lima
- 202511316037 - Marcus Paulo Pinheiro de Arruda
- 202511316025 - Guilherme Magalhães Moraes de Souza
- 202511316011 - Cauã Rodrigo de Almeida Rosa
