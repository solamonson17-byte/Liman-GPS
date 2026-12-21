import React, { useMemo, useState } from 'react';
import { MapPin, Navigation, Search, Menu, Layers, CloudLightning, Construction, AlertTriangle, Compass, MessageCircle, Download, Clock3, Route, Sparkles, ChevronRight, ArrowLeftRight, LocateFixed, ShieldCheck, X, Send, Bookmark, CarFront, Mountain, Hotel, Fuel } from 'lucide-react';
import styles from './_index.module.css';

const routes = [
  { id: 'fast', name: 'Mais rápida', time: '2 h 48 min', distance: '238 km', detail: 'Via BR-158', tag: 'Recomendada', color: '#2563eb' },
  { id: 'safe', name: 'Alternativa', time: '3 h 12 min', distance: '261 km', detail: 'Menos trechos urbanos', tag: 'Mais tranquila', color: '#16845b' },
  { id: 'scenic', name: 'Cênica', time: '3 h 35 min', distance: '279 km', detail: 'Passa por cidades históricas', tag: 'Mais bonita', color: '#a36b18' },
];

const alerts = [
  { icon: CloudLightning, title: 'Chuva forte', place: 'Região de exemplo · km 84', time: 'Atualizado há 12 min', kind: 'warning', source: 'Demonstração' },
  { icon: Construction, title: 'Obra na pista', place: 'Trecho de exemplo · km 126', time: 'Atualizado há 28 min', kind: 'info', source: 'Demonstração' },
  { icon: AlertTriangle, title: 'Buraco reportado', place: 'Trecho de exemplo · km 173', time: 'Relato ilustrativo', kind: 'danger', source: 'Relato comunitário simulado' },
];

export default function HomePage() {
  const [tab, setTab] = useState('mapa');
  const [selectedRoute, setSelectedRoute] = useState('fast');
  const [origin, setOrigin] = useState('Sant’Ana do Livramento');
  const [destination, setDestination] = useState('Gramado, RS');
  const [showRoutes, setShowRoutes] = useState(true);
  const [chatOpen, setChatOpen] = useState(false);
  const [question, setQuestion] = useState('');
  const [messages, setMessages] = useState([{ from: 'ai', text: 'Olá! Sou sua guia de viagem. Posso ajudar com destinos, atrações e planejamento do roteiro. Os dados desta demonstração ainda não são informações ao vivo.' }]);
  const [saved, setSaved] = useState(false);
  const [offline, setOffline] = useState(false);
  const [locationStatus, setLocationStatus] = useState('Toque em “Minha localização” para permitir o acesso ao GPS.');
  const [coordinates, setCoordinates] = useState<{ latitude: number; longitude: number; accuracy: number } | null>(null);
  const chosen = useMemo(() => routes.find(r => r.id === selectedRoute) || routes[0], [selectedRoute]);

  function locateMe() {
    if (!('geolocation' in navigator)) {
      setLocationStatus('Este aparelho não disponibilizou o serviço de localização.');
      return;
    }
    setLocationStatus('Solicitando permissão de localização…');
    navigator.geolocation.getCurrentPosition(
      position => {
        const { latitude, longitude, accuracy } = position.coords;
        setCoordinates({ latitude, longitude, accuracy });
        setOrigin('Minha localização atual');
        setLocationStatus(`GPS localizado · precisão aproximada de ${Math.round(accuracy)} m.`);
      },
      error => {
        const message = error.code === 1
          ? 'Permissão negada. Ative a localização nas configurações do celular para usar o GPS.'
          : error.code === 2
            ? 'Não foi possível encontrar a posição. Verifique se o GPS está ligado.'
            : 'A localização demorou demais. Tente novamente em um local com melhor sinal.';
        setLocationStatus(message);
      },
      { enableHighAccuracy: true, timeout: 20000, maximumAge: 10000 }
    );
  }

  function askAI(text = question) {
    const clean = text.trim(); if (!clean) return;
    setMessages(old => [...old, { from: 'user', text: clean }, { from: 'ai', text: 'Posso ajudar a pesquisar atrações, paradas e informações turísticas desse roteiro. Nesta versão inicial, as respostas e os alertas são demonstrativos; quando conectarmos os serviços de mapas, clima e IA, vou mostrar também a fonte e o horário de atualização.' }]);
    setQuestion('');
  }

  return <main className={styles.app}>
    <header className={styles.header}>
      <div className={styles.brand}><div className={styles.logo}><Compass size={22}/></div><div><strong>Liman Travel <span>AI</span></strong><small>Sua viagem, mais tranquila.</small></div></div>
      <button className={styles.iconButton} aria-label="Menu"><Menu size={21}/></button>
    </header>

    <section className={styles.searchPanel}>
      <div className={styles.searchTitle}><div><span className={styles.eyebrow}>PLANEJE SUA VIAGEM</span><h1>Para onde vamos?</h1></div><button className={styles.saveButton} onClick={() => setSaved(!saved)}><Bookmark size={17} fill={saved ? 'currentColor' : 'none'}/>{saved ? 'Salvo' : 'Salvar'}</button></div>
      <div className={styles.fields}>
        <label><span>SAÍDA</span><div><MapPin size={17}/><input value={origin} onChange={e => setOrigin(e.target.value)} aria-label="Cidade de saída"/></div></label>
        <button className={styles.swap} onClick={() => { setOrigin(destination); setDestination(origin); }} aria-label="Inverter origem e destino"><ArrowLeftRight size={18}/></button>
        <label><span>DESTINO</span><div><Navigation size={17}/><input value={destination} onChange={e => setDestination(e.target.value)} aria-label="Destino"/></div></label>
      </div>
      <button className={styles.primaryButton} onClick={() => setShowRoutes(true)}><Route size={18}/> Comparar rotas</button>
    </section>

    <nav className={styles.tabs}>
      <button className={tab === 'mapa' ? styles.activeTab : ''} onClick={() => setTab('mapa')}><MapPin size={17}/> Mapa</button>
      <button className={tab === 'explorar' ? styles.activeTab : ''} onClick={() => setTab('explorar')}><Compass size={17}/> Explorar</button>
      <button className={tab === 'viagem' ? styles.activeTab : ''} onClick={() => setTab('viagem')}><CarFront size={17}/> Viagem</button>
    </nav>

    {tab === 'mapa' && <>
      <section className={styles.mapSection}>
        <div className={styles.mapTop}><span className={styles.demoPill}><span/> MAPA DE DEMONSTRAÇÃO</span><button className={styles.mapTool}><Layers size={17}/> Camadas</button></div>
        <div className={styles.mapCanvas}>
          <div className={styles.mapGrid}/><div className={styles.river}/><div className={styles.park} />
          <svg className={styles.routeSvg} viewBox="0 0 700 390" preserveAspectRatio="none" aria-label="Ilustração de rotas de exemplo">
            <path d="M72 302 C145 280 170 220 255 238 S365 180 425 196 S540 100 632 92" fill="none" stroke="#fff" strokeWidth="13" strokeLinecap="round"/>
            <path d="M72 302 C145 280 170 220 255 238 S365 180 425 196 S540 100 632 92" fill="none" stroke={chosen.color} strokeWidth="6" strokeLinecap="round" strokeDasharray={selectedRoute === 'safe' ? '12 7' : '0'}/>
            <path d="M72 302 C140 330 208 310 290 285 S425 270 510 210 S590 130 632 92" fill="none" stroke="#fff" strokeWidth="8" strokeLinecap="round"/>
            <path d="M72 302 C140 330 208 310 290 285 S425 270 510 210 S590 130 632 92" fill="none" stroke="#a36b18" strokeWidth="3" strokeLinecap="round" strokeDasharray="7 7"/>
          </svg>
          <div className={styles.mapLabel} style={{left:'8%',top:'76%'}}><span className={styles.pinStart}><MapPin size={15}/></span><b>Saída</b></div>
          <div className={styles.mapLabel} style={{left:'84%',top:'20%'}}><span className={styles.pinEnd}><FlagIcon/></span><b>Destino</b></div>
          <div className={`${styles.hazard} ${styles.hazardOne}`}><CloudLightning size={16}/></div><div className={`${styles.hazard} ${styles.hazardTwo}`}><Construction size={16}/></div>
          <div className={styles.mapAttribution}>Ilustração visual · não usar para navegação real</div>
        </div>
        <div className={styles.mapActions}><button onClick={() => setOffline(!offline)} className={offline ? styles.offlineActive : ''}><Download size={16}/>{offline ? 'Área marcada para baixar' : 'Preparar offline'}</button><button onClick={locateMe}><LocateFixed size={16}/>{coordinates ? 'Atualizar GPS' : 'Minha localização'}</button></div>
        <div className={styles.notice}><LocateFixed size={17}/><span>{locationStatus}{coordinates && ` Coordenadas: ${coordinates.latitude.toFixed(5)}, ${coordinates.longitude.toFixed(5)}.`}</span></div>
      </section>

      <section className={styles.contentSection}>
        <div className={styles.sectionHeading}><div><span className={styles.eyebrow}>SEU CAMINHO</span><h2>Rotas alternativas</h2></div><button className={styles.textButton} onClick={() => setShowRoutes(!showRoutes)}>{showRoutes ? 'Ocultar' : 'Mostrar'}</button></div>
        {showRoutes && <div className={styles.routeList}>{routes.map(route => <button key={route.id} onClick={() => setSelectedRoute(route.id)} className={`${styles.routeCard} ${selectedRoute === route.id ? styles.routeSelected : ''}`}><span className={styles.routeRadio}>{selectedRoute === route.id && <i/>}</span><span className={styles.routeMain}><strong>{route.name}</strong><small>{route.detail}</small><em>{route.tag}</em></span><span className={styles.routeNumbers}><b>{route.time}</b><small>{route.distance}</small></span></button>)}</div>}
        <div className={styles.notice}><ShieldCheck size={17}/><span>Tempos e distâncias ilustrativos. A navegação real será conectada em uma próxima etapa.</span></div>
      </section>
    </>}

    {tab === 'explorar' && <section className={styles.contentSection}><div className={styles.sectionHeading}><div><span className={styles.eyebrow}>DESCUBRA O CAMINHO</span><h2>O que encontrar por perto</h2></div></div><div className={styles.exploreGrid}><ExploreCard icon={Mountain} title="Pontos turísticos" text="Atrações e passeios"/><ExploreCard icon={Hotel} title="Hospedagem" text="Hotéis e pousadas"/><ExploreCard icon={Fuel} title="Postos" text="Paradas para abastecer"/><ExploreCard icon={MapPin} title="Restaurantes" text="Onde fazer uma pausa"/></div><div className={styles.notice}><Search size={17}/><span>Busca de locais ilustrativa. Vamos conectar os dados de lugares depois.</span></div></section>}

    {tab === 'viagem' && <section className={styles.contentSection}><div className={styles.sectionHeading}><div><span className={styles.eyebrow}>RESUMO DO ROTEIRO</span><h2>Sua viagem</h2></div></div><div className={styles.tripSummary}><div><span>ORIGEM</span><strong>{origin || 'Não definida'}</strong></div><ChevronRight/><div><span>DESTINO</span><strong>{destination || 'Não definido'}</strong></div></div><div className={styles.metricRow}><div><Clock3/><b>{chosen.time}</b><small>tempo estimado*</small></div><div><Route/><b>{chosen.distance}</b><small>distância*</small></div></div><p className={styles.disclaimer}>*Valores fictícios para demonstrar a interface. Nenhuma rota real foi calculada ainda.</p></section>}

    <section className={styles.contentSection}>
      <div className={styles.sectionHeading}><div><span className={styles.eyebrow}>ATENÇÃO NA ESTRADA</span><h2>Condições do caminho</h2></div><span className={styles.liveBadge}>DEMO</span></div>
      <div className={styles.alertList}>{alerts.map((alert, i) => { const Icon = alert.icon; return <div className={styles.alertCard} key={i}><div className={`${styles.alertIcon} ${styles[alert.kind]}`}><Icon size={19}/></div><div className={styles.alertText}><strong>{alert.title}</strong><span>{alert.place}</span><small>{alert.time} · {alert.source}</small></div><ChevronRight size={17}/></div>; })}</div>
      <p className={styles.disclaimer}>Alertas reais dependerão de fontes oficiais, serviços meteorológicos e relatos identificados. Confirme sempre a sinalização local.</p>
    </section>

    <button className={styles.aiFab} onClick={() => setChatOpen(true)}><Sparkles size={19}/><span>Perguntar à IA</span><MessageCircle size={17}/></button>
    {chatOpen && <div className={styles.chatBackdrop} onClick={() => setChatOpen(false)}><section className={styles.chatPanel} onClick={e => e.stopPropagation()}><header><div className={styles.aiAvatar}><Sparkles size={18}/></div><div><strong>Guia Liman AI</strong><small>Assistente turística · modo demonstração</small></div><button onClick={() => setChatOpen(false)}><X size={19}/></button></header><div className={styles.chatMessages}>{messages.map((m,i)=><div key={i} className={m.from === 'ai' ? styles.aiMessage : styles.userMessage}>{m.text}</div>)}</div><div className={styles.quickPrompts}><button onClick={() => askAI('Quais atrações turísticas posso visitar no destino?')}>Atrações turísticas</button><button onClick={() => askAI('Sugira boas paradas nesta viagem.')}>Boas paradas</button></div><form className={styles.chatInput} onSubmit={e => {e.preventDefault(); askAI();}}><input value={question} onChange={e => setQuestion(e.target.value)} placeholder="Pergunte sobre sua viagem..."/><button aria-label="Enviar pergunta"><Send size={18}/></button></form></section></div>}
    <footer className={styles.footer}>Liman Travel AI <span>· Protótipo inicial</span></footer>
  </main>;
}

function FlagIcon() { return <Navigation size={15}/>; }
function ExploreCard({ icon: Icon, title, text }: { icon: React.ComponentType<{ size?: number }>; title: string; text: string }) { return <button className={styles.exploreCard}><span><Icon size={21}/></span><strong>{title}</strong><small>{text}</small><ChevronRight size={16}/></button>; }