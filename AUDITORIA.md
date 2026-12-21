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


## Complemento da revisão — estado das compilações

- Commit revisado: `f83c3789dee9086412bece9351954b54fba72f11`.
- Android run #11 (`50719677687`): em execução no momento desta consulta. A compilação da interface, criação do projeto Android, permissões GPS e sincronização nativa passaram; a geração do APK ainda não havia terminado.
- iOS run #8 (`50719677632`): em execução no momento desta consulta. A interface, criação do projeto iOS, sincronização nativa e configuração da permissão GPS passaram; a compilação para simulador ainda não havia terminado.
- APK publicado disponível: `android-v9`, gerado por commit anterior (`4a0b68ec`), portanto não inclui a última melhoria do timeout/validação do clima.
- O workflow iOS gera `App.app` para simulador com assinatura desativada (`CODE_SIGNING_ALLOWED=NO`). Isso não é um IPA instalável em iPhone físico.
- `package.json` oferece somente `dev`, `build`, `preview` e `cap:sync`; não há scripts automatizados de testes unitários, integração, lint ou análise estática dedicados.

## Conclusão de QA

As Actions comprovam compilação, não comprovam funcionamento real de GPS, permissões, rotas, áudio, offline ou assistente em dispositivos físicos. Os testes funcionais desses recursos continuam pendentes. O backend Floot associado ao projeto ainda consta como não publicado; por isso, a Guia Liman não está conectada no APK independente. A publicação do backend e a configuração segura de `VITE_TRAVEL_ASSISTANT_URL` continuam necessárias.
