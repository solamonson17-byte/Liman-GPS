# Auditoria técnica — Liman Travel AI

Data da revisão: 21/12/2026

## Alteração aplicada nesta revisão

- A consulta do clima agora tem timeout de 12 segundos.
- A resposta do Open-Meteo é validada antes de atualizar a interface, evitando tentar mostrar dados ausentes ou inválidos.
- Erros HTTP agora informam o código de resposta.

## Verificações de compilação já concluídas

Antes desta alteração:
- Android: GitHub Actions concluída com sucesso (run 50719266800).
- iOS Simulator: GitHub Actions concluída com sucesso (run 50719262388).

Esses resultados confirmam a compilação do APK Android de depuração e do aplicativo para simulador iOS. Não confirmam testes em aparelhos físicos.

## Estado funcional verificado por revisão estática

- Mapa: Leaflet com tiles OpenStreetMap; requer internet para carregar o mapa-base.
- Busca de cidades: Photon com fallback para Open-Meteo Geocoding.
- Busca de locais: Photon com fallback para Nominatim.
- Rotas: OSRM com fallback para servidor de roteamento OpenStreetMap.
- GPS: integração Capacitor Geolocation e alternativa do navegador.
- Clima: Open-Meteo, agora com timeout e validação de resposta.
- Guia Liman: endpoint Floot no backend; o app nativo precisa receber uma URL pública segura por configuração de build para alcançar esse backend.

## Pendências — não declarar como concluídas

1. **Servidor da Guia Liman:** configurar e publicar o backend e definir `VITE_TRAVEL_ASSISTANT_URL` no build mobile. Não inserir chaves privadas no aplicativo.
2. **Navegação curva a curva:** a versão atual calcula e desenha rotas, mas ainda não implementa orientação contínua por voz, próxima conversão, distância até a conversão ou recálculo automático.
3. **Mapas offline:** salvar a geometria do roteiro não baixa tiles nem dados cartográficos. É necessário implementar armazenamento offline de regiões e respeitar as licenças/limites do provedor.
4. **Trânsito, obras, bloqueios e buracos:** não há provedor de dados ao vivo conectado. Não mostrar alertas inventados nem interpretar ausência de alertas como via livre.
5. **iPhone físico:** a compilação atual é para simulador. Distribuição em aparelho/TestFlight exige assinatura e provisionamento Apple.
6. **Teste em aparelhos reais:** GPS, permissões, rede móvel, geocodificação, rotas e comportamento em segundo plano precisam ser validados em Android e iPhone físicos.

## Próxima validação automática

A alteração de clima foi enviada à branch `main`. Os workflows Android e iOS são acionados por mudanças em `pages/**`; verificar os resultados mais recentes na aba Actions antes de distribuir uma nova versão.

## Segurança e confiabilidade

- Não colocar tokens, senhas ou chaves privadas no código do aplicativo.
- Serviços públicos de mapas/roteamento podem ter limites, indisponibilidade e políticas de uso.
- Dados de clima não substituem alertas oficiais ou informações das autoridades rodoviárias.
- Esta versão deve ser tratada como protótipo de viagem até concluir as pendências e os testes em aparelhos reais.
