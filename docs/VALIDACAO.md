# Validação no Android (issue #14)

Registro do que foi **de fato verificado** e do que **ainda precisa ser validado num aparelho**. Itens sem evidência estão marcados como pendentes, não como aprovados.

## Ambiente da compilação

| Item | Versão |
| --- | --- |
| Node | 24.22.3 |
| Cordova CLI | 13.0.0 |
| cordova-android | 15.1 (minSdk 24, targetSdk 36) |
| JDK | 21.0.9 |
| Android SDK | plataforma 36, build-tools 36.0.0 |
| Gradle | 8.14.2 (baixado pelo Cordova) |

## Verificado (por Claude, em 10/12/2026, sem aparelho)

- `npm test`: suíte automatizada passando.
- `npx cordova build android`: **BUILD SUCCESSFUL** em cerca de 20 s, gerando `app-debug.apk` (~9,5 MB).
- O APK contém os `www/js` atuais (tela Aparelho, notificações, impressão e remoto).
- Os cinco plugins estão instalados e compilam: Device 3.0.0, Network Information 3.1.0, Local Notification 1.2.3, Printer (`cordova-plugin-printer-androidx` 0.9.0; o `plugin.xml` ainda informa 0.8.0) e SQLite Storage 7.0.0.
- O manifesto do APK declara `INTERNET`, `ACCESS_NETWORK_STATE` e `POST_NOTIFICATIONS`.

## Não verificado (exige aparelho ou emulador Android)

Nenhum aparelho estava conectado (`adb devices` vazio). **Nada abaixo foi executado**:

- [ ] Instalar e abrir o APK; navegação pelas quatro telas e aparência conforme o design system.
- [ ] Fluxo: abrir sessão → abrir comanda → lançar itens → pedir a conta → retomar → pedir de novo → pagar → encerrar sessão.
- [ ] Persistência: fechar e reabrir o app com sessão, comandas e itens (SQLite real do plugin).
- [ ] Notificação "Mesa N aguardando pagamento": permissão no Android 13+, toque com o app aberto, em segundo plano e fechado.
- [ ] Impressão/PDF da comanda e do resumo pelo diálogo nativo.
- [ ] Tela Aparelho: dados do Device, estado da rede e mudança online/offline.
- [ ] Envio ao Firestore com internet; envio sem internet ficando pendente; reenvio sem duplicar; listagem remota.
- [ ] Regras do Firestore publicadas conforme [BANCO.md](BANCO.md).
- [ ] Vídeo narrado e APK final entregue.

## Achados

1. **`config-firebase.js` vazio no repositório.** Quem compilar sem preencher `projectId` e `apiKey` gera um APK que não envia nada ("Firestore não configurado."). O APK testado foi compilado com a configuração local de quem desenvolve. Antes da entrega, conferir que o APK final foi gerado com a configuração preenchida.
2. **APK de debug.** É assinado com a chave de debug do Cordova. Serve para instalar e demonstrar; não serve para publicar em loja.
3. **Printer.** O pacote `cordova-plugin-printer-androidx@0.9.0` compila, mas o comportamento do diálogo de impressão e do callback de cancelamento só pode ser confirmado no aparelho.
4. **Cardápio.** A issue #4 (CRUD) foi reduzida para lista fixa e somente leitura (ver AGENTS.md); o critério "CRUD permanece após reabrir" deve ser lido como "comandas e itens permanecem".
5. **Issue #15** (aplicar o design system em todas as telas) continua aberta; a aderência visual ainda precisa de revisão no aparelho.

## Próximos passos para fechar a issue #14

1. Instalar o APK num aparelho e percorrer a lista "Não verificado", marcando cada item com a data e o aparelho usado.
2. Registrar aqui qualquer falha encontrada.
3. Gerar o APK final com o Firestore configurado e gravar o vídeo.
