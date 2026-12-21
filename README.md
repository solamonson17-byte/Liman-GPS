# Liman Travel AI

Aplicativo familiar de viagens em português do Brasil. Este repositório contém o protótipo e a configuração inicial para gerar um pacote Android com Capacitor.

## Gerar o APK Android

1. Abra a aba **Actions** deste repositório.
2. Selecione **Build Liman Travel AI Android APK**.
3. Clique em **Run workflow** e confirme.
4. Quando terminar, abra a execução concluída:
   - baixe **Liman-Travel-AI-Android-APK** em Artifacts; ou
   - abra **Releases** e baixe `app-debug.apk`.

Também há compilação automática quando arquivos do aplicativo são enviados para a branch `main`.

Este é um APK de depuração para testes, não uma versão publicada na Play Store. O Android pode mostrar um aviso ao instalar um APK baixado fora da loja.

## iPhone

O projeto ainda precisa de uma compilação iOS assinada. Para instalar em um iPhone físico ou distribuir pelo TestFlight, é necessário configurar uma conta Apple Developer, certificado de distribuição e perfil de provisionamento. Um arquivo iOS sem assinatura não é instalável no iPhone.

## Limitações atuais do protótipo

- Rotas e busca usam serviços públicos online; não há tráfego ao vivo garantido.
- Salvar um roteiro no aparelho não equivale a baixar mapas offline.
- Clima é consultado no Open-Meteo; não substitui alertas oficiais.
- A assistente turística depende do endpoint hospedado no ambiente original e pode não responder quando executada como APK independente.
- Não use este protótipo como único instrumento de navegação durante uma viagem.

## Tecnologias

React, Vite, Leaflet, React Leaflet e Capacitor.