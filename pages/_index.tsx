import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Geolocation } from '@capacitor/geolocation';
import { Capacitor } from '@capacitor/core';
import { TextToSpeech } from '@capacitor-community/text-to-speech';
import { MapPin, Navigation, Search, Menu, Layers, CloudLightning, Construction, AlertTriangle, Compass, MessageCircle, Download, Clock3, Route, Sparkles, ChevronRight, ArrowLeftRight, LocateFixed, ShieldCheck, X, Send, Bookmark, CarFront, Mountain, Hotel, Fuel, Maximize2, Minimize2, Mic } from 'lucide-react';
import styles from './_index.module.css';
import WorldMap from '../components/WorldMap';
import { postTravelAssistant } from '../endpoints/travel-assistant_POST.schema';


async function speakNavigation(message: string) {
  if (!message.trim()) return;

  // Prioriza o mecanismo nativo do Android. Não escolhe índice de voz:
  // a lista do Android pode mudar entre aparelhos e versões do mecanismo TTS.
  if (Capacitor.isNativePlatform()) {
    try {
      await TextToSpeech.stop().catch(() => {});
      const languageOptions = ['pt-BR', 'pt-PT', 'pt'];
      let language = 'pt-BR';
      for (const candidate of languageOptions) {
        try {
          const result = await TextToSpeech.isLanguageSupported({ lang: candidate });
          if (result.supported) { language = candidate; break; }
        } catch { /* tenta a próxima variante */ }
      }
      await TextToSpeech.speak({
        text: message,
        lang: language,
        rate: 0.95,
        pitch: 1.05,
        volume: 1,
        queueStrategy: 0
      });
      return;
    } catch (error) {
      console.warn('A voz nativa não iniciou; tentando a voz do navegador.', error);
    }
  }

  if (typeof window === 'undefined' || !('speechSynthesis' in window)) return;
  const synth = window.speechSynthesis;
  const voices = synth.getVoices();
  const utterance = new SpeechSynthesisUtterance(message);
  utterance.lang = 'pt-BR';
  utterance.pitch = 1.05;
  utterance.rate = 0.95;
  utterance.volume = 1;
  utterance.voice = voices.find(voice => /^pt[-_]BR$/i.test(voice.lang)) || null;
  try {
    synth.cancel();
    synth.speak(utterance);
    window.setTimeout(() => { if (synth.paused) synth.resume(); }, 250);
  } catch (error) {
    console.warn('Não foi possível reproduzir a instrução de voz.', error);
  }
}

export default function HomePage() {
  const [tab, setTab] = useState('mapa');
  const [selectedRoute, setSelectedRoute] = useState('');
  const [routeOptions, setRouteOptions] = useState<any[]>([]);
  const [mapOrigin, setMapOrigin] = useState<any>(null);
  const [mapDestination, setMapDestination] = useState<any>(null);
  const [routeLoading, setRouteLoading] = useState(false);
  const [routeError, setRouteError] = useState('');
  const [navigationStarted, setNavigationStarted] = useState(false);
  const [mapFullscreen, setMapFullscreen] = useState(false);
  const [currentStepIndex, setCurrentStepIndex] = useState(0);
  const [lastAnnouncedStep, setLastAnnouncedStep] = useState(-1);
  const [navPosition, setNavPosition] = useState<{ latitude: number; longitude: number } | null>(null);
  const [navHeading, setNavHeading] = useState(0);
  const previousNavPosition = useRef<{ latitude: number; longitude: number } | null>(null);
  const previousManeuverDistance = useRef<{ index: number; distance: number } | null>(null);
  const routeProgressRef = useRef<{ routeId: string; index: number } | null>(null);
  const [networkOnline, setNetworkOnline] = useState(typeof navigator === 'undefined' ? true : navigator.onLine);
  const [weather, setWeather] = useState<any>(null);
  const [weatherStatus, setWeatherStatus] = useState('');
  const [places, setPlaces] = useState<any[]>([]);
  const [placesStatus, setPlacesStatus] = useState('');
  const [offline, setOffline] = useState(false);
  const [origin, setOrigin] = useState('Sant’Ana do Livramento');
  const [destination, setDestination] = useState('Gramado, RS');
  const [destinationAddress, setDestinationAddress] = useState('');
  const [destinationNeighborhood, setDestinationNeighborhood] = useState('');
  const [destinationCity, setDestinationCity] = useState('');
  const [destinationSearch, setDestinationSearch] = useState('');
  const [destinationResults, setDestinationResults] = useState<any[]>([]);
  const [destinationSearchStatus, setDestinationSearchStatus] = useState('');
  const [selectedPlace, setSelectedPlace] = useState<any>(null);
  const [showRoutes, setShowRoutes] = useState(true);
  const [chatOpen, setChatOpen] = useState(false);
  const [question, setQuestion] = useState('');
  const [aiLoading, setAiLoading] = useState(false);
  const [messages, setMessages] = useState([{ from: 'ai', text: 'Olá! Sou sua guia de viagem. Posso ajudar com destinos, atrações e planejamento do roteiro. Os dados desta demonstração ainda não são informações ao vivo.' }]);
  const [saved, setSaved] = useState(false);
  const [locationStatus, setLocationStatus] = useState('Toque em “Minha localização” para permitir o acesso ao GPS.');
  const [coordinates, setCoordinates] = useState<{ latitude: number; longitude: number; accuracy: number } | null>(null);
  const chosen = useMemo(() => routeOptions.find(r => r.id === selectedRoute) || routeOptions[0] || null, [routeOptions, selectedRoute]);
  const currentStep = chosen?.steps?.[Math.min(currentStepIndex, Math.max(0, (chosen.steps?.length || 1) - 1))] || null;
  const navigationDistance = currentStep?.location && navPosition
    ? distanceMeters(navPosition.latitude, navPosition.longitude, currentStep.location[1], currentStep.location[0])
    : (currentStep?.distance || 0);

  useEffect(() => {
    if (!navigationStarted || !navigator.geolocation) return;
    const watchId = navigator.geolocation.watchPosition(position => {
      const { latitude, longitude, heading, speed, accuracy } = position.coords;
      const nextPosition = { latitude, longitude };
      const previous = previousNavPosition.current;
      setNavPosition(nextPosition);
      setCoordinates({ latitude, longitude, accuracy: accuracy || 0 });
      try {
        localStorage.setItem('liman-travel-live-location', JSON.stringify({
          latitude, longitude, accuracy: accuracy || 0, updatedAt: new Date().toISOString()
        }));
      } catch { /* armazenamento local pode estar indisponível */ }

      // Mantém a câmera estável quando o veículo está parado ou o GPS oscila.
      // Só atualiza a direção quando há deslocamento real e uma leitura confiável.
      const movedMeters = previous
        ? distanceMeters(previous.latitude, previous.longitude, latitude, longitude)
        : 0;
      const moving = (speed !== null && speed > 1.4) || movedMeters > 5;
      const reliableGpsHeading = Number.isFinite(heading) && heading !== null
        && speed !== null && speed > 1.4 && (accuracy || 999) < 35;
      if (moving && previous && movedMeters > 4) {
        const measuredHeading = reliableGpsHeading
          ? heading as number
          : calculateBearing(previous.latitude, previous.longitude, latitude, longitude);
        setNavHeading(current => {
          const delta = ((measuredHeading - current + 540) % 360) - 180;
          return (current + Math.max(-12, Math.min(12, delta * 0.28)) + 360) % 360;
        });
      }
      if (movedMeters > 2) previousNavPosition.current = nextPosition;

      const destinationPoint = mapDestination;
      if (destinationPoint && distanceMeters(latitude, longitude, destinationPoint.lat, destinationPoint.lon) < 45) {
        if (lastAnnouncedStep !== -2) {
          setLastAnnouncedStep(-2);
          void speakNavigation('Você chegou ao destino. Parabéns!');
        }
        setNavigationStarted(false);
        return;
      }

      const route = chosen;
      const steps = route?.steps || [];
      const routeCoordinates: [number, number][] = route?.geometry?.coordinates || [];
      if (!steps.length || !routeCoordinates.length) return;

      // Acompanha o avanço ao longo da linha da rota, em vez de concluir que
      // uma curva foi ultrapassada só porque o GPS se afastou alguns metros.
      const previousProgress = routeProgressRef.current?.routeId === route.id
        ? routeProgressRef.current.index
        : null;
      const searchStart = previousProgress === null ? 0 : Math.max(0, previousProgress - 8);
      const searchEnd = previousProgress === null
        ? routeCoordinates.length
        : Math.min(routeCoordinates.length, previousProgress + 500);
      let nearestIndex = previousProgress ?? 0;
      let nearestDistance = Number.POSITIVE_INFINITY;
      for (let i = searchStart; i < searchEnd; i++) {
        const [lon, lat] = routeCoordinates[i];
        const distance = distanceMeters(latitude, longitude, lat, lon);
        if (distance < nearestDistance) {
          nearestDistance = distance;
          nearestIndex = i;
        }
      }
      const acceptableDistance = Math.max(65, Math.min(110, (accuracy || 0) * 1.5));
      if (nearestDistance <= acceptableDistance) {
        routeProgressRef.current = {
          routeId: route.id,
          index: Math.max(previousProgress ?? 0, nearestIndex)
        };
      }
      const progressIndex = routeProgressRef.current?.routeId === route.id
        ? routeProgressRef.current.index
        : -1;

      let nextIndex = currentStepIndex + 1;
      let latestPassedIndex = currentStepIndex;
      while (nextIndex < steps.length) {
        const maneuver = steps[nextIndex];
        const maneuverIndex = maneuver.routeIndex;
        if (typeof maneuverIndex !== 'number' || progressIndex < maneuverIndex - 2) break;

        // Se o ponto da manobra já ficou para trás na rota, pula a instrução
        // antiga sem anunciá-la como se o usuário ainda estivesse chegando.
        const hasPassed = progressIndex > maneuverIndex + 4;
        const distance = maneuver.location
          ? distanceMeters(latitude, longitude, maneuver.location[1], maneuver.location[0])
          : Number.POSITIVE_INFINITY;
        if (!hasPassed && distance < 85 && lastAnnouncedStep !== nextIndex) {
          setLastAnnouncedStep(nextIndex);
          void speakNavigation(`Agora, ${(maneuver.instruction || 'siga pela rota').toLowerCase()}.`);
        }
        latestPassedIndex = nextIndex;
        nextIndex++;
      }
      if (latestPassedIndex > currentStepIndex) {
        setCurrentStepIndex(latestPassedIndex);
        previousManeuverDistance.current = null;
        return;
      }

      const upcoming = steps[nextIndex];
      if (upcoming?.location && progressIndex >= 0 && lastAnnouncedStep !== nextIndex) {
        const distance = distanceMeters(latitude, longitude, upcoming.location[1], upcoming.location[0]);
        if (distance < 600) {
          setLastAnnouncedStep(nextIndex);
          void speakNavigation(`Em ${Math.max(20, Math.round(distance / 10) * 10)} metros, ${(upcoming.instruction || 'siga pela rota').toLowerCase()}.`);
        }
      }
    }, () => {}, { enableHighAccuracy: true, maximumAge: 2000, timeout: 15000 });
    return () => navigator.geolocation.clearWatch(watchId);
  }, [navigationStarted, chosen, currentStepIndex, lastAnnouncedStep, mapDestination]);

  useEffect(() => {
    const updateNetwork = () => setNetworkOnline(navigator.onLine);
    window.addEventListener('online', updateNetwork);
    window.addEventListener('offline', updateNetwork);
    return () => {
      window.removeEventListener('online', updateNetwork);
      window.removeEventListener('offline', updateNetwork);
    };
  }, []);

  useEffect(() => {
    try {
      const raw = localStorage.getItem('liman-travel-saved-trip');
      if (!raw) return;
      const trip = JSON.parse(raw);
      if (trip?.route?.geometry && trip?.mapOrigin && trip?.mapDestination) {
        setOrigin(trip.origin || '');
        setDestination(trip.destination || '');
        setMapOrigin(trip.mapOrigin);
        setMapDestination(trip.mapDestination);
        setRouteOptions([trip.route]);
        setSelectedRoute(trip.route.id);
        setOffline(true);
        setLocationStatus('Roteiro salvo carregado. Sem internet, a linha e os dados salvos ficam disponíveis; os mapas-base ainda precisam de conexão.');
      }
    } catch { /* ignora dados locais inválidos */ }
  }, []);

  async function locateMe() {
    setLocationStatus('Solicitando permissão de localização…');
    try {
      if (Capacitor.isNativePlatform()) {
        let permissions = await Geolocation.checkPermissions();
        if (permissions.location !== 'granted' && permissions.coarseLocation !== 'granted') {
          permissions = await Geolocation.requestPermissions();
        }
        if (permissions.location !== 'granted' && permissions.coarseLocation !== 'granted') {
          throw new Error('Permissão negada. Abra as configurações do celular e permita a localização para o Liman Travel AI.');
        }
        const position = await Geolocation.getCurrentPosition({ enableHighAccuracy: true, timeout: 25000 });
        const { latitude, longitude, accuracy } = position.coords;
        setCoordinates({ latitude, longitude, accuracy: accuracy || 0 });
        setMapOrigin({ lat: latitude, lon: longitude, label: 'Minha localização atual' });
        setOrigin('Minha localização atual');
        setLocationStatus(`GPS localizado · precisão aproximada de ${Math.round(accuracy || 0)} m.`);
        return;
      }
      if (!navigator.geolocation) throw new Error('Este aparelho ou navegador não disponibilizou o GPS.');
      navigator.geolocation.getCurrentPosition(
        position => {
          const { latitude, longitude, accuracy } = position.coords;
          setCoordinates({ latitude, longitude, accuracy });
          setMapOrigin({ lat: latitude, lon: longitude, label: 'Minha localização atual' });
          setOrigin('Minha localização atual');
          setLocationStatus(`GPS localizado · precisão aproximada de ${Math.round(accuracy)} m.`);
        },
        error => setLocationStatus(error.code === 1
          ? 'Permissão negada. Ative a localização nas configurações do celular para usar o GPS.'
          : error.code === 2
            ? 'Não foi possível encontrar a posição. Verifique se o GPS está ligado.'
            : 'A localização demorou demais. Tente novamente em um local com melhor sinal.'),
        { enableHighAccuracy: true, timeout: 25000, maximumAge: 10000 }
      );
    } catch (error: any) {
      setLocationStatus(error?.message || 'Não foi possível acessar o GPS. Confira as permissões do aplicativo.');
    }
  }

  async function geocodePlace(query: string) {
    let lastError = '';
    try {
      const response = await fetch(`https://photon.komoot.io/api/?q=${encodeURIComponent(query)}&limit=1&lang=pt`, { signal: AbortSignal.timeout(12000) });
      if (response.ok) {
        const data = await response.json();
        const feature = data.features?.[0];
        if (feature?.geometry?.coordinates) {
          const [lon, lat] = feature.geometry.coordinates;
          return { lat, lon, label: feature.properties?.name || query };
        }
        lastError = 'O primeiro serviço não encontrou esse local.';
      } else lastError = `Photon respondeu HTTP ${response.status}.`;
    } catch { lastError = 'Photon não respondeu.'; }
    try {
      const response = await fetch(`https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(query)}&count=1&language=pt&format=json`, { signal: AbortSignal.timeout(12000) });
      if (response.ok) {
        const data = await response.json();
        const place = data.results?.[0];
        if (place && Number.isFinite(place.latitude) && Number.isFinite(place.longitude)) {
          return { lat: place.latitude, lon: place.longitude, label: [place.name, place.admin1, place.country].filter(Boolean).join(', ') };
        }
      }
    } catch { /* tenta informar o erro abaixo */ }
    try {
      const response = await fetch(`https://nominatim.openstreetmap.org/search?format=jsonv2&limit=1&addressdetails=1&q=${encodeURIComponent(query)}`, { signal: AbortSignal.timeout(12000), headers: { 'Accept-Language': 'pt-BR' } });
      if (response.ok) {
        const results = await response.json();
        const place = results?.[0];
        if (place && Number.isFinite(Number(place.lat)) && Number.isFinite(Number(place.lon))) {
          return { lat: Number(place.lat), lon: Number(place.lon), label: place.name || place.display_name || query };
        }
      }
    } catch { /* tenta informar o erro abaixo */ }
    throw new Error(`Não consegui localizar “${query}”. Tente incluir bairro, cidade, estado ou país. ${lastError}`);
  }

  async function searchWorldPlaces() {
    const query = destinationSearch.trim();
    if (!query) {
      setDestinationSearchStatus('Digite o nome de uma avenida, rua, endereço ou lugar.');
      setDestinationResults([]);
      return;
    }
    setDestinationSearchStatus('Pesquisando lugares no mundo todo…');
    setDestinationResults([]);

    // Photon é a busca principal; se responder com erro (inclusive HTTP 400),
    // tenta Nominatim em vez de interromper a pesquisa.
    let results: any[] = [];
    let photonMessage = '';
    try {
      const response = await fetch(`https://photon.komoot.io/api/?q=${encodeURIComponent(query)}&limit=10`, { signal: AbortSignal.timeout(15000) });
      if (!response.ok) {
        photonMessage = `Photon respondeu HTTP ${response.status}; tentando outro serviço…`;
      } else {
        const data = await response.json();
        results = (data.features || []).map((feature: any, index: number) => {
          const [lon, lat] = feature.geometry?.coordinates || [];
          const p = feature.properties || {};
          const street = p.street || p.name;
          return {
            id: String(p.osm_id || index),
            lat, lon,
            name: p.name || p.street || p.locality || query,
            address: [street, p.housenumber, p.district || p.suburb, p.city || p.locality, p.state, p.country].filter(Boolean).join(', '),
            label: [p.name || p.street || p.locality || query, p.district || p.suburb, p.city || p.locality, p.state, p.country].filter(Boolean).join(', '),
            type: p.osm_value || p.type || 'Lugar'
          };
        }).filter((item: any) => Number.isFinite(item.lat) && Number.isFinite(item.lon));
      }
    } catch {
      photonMessage = 'Photon não respondeu; tentando outro serviço…';
    }

    if (!results.length) {
      try {
        const fallbackUrl = `https://nominatim.openstreetmap.org/search?format=jsonv2&addressdetails=1&limit=10&q=${encodeURIComponent(query)}`;
        const response = await fetch(fallbackUrl, {
          signal: AbortSignal.timeout(15000),
          headers: { 'Accept-Language': 'pt-BR' }
        });
        if (!response.ok) throw new Error(`Nominatim respondeu HTTP ${response.status}.`);
        const data = await response.json();
        results = (data || []).map((place: any, index: number) => {
          const a = place.address || {};
          const street = a.road || a.pedestrian || a.residential || '';
          const house = a.house_number || '';
          const city = a.city || a.town || a.village || a.municipality || '';
          const name = place.name || street || place.display_name?.split(',')[0] || query;
          return {
            id: String(place.place_id || index),
            lat: Number(place.lat),
            lon: Number(place.lon),
            name,
            address: [street, house, a.suburb || a.neighbourhood, city, a.state, a.country].filter(Boolean).join(', ') || place.display_name || '',
            label: place.display_name || [name, city, a.state, a.country].filter(Boolean).join(', '),
            type: place.type || place.class || 'Lugar'
          };
        }).filter((item: any) => Number.isFinite(item.lat) && Number.isFinite(item.lon));
      } catch (error: any) {
        setDestinationSearchStatus(`Não consegui pesquisar agora. ${photonMessage} ${error?.message || 'Confira a internet e tente novamente.'}`);
        return;
      }
    }

    setDestinationResults(results);
    setDestinationSearchStatus(results.length
      ? 'Escolha o endereço correto na lista.'
      : 'Nenhum resultado encontrado. Tente acrescentar cidade, estado ou país.');
  }

  async function searchPlaces(query: string) {
    setPlacesStatus('Buscando pontos turísticos próximos…');
    setPlaces([]);
    try {
      const point = mapDestination || mapOrigin || (coordinates ? { lat: coordinates.latitude, lon: coordinates.longitude } : await geocodePlace(destination || origin));
      const isTourism = /tur[ií]st|atra[cç][aã]o|museu|parque|passeio/i.test(query);

      // Para pontos turísticos, consulta diretamente o OpenStreetMap via Overpass.
      // Os resultados são limitados à região do destino/localização escolhida.
      if (isTourism) {
        const around = (tag: string) => `nwr(around:30000,${point.lat},${point.lon})${tag};`;
        const overpassQuery = `[out:json][timeout:20];(${[
          around('["tourism"~"attraction|museum|viewpoint|theme_park|zoo|aquarium|gallery|artwork"]'),
          around('["historic"]'),
          around('["leisure"="park"]'),
          around('["natural"="waterfall"]')
        ].join('')});out center tags 40;`;
        const servers = [
          'https://overpass-api.de/api/interpreter',
          'https://overpass.kumi.systems/api/interpreter'
        ];
        let touristPlaces: any[] = [];
        for (const server of servers) {
          try {
            const response = await fetch(server, {
              method: 'POST',
              headers: { 'Content-Type': 'application/x-www-form-urlencoded;charset=UTF-8' },
              body: new URLSearchParams({ data: overpassQuery }).toString(),
              signal: AbortSignal.timeout(22000)
            });
            if (!response.ok) continue;
            const data = await response.json();
            touristPlaces = (data.elements || []).map((item: any) => {
              const tags = item.tags || {};
              const center = item.center || item;
              const category = tags.tourism || tags.historic || tags.leisure || tags.natural || 'Ponto turístico';
              return {
                id: String(item.id),
                name: tags.name || tags['name:pt'] || tags.official_name || tags.description || 'Ponto turístico sem nome',
                city: [tags['addr:city'], tags['addr:state'], tags['addr:country']].filter(Boolean).join(', '),
                type: String(category).replace(/_/g, ' '),
                lat: center.lat,
                lon: center.lon
              };
            }).filter((item: any) => item.name !== 'Ponto turístico sem nome' && Number.isFinite(item.lat) && Number.isFinite(item.lon))
              .filter((item: any, index: number, all: any[]) => all.findIndex(other => other.name === item.name) === index)
              .slice(0, 8);
            if (touristPlaces.length) break;
          } catch { /* tenta o próximo servidor */ }
        }
        if (touristPlaces.length) {
          setPlaces(touristPlaces);
          setPlacesStatus('Pontos turísticos encontrados no OpenStreetMap em um raio de até 30 km. Confirme horários e acesso antes de sair.');
          return;
        }
      }

      // Busca geral e alternativa para quando o catálogo turístico não tiver resultados.
      const url = `https://photon.komoot.io/api/?q=${encodeURIComponent(query)}&lat=${point.lat}&lon=${point.lon}&limit=8&lang=pt`;
      let found: any[] = [];
      let photonError = '';
      try {
        const response = await fetch(url, { signal: AbortSignal.timeout(12000) });
        if (!response.ok) photonError = `Photon respondeu HTTP ${response.status}.`;
        else {
          const data = await response.json();
          found = (data.features || []).map((f: any, i: number) => ({
            id: `${f.properties?.osm_id || i}`,
            name: f.properties?.name || f.properties?.street || 'Local sem nome',
            city: [f.properties?.city, f.properties?.state, f.properties?.country].filter(Boolean).join(', '),
            type: f.properties?.osm_value || f.properties?.type || 'Local'
          }));
        }
      } catch { photonError = 'O primeiro serviço de busca não respondeu.'; }
      if (!found.length) {
        try {
          const fallback = await fetch(`https://nominatim.openstreetmap.org/search?format=jsonv2&addressdetails=1&limit=8&q=${encodeURIComponent(query)}&viewbox=${point.lon-0.5},${point.lat+0.5},${point.lon+0.5},${point.lat-0.5}&bounded=0`, { signal: AbortSignal.timeout(12000), headers: { 'Accept-Language': 'pt-BR' } });
          if (fallback.ok) {
            const data = await fallback.json();
            found = (data || []).map((item: any, i: number) => ({
              id: String(item.place_id || i),
              name: item.name || item.display_name?.split(',')[0] || 'Local sem nome',
              city: item.display_name || '',
              type: item.type || item.class || 'Local'
            }));
          }
        } catch { /* mantém mensagem clara abaixo */ }
      }
      setPlaces(found);
      setPlacesStatus(found.length ? 'Resultados de serviços OpenStreetMap. Confirme endereço e horários antes de sair.' : `Não foi possível encontrar locais agora. Verifique a internet e tente novamente. ${photonError}`);
    } catch (error: any) {
      setPlacesStatus(error?.message || 'Não foi possível buscar locais.');
    }
  }

  function saveOfflineTrip() {
    if (!chosen || !mapOrigin || !mapDestination) {
      setRouteError('Calcule uma rota antes de salvar para uso offline.');
      return;
    }
    const snapshot = { savedAt: new Date().toISOString(), origin, destination, mapOrigin, mapDestination, route: chosen };
    localStorage.setItem('liman-travel-saved-trip', JSON.stringify(snapshot));
    setOffline(true);
    setLocationStatus('Roteiro salvo neste celular. O mapa-base ainda precisa de internet.');
  }

  async function loadWeather() {
    setWeatherStatus('Consultando condições atuais…');
    try {
      const point = mapDestination || await geocodePlace(destination);
      const url = `https://api.open-meteo.com/v1/forecast?latitude=${point.lat}&longitude=${point.lon}&current=temperature_2m,relative_humidity_2m,precipitation,weather_code,wind_speed_10m&timezone=auto`;
      const response = await fetch(url, { signal: AbortSignal.timeout(12000) });
      if (!response.ok) throw new Error(`O serviço de clima respondeu HTTP ${response.status}.`);
      const data = await response.json();
      const c = data.current;
      if (!c || typeof c.temperature_2m !== 'number' || typeof c.weather_code !== 'number') {
        throw new Error('O serviço de clima não retornou condições atuais válidas.');
      }
      const descriptions: Record<number,string> = {0:'Céu limpo',1:'Predominantemente limpo',2:'Parcialmente nublado',3:'Nublado',45:'Neblina',48:'Neblina com geada',51:'Garoa fraca',53:'Garoa moderada',55:'Garoa forte',61:'Chuva fraca',63:'Chuva moderada',65:'Chuva forte',71:'Neve fraca',73:'Neve moderada',75:'Neve forte',80:'Pancadas de chuva',81:'Pancadas moderadas',82:'Pancadas fortes',95:'Trovoadas',96:'Trovoadas com granizo',99:'Trovoadas fortes'};
      setWeather({ temperature: c.temperature_2m, humidity: c.relative_humidity_2m, precipitation: c.precipitation, wind: c.wind_speed_10m, description: descriptions[c.weather_code] || 'Condição variável', time: c.time, place: point.label || destination });
      setWeatherStatus('Fonte: Open-Meteo · condições atuais, não é alerta oficial.');
    } catch (error: any) {
      setWeatherStatus(error?.message || 'Não foi possível consultar o clima.');
    }
  }

  async function calculateRoutes() {
    const fullDestination = selectedPlace?.label || destinationSearch.trim() || destination;
    if (!origin.trim() || !fullDestination.trim()) {
      setRouteError('Informe a cidade de saída e o destino.');
      return;
    }
    setRouteLoading(true);
    setRouteError('');
    try {
      const start = coordinates && origin === 'Minha localização atual'
        ? { lat: coordinates.latitude, lon: coordinates.longitude, label: 'Minha localização atual' }
        : await geocodePlace(origin);
      const end = selectedPlace && (selectedPlace.label === destination || selectedPlace.name === destination)
        ? selectedPlace
        : await geocodePlace(fullDestination);
      const routePath = `${start.lon},${start.lat};${end.lon},${end.lat}`;
      const routeQuery = '?alternatives=3&overview=full&geometries=geojson&steps=true';
      const routeServers = [
        `https://router.project-osrm.org/route/v1/driving/${routePath}${routeQuery}`,
        `https://routing.openstreetmap.de/routed-car/route/v1/driving/${routePath}${routeQuery}`
      ];
      let data: any = null;
      let lastRouteError = '';
      for (const url of routeServers) {
        try {
          const response = await fetch(url, { signal: AbortSignal.timeout(18000) });
          if (!response.ok) { lastRouteError = `Servidor respondeu HTTP ${response.status}`; continue; }
          const candidate = await response.json();
          if (candidate.code === 'Ok' && candidate.routes?.length) { data = candidate; break; }
          lastRouteError = candidate.message || candidate.code || 'Nenhuma rota encontrada';
        } catch (err: any) {
          lastRouteError = err?.name === 'TimeoutError' ? 'O servidor de rotas demorou demais.' : 'Falha de conexão com o servidor de rotas.';
        }
      }
      if (!data) throw new Error(`Não consegui calcular a rota. Confira sua internet, os nomes dos locais e tente novamente. (${lastRouteError})`);
      const colors = ['#16a34a', '#22c55e', '#4ade80'];
      const options = data.routes.map((r: any, i: number) => ({
        id: String(i),
        name: i === 0 ? 'Mais rápida' : `Alternativa ${i}`,
        time: r.duration < 3600 ? `${Math.round(r.duration / 60)} min` : `${Math.floor(r.duration / 3600)} h ${Math.round((r.duration % 3600) / 60)} min`,
        distance: r.distance >= 1000 ? `${(r.distance / 1000).toFixed(1).replace('.', ',')} km` : `${Math.round(r.distance)} m`,
        detail: i === 0 ? 'Rota calculada pela rede viária' : 'Trajeto alternativo calculado',
        tag: i === 0 ? 'Sugestão do roteador' : 'Alternativa disponível',
        color: colors[i % colors.length],
        geometry: r.geometry,
        steps: (r.legs || []).flatMap((leg: any) => leg.steps || []).map((step: any) => ({
          instruction: buildTurnInstruction(step),
          distance: step.distance || 0,
          location: step.maneuver?.location || null,
          routeIndex: step.maneuver?.location ? findNearestRouteIndex(r.geometry.coordinates, step.maneuver.location) : null
        }))
      }));
      setNavigationStarted(false);
      setCurrentStepIndex(0);
      setNavPosition(null);
      setMapOrigin(start);
      setMapDestination(end);
      setSelectedPlace(end);
      setRouteOptions(options);
      setSelectedRoute(options[0].id);
      setOrigin(start.label);
      setDestination(end.label);
      setDestinationAddress('');
      setDestinationNeighborhood('');
      setDestinationCity('');
      setDestinationSearch('');
      setDestinationResults([]);
      setDestinationSearchStatus('');
    } catch (error: any) {
      setRouteError(error?.message || 'Não foi possível calcular a rota.');
    } finally {
      setRouteLoading(false);
    }
  }

  function startNavigation() {
    if (!chosen) { setRouteError('Calcule e escolha uma rota antes de começar.'); return; }
    setCurrentStepIndex(0);
    setLastAnnouncedStep(0);
    previousManeuverDistance.current = null;
    previousNavPosition.current = null;
    routeProgressRef.current = null;
    setNavigationStarted(true);
    setMapFullscreen(true);
    setRouteError('');
    const first = chosen.steps?.[0]?.instruction || 'Siga pela rota indicada.';
    speakNavigation(`Navegação iniciada. ${first}`);
  }

  async function askAI(text = question) {
    const clean = text.trim(); if (!clean || aiLoading) return;
    const history = messages.slice(-8).map(m => ({ role: m.from === 'ai' ? 'assistant' as const : 'user' as const, content: m.text }));
    const context = `Saída: ${origin}. Destino: ${destination}. ${chosen ? `Rota escolhida: ${chosen.name}, ${chosen.distance}, ${chosen.time}.` : 'Ainda não há rota calculada.'}`;
    setMessages(old => [...old, { from: 'user', text: clean }]);
    setQuestion('');
    setAiLoading(true);
    try {
      const result = await postTravelAssistant({ question: clean, context, history });
      setMessages(old => [...old, { from: 'ai', text: result.answer }]);
    } catch (error: any) {
      setMessages(old => [...old, { from: 'ai', text: error?.message || 'Não consegui responder agora. Tente novamente.' }]);
    } finally {
      setAiLoading(false);
    }
  }

  return <main className={styles.app}>
    <header className={styles.header}>
      <div className={styles.brand}><div className={styles.logo}><Compass size={22}/></div><div><strong>Liman Travel <span>AI</span></strong><small>Sua viagem, mais tranquila.</small></div></div>
      <button className={styles.iconButton} aria-label="Menu"><Menu size={21}/></button>
    </header>

    {!navigationStarted && <section className={styles.searchPanel}>
      <div className={styles.searchTitle}><div><span className={styles.eyebrow}>PLANEJE SUA VIAGEM</span><h1>Para onde vamos?</h1></div><button className={styles.saveButton} onClick={() => setSaved(!saved)}><Bookmark size={17} fill={saved ? 'currentColor' : 'none'}/>{saved ? 'Salvo' : 'Salvar'}</button></div>
      <div className={styles.worldSearch}>
        <label><span>BUSCAR QUALQUER LUGAR NO MUNDO</span><div className={styles.worldSearchInput}><Search size={18}/><input aria-label="Pesquisar qualquer lugar" value={destinationSearch} onChange={e => setDestinationSearch(e.target.value)} onKeyDown={e => { if (e.key === 'Enter') { e.preventDefault(); searchWorldPlaces(); } }} placeholder="Pesquise endereço, nome do lugar ou rua…"/><button type="button" className={styles.voiceSearchButton} onClick={() => { const w = window as any; const Recognition = w.SpeechRecognition || w.webkitSpeechRecognition; if (!Recognition) { setDestinationSearchStatus('Pesquisa por voz indisponível neste aparelho. Digite o destino.'); return; } const recognition = new Recognition(); recognition.lang = 'pt-BR'; recognition.onresult = (event: any) => setDestinationSearch(event.results?.[0]?.[0]?.transcript || ''); recognition.onerror = () => setDestinationSearchStatus('Não consegui ouvir. Confira a permissão do microfone.'); recognition.start(); }} aria-label="Pesquisar por voz"><Mic size={19}/></button></div></label>
        <button type="button" onClick={searchWorldPlaces} disabled={!destinationSearch.trim()}><Search size={16}/> Pesquisar</button>
      </div>
      <div className={styles.searchShortcuts}>
        <button type="button" onClick={() => setDestinationSearch('Casa')}><span>⌂</span><b>Casa</b><small>Definir local</small></button>
        <button type="button" onClick={() => setDestinationSearch('Trabalho')}><span>▣</span><b>Trabalho</b><small>Definir local</small></button>
        <button type="button" onClick={() => setDestinationSearchStatus('Pesquise qualquer endereço, rua ou ponto turístico na barra acima.')}><span>•••</span><b>Mais</b><small>Outros lugares</small></button>
      </div>
      {destinationSearchStatus && <p className={styles.disclaimer}>{destinationSearchStatus}</p>}
      {destinationResults.length > 0 && <div className={styles.destinationResults}>{destinationResults.map((place: any) => <button type="button" key={place.id} onClick={() => { setSelectedPlace(place); setDestination(place.label); setDestinationSearch(''); setDestinationResults([]); setDestinationSearchStatus('Destino selecionado. Agora toque em “Iniciar rota”.'); }}><MapPin size={17}/><span><strong>{place.name}</strong><small>{place.address || place.label}</small></span><ChevronRight size={16}/></button>)}</div>}
      <button className={styles.primaryButton} onClick={calculateRoutes} disabled={routeLoading}><Route size={18}/>{routeLoading ? 'Calculando rota…' : 'Iniciar rota'}</button>{routeError && <p className={styles.errorText}>{routeError}</p>}
    </section>}

    {!navigationStarted && <nav className={styles.tabs}>
      <button className={tab === 'mapa' ? styles.activeTab : ''} onClick={() => setTab('mapa')}><MapPin size={17}/> Mapa</button>
      <button className={tab === 'explorar' ? styles.activeTab : ''} onClick={() => setTab('explorar')}><Compass size={17}/> Explorar</button>
      <button className={tab === 'viagem' ? styles.activeTab : ''} onClick={() => setTab('viagem')}><CarFront size={17}/> Viagem</button>
    </nav>}

    {tab === 'mapa' && <>
      <section className={`${styles.mapSection} ${mapFullscreen ? styles.mapFullscreen : ""} ${navigationStarted ? styles.navigationMap : ""}`}>
        <div className={styles.mapTop}><span className={styles.demoPill}><span/> MAPA MUNDIAL · OPENSTREETMAP</span><div className={styles.mapTopActions}><button className={styles.mapTool}><Layers size={17}/> Camadas</button><button className={styles.mapTool} onClick={() => setMapFullscreen(!mapFullscreen)} aria-label={mapFullscreen ? "Sair da tela cheia" : "Ampliar mapa para tela cheia"}>{mapFullscreen ? <Minimize2 size={19}/> : <Maximize2 size={19}/>} {mapFullscreen ? "Reduzir mapa" : "Tela cheia"}</button></div></div>
        <div className={styles.mapCanvas}>
          <WorldMap origin={mapOrigin} destination={mapDestination} routes={routeOptions} selectedRoute={selectedRoute} userLocation={coordinates ? { lat: coordinates.latitude, lon: coordinates.longitude } : null} navigationStarted={navigationStarted} navPosition={navPosition ? { lat: navPosition.latitude, lon: navPosition.longitude } : null} navHeading={navHeading} fullscreen={mapFullscreen}/>
        </div>
        {!networkOnline && <p className={styles.disclaimer}>Sem internet: o GPS pode continuar mostrando sua posição e o roteiro salvo pode permanecer visível, mas pesquisar lugares, calcular novas rotas e carregar partes do mapa exige conexão. Baixe/abra a rota antes de sair.</p>}
        <div className={styles.mapActions}><button onClick={saveOfflineTrip} className={offline ? styles.offlineActive : ''}><Download size={16}/>{offline ? 'Roteiro salvo' : 'Salvar rota neste celular'}</button><button onClick={locateMe}><LocateFixed size={16}/>{coordinates ? 'Atualizar GPS' : 'Minha localização'}</button></div>
        <div className={styles.notice}><LocateFixed size={17}/><span>{locationStatus}{coordinates && ` Coordenadas: ${coordinates.latitude.toFixed(5)}, ${coordinates.longitude.toFixed(5)}.`}</span></div>
        {navigationStarted && <div className={styles.navigationPanel}><span className={styles.eyebrow}>PRÓXIMA INSTRUÇÃO</span><div className={styles.navigationInstruction}><Navigation size={27} strokeWidth={3}/><strong>{currentStep?.instruction || 'Siga pela rota indicada'}</strong></div><span className={styles.navigationDistance}>{currentStep ? `Em ${formatDistance(navigationDistance)}` : 'Siga pela rota indicada'}</span><span className={styles.navigationDestination}>{destination}</span><button onClick={() => { setNavigationStarted(false); setMapFullscreen(false); if ('speechSynthesis' in window) window.speechSynthesis.cancel(); }}>Encerrar navegação</button></div>}
      </section>

      {!navigationStarted && <section className={styles.contentSection}>
        <div className={styles.sectionHeading}><div><span className={styles.eyebrow}>SEU CAMINHO</span><h2>Rotas alternativas</h2></div><button className={styles.textButton} onClick={() => setShowRoutes(!showRoutes)}>{showRoutes ? 'Ocultar' : 'Mostrar'}</button></div>
        {showRoutes && (routeOptions.length ? <div className={styles.routeList}>{routeOptions.map(route => <button key={route.id} onClick={() => { setSelectedRoute(route.id); setNavigationStarted(false); setCurrentStepIndex(0); }} className={`${styles.routeCard} ${selectedRoute === route.id ? styles.routeSelected : ''}`}><span className={styles.routeRadio}>{selectedRoute === route.id && <i/>}</span><span className={styles.routeMain}><strong>{route.name}</strong><small>{route.detail}</small><em>{route.tag}</em></span><span className={styles.routeNumbers}><b>{route.time}</b><small>{route.distance}</small></span></button>)}</div> : <p className={styles.disclaimer}>Digite a saída e o destino e toque em “Calcular rotas reais”.</p>)}
        {chosen && !navigationStarted && <button className={styles.primaryButton} style={{marginTop:12}} onClick={startNavigation}><Navigation size={18}/> Começar partida</button>}
        <div className={styles.notice}><ShieldCheck size={17}/><span>Rotas calculadas pela rede viária OpenStreetMap/OSRM. Confirme as condições e sinalizações no local.</span></div>
      </section>}
    </>}

    {tab === 'explorar' && <section className={styles.contentSection}><div className={styles.sectionHeading}><div><span className={styles.eyebrow}>DESCUBRA O CAMINHO</span><h2>O que encontrar por perto</h2></div></div><div className={styles.exploreGrid}><ExploreCard icon={Mountain} title="Pontos turísticos" text="Atrações e passeios" onClick={() => searchPlaces('ponto turístico museu parque')}/><ExploreCard icon={Hotel} title="Hospedagem" text="Hotéis e pousadas" onClick={() => searchPlaces('hotel pousada')}/><ExploreCard icon={Fuel} title="Postos" text="Paradas para abastecer" onClick={() => searchPlaces('posto de combustível')}/><ExploreCard icon={MapPin} title="Restaurantes" text="Onde fazer uma pausa" onClick={() => searchPlaces('restaurante')}/></div>{placesStatus && <p className={styles.disclaimer}>{placesStatus}</p>}<div className={styles.placeList}>{places.map(place => <div className={styles.placeCard} key={place.id}><strong>{place.name}</strong><span>{place.city || 'Endereço não informado'}</span><small>{place.type} · OpenStreetMap</small></div>)}</div></section>}

    {tab === 'viagem' && <section className={styles.contentSection}><div className={styles.sectionHeading}><div><span className={styles.eyebrow}>RESUMO DO ROTEIRO</span><h2>Sua viagem</h2></div></div><div className={styles.tripSummary}><div><span>ORIGEM</span><strong>{origin || 'Não definida'}</strong></div><ChevronRight/><div><span>DESTINO</span><strong>{destination || 'Não definido'}</strong></div></div>{chosen ? <div className={styles.metricRow}><div><Clock3/><b>{chosen.time}</b><small>tempo estimado pelo roteador</small></div><div><Route/><b>{chosen.distance}</b><small>distância calculada</small></div></div> : <p className={styles.disclaimer}>Calcule uma rota para ver distância e duração estimada.</p>}</section>}

    <section className={styles.contentSection}>
      <div className={styles.sectionHeading}><div><span className={styles.eyebrow}>ATENÇÃO NA ESTRADA</span><h2>Condições do caminho</h2></div><span className={styles.liveBadge}>DEMO</span></div>
      <button className={styles.secondaryAction} onClick={loadWeather}>Consultar clima atual do destino</button>{weather && <div className={styles.weatherCard}><strong>{weather.place}</strong><b>{weather.temperature} °C · {weather.description}</b><span>Chuva: {weather.precipitation} mm · Vento: {weather.wind} km/h · Umidade: {weather.humidity}%</span><small>Atualizado: {weather.time} · {weatherStatus}</small></div>}{weatherStatus && !weather && <p className={styles.disclaimer}>{weatherStatus}</p>}
      <div className={styles.notice}><ShieldCheck size={17}/><span>Trânsito ao vivo, obras, bloqueios e buracos ainda não têm uma fonte conectada. Não há alertas reais disponíveis nesta versão. Não interprete a ausência de alertas como estrada livre.</span></div>
    </section>

    <button className={styles.aiFab} onClick={() => setChatOpen(true)}><Sparkles size={19}/><span>Perguntar à IA</span><MessageCircle size={17}/></button>
    {chatOpen && <div className={styles.chatBackdrop} onClick={() => setChatOpen(false)}><section className={styles.chatPanel} onClick={e => e.stopPropagation()}><header><div className={styles.aiAvatar}><Sparkles size={18}/></div><div><strong>Guia Liman AI</strong><small>Assistente turística · respostas com IA</small></div><button onClick={() => setChatOpen(false)}><X size={19}/></button></header><div className={styles.chatMessages}>{messages.map((m,i)=><div key={i} className={m.from === 'ai' ? styles.aiMessage : styles.userMessage}>{m.text}</div>)}</div><div className={styles.quickPrompts}><button onClick={() => askAI('Quais atrações turísticas posso visitar no destino?')}>Atrações turísticas</button><button onClick={() => askAI('Sugira boas paradas nesta viagem.')}>Boas paradas</button></div><form className={styles.chatInput} onSubmit={e => {e.preventDefault(); askAI();}}><input value={question} onChange={e => setQuestion(e.target.value)} placeholder="Pergunte sobre sua viagem..."/><button aria-label="Enviar pergunta" disabled={aiLoading}><Send size={18}/></button></form>{aiLoading && <p className={styles.disclaimer}>A Guia Liman está preparando a resposta…</p>}</section></div>}
    <footer className={styles.footer}>Liman Travel AI <span>· Protótipo inicial</span></footer>
  </main>;
}

function distanceMeters(lat1: number, lon1: number, lat2: number, lon2: number) {
  const rad = (v: number) => v * Math.PI / 180;
  const dLat = rad(lat2 - lat1), dLon = rad(lon2 - lon1);
  const a = Math.sin(dLat/2)**2 + Math.cos(rad(lat1))*Math.cos(rad(lat2))*Math.sin(dLon/2)**2;
  return 6371000 * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1-a));
}
function formatDistance(meters: number) { return meters >= 1000 ? `${(meters/1000).toFixed(1).replace('.', ',')} km` : `${Math.round(meters)} m`; }
function calculateBearing(lat1: number, lon1: number, lat2: number, lon2: number) {
  const rad = (v: number) => v * Math.PI / 180;
  const deg = (v: number) => (v * 180 / Math.PI + 360) % 360;
  const y = Math.sin(rad(lon2 - lon1)) * Math.cos(rad(lat2));
  const x = Math.cos(rad(lat1)) * Math.sin(rad(lat2)) - Math.sin(rad(lat1)) * Math.cos(rad(lat2)) * Math.cos(rad(lon2 - lon1));
  return deg(Math.atan2(y, x));
}
function findNearestRouteIndex(coordinates: [number, number][], location: [number, number]) {
  let bestIndex = 0;
  let bestDistance = Number.POSITIVE_INFINITY;
  coordinates.forEach(([lon, lat], index) => {
    const distance = distanceMeters(lat, lon, location[1], location[0]);
    if (distance < bestDistance) { bestDistance = distance; bestIndex = index; }
  });
  return bestIndex;
}
function buildTurnInstruction(step: any) {
  const type = step.maneuver?.type || 'continue';
  const modifier = step.maneuver?.modifier || '';
  const street = step.name ? ` na ${step.name}` : '';
  const turns: Record<string,string> = { left: 'Vire à esquerda', right: 'Vire à direita', 'slight left': 'Mantenha-se à esquerda', 'slight right': 'Mantenha-se à direita', 'sharp left': 'Vire acentuadamente à esquerda', 'sharp right': 'Vire acentuadamente à direita', straight: 'Siga em frente', uturn: 'Faça o retorno' };
  if (type === 'arrive') return 'Você está chegando ao destino';
  if (type === 'roundabout' || type === 'rotary') return `Na rotatória, pegue a saída indicada${street}`;
  if (type === 'depart') return `Comece seguindo em frente${street}`;
  return `${turns[modifier] || 'Continue seguindo'}${street}`;
}
function FlagIcon() { return <Navigation size={15}/>; }
function ExploreCard({ icon: Icon, title, text, onClick }: { icon: React.ComponentType<{ size?: number }>; title: string; text: string; onClick: () => void }) { return <button onClick={onClick} className={styles.exploreCard}><span><Icon size={21}/></span><strong>{title}</strong><small>{text}</small><ChevronRight size={16}/></button>; }