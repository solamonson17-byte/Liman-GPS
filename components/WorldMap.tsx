import React, { useEffect } from "react";
import { CircleMarker, MapContainer, Marker, Polyline, Popup, TileLayer, useMap } from "react-leaflet";
import L from "leaflet";
import "leaflet/dist/leaflet.css";

type Point = { lat: number; lon: number; label?: string };
type Route = { id: string; geometry: { coordinates: [number, number][] }; color?: string };

function Recenter({ point, active }: { point: Point | null; active: boolean }) {
  const map = useMap();
  useEffect(() => {
    if (point && !active) map.flyTo([point.lat, point.lon], 11, { duration: 0.8 });
  }, [point?.lat, point?.lon, active, map]);
  return null;
}

function ResizeNavigation() {
  const map = useMap();
  useEffect(() => {
    const el = map.getContainer();
    const refresh = () => map.invalidateSize({ pan: false });
    const observer = new ResizeObserver(refresh);
    observer.observe(el);
    const frame = requestAnimationFrame(refresh);
    return () => { observer.disconnect(); cancelAnimationFrame(frame); };
  }, [map]);
  return null;
}

function FollowNavigation({ point, heading }: { point: Point | null; heading: number }) {
  const map = useMap();
  useEffect(() => {
    if (!point) return;
    // Mantém o veículo mais abaixo na tela e mostra mais estrada à frente.
    const radians = heading * Math.PI / 180;
    const distanceAhead = 48;
    const lat = point.lat + (distanceAhead / 111320) * Math.cos(radians);
    const lon = point.lon + (distanceAhead / (111320 * Math.max(0.2, Math.cos(point.lat * Math.PI / 180)))) * Math.sin(radians);
    if (map.getZoom() < 17) map.setZoom(18, { animate: false });
    map.panTo([lat, lon], { animate: true, duration: 0.6 });
  }, [point?.lat, point?.lon, heading, map]);
  return null;
}

export default function WorldMap({
  origin, destination, routes, selectedRoute, userLocation, navigationStarted, navPosition, navHeading, fullscreen
}: {
  origin: Point | null;
  destination: Point | null;
  routes: Route[];
  selectedRoute: string;
  userLocation: Point | null;
  navigationStarted: boolean;
  navPosition: Point | null;
  navHeading: number;
  fullscreen: boolean;
}) {
  const center: [number, number] = origin
    ? [origin.lat, origin.lon]
    : userLocation ? [userLocation.lat, userLocation.lon] : [-14.235, -51.9253];

  return (
    <MapContainer center={center} zoom={origin ? 8 : 4} scrollWheelZoom={true} className={navigationStarted ? "liman-driving-camera" : ""} style={{ height: fullscreen || navigationStarted ? "100%" : "340px", minHeight: 0, width: "100%" }}>
      <ResizeNavigation />
      <TileLayer
        attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
        url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
      />
      <Recenter point={origin || userLocation} active={navigationStarted} />
      {navigationStarted && <FollowNavigation point={navPosition || userLocation} heading={navHeading} />}
      {routes.map(route => (
        <Polyline
          key={route.id}
          positions={route.geometry.coordinates.map(([lon, lat]) => [lat, lon] as [number, number])}
          pathOptions={{ color: route.id === selectedRoute ? (navigationStarted ? "#16a34a" : "#7c3aed") : "#b7a8cc", weight: route.id === selectedRoute ? 6 : 3, opacity: route.id === selectedRoute ? 0.95 : 0.55 }}
        />
      ))}
      {origin && <CircleMarker center={[origin.lat, origin.lon]} radius={9} pathOptions={{ color: "#fff", weight: 3, fillColor: "#16845b", fillOpacity: 1 }}><Popup>{origin.label || "Saída"}</Popup></CircleMarker>}
      {destination && <CircleMarker center={[destination.lat, destination.lon]} radius={9} pathOptions={{ color: "#fff", weight: 3, fillColor: "#d94841", fillOpacity: 1 }}><Popup>{destination.label || "Destino"}</Popup></CircleMarker>}
      {userLocation && !navigationStarted && <CircleMarker center={[userLocation.lat, userLocation.lon]} radius={7} pathOptions={{ color: "#fff", weight: 3, fillColor: "#7c3aed", fillOpacity: 1 }}><Popup>Localização deste celular</Popup></CircleMarker>}
      {navigationStarted && navPosition && <Marker position={[navPosition.lat, navPosition.lon]} icon={L.divIcon({ className: "", html: `<div style="width:38px;height:38px;border-radius:50%;background:#fff;box-shadow:0 2px 12px #32145b66;display:grid;place-items:center;border:2px solid #16a34a"><div style="width:0;height:0;border-left:9px solid transparent;border-right:9px solid transparent;border-bottom:23px solid #16a34a;transform:rotate(${navHeading}deg);transform-origin:50% 58%"></div></div>`, iconSize: [42, 42], iconAnchor: [21, 21] })}><Popup>Você está aqui</Popup></Marker>}
    </MapContainer>
  );
}
   49