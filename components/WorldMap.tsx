import React, { useEffect } from "react";
import { CircleMarker, MapContainer, Polyline, Popup, TileLayer, useMap } from "react-leaflet";
import "leaflet/dist/leaflet.css";

type Point = { lat: number; lon: number; label?: string };
type Route = { id: string; geometry: { coordinates: [number, number][] }; color?: string };

function Recenter({ point }: { point: Point | null }) {
  const map = useMap();
  useEffect(() => {
    if (point) map.flyTo([point.lat, point.lon], 11, { duration: 0.8 });
  }, [point?.lat, point?.lon, map]);
  return null;
}

export default function WorldMap({
  origin, destination, routes, selectedRoute, userLocation
}: {
  origin: Point | null;
  destination: Point | null;
  routes: Route[];
  selectedRoute: string;
  userLocation: Point | null;
}) {
  const center: [number, number] = origin
    ? [origin.lat, origin.lon]
    : userLocation ? [userLocation.lat, userLocation.lon] : [-14.235, -51.9253];

  return (
    <MapContainer center={center} zoom={origin ? 8 : 4} scrollWheelZoom={true} style={{ height: "340px", width: "100%" }}>
      <TileLayer
        attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
        url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
      />
      <Recenter point={origin || userLocation} />
      {routes.map(route => (
        <Polyline
          key={route.id}
          positions={route.geometry.coordinates.map(([lon, lat]) => [lat, lon] as [number, number])}
          pathOptions={{ color: route.id === selectedRoute ? "#2563eb" : "#91a4b8", weight: route.id === selectedRoute ? 6 : 3, opacity: route.id === selectedRoute ? 0.95 : 0.55 }}
        />
      ))}
      {origin && <CircleMarker center={[origin.lat, origin.lon]} radius={9} pathOptions={{ color: "#fff", weight: 3, fillColor: "#16845b", fillOpacity: 1 }}><Popup>{origin.label || "Saída"}</Popup></CircleMarker>}
      {destination && <CircleMarker center={[destination.lat, destination.lon]} radius={9} pathOptions={{ color: "#fff", weight: 3, fillColor: "#d94841", fillOpacity: 1 }}><Popup>{destination.label || "Destino"}</Popup></CircleMarker>}
      {userLocation && <CircleMarker center={[userLocation.lat, userLocation.lon]} radius={7} pathOptions={{ color: "#fff", weight: 3, fillColor: "#2563eb", fillOpacity: 1 }}><Popup>Localização deste celular</Popup></CircleMarker>}
    </MapContainer>
  );
}
   49