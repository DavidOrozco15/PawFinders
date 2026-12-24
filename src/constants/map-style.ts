import type { MapStyleElement } from 'react-native-maps';

/** Google Maps con los colores de las pantallas aprobadas y sin negocios, que tapan los reportes. */
export const mapStyle: MapStyleElement[] = [
  { featureType: 'landscape', elementType: 'geometry', stylers: [{ color: '#EDE9DC' }] },
  { featureType: 'road', elementType: 'geometry.fill', stylers: [{ color: '#FFFFFF' }] },
  { featureType: 'road', elementType: 'geometry.stroke', stylers: [{ color: '#DDD7C6' }] },
  { featureType: 'road.arterial', elementType: 'geometry.fill', stylers: [{ color: '#FBE3A0' }] },
  { featureType: 'road.highway', elementType: 'geometry.fill', stylers: [{ color: '#FBE3A0' }] },
  { featureType: 'water', elementType: 'geometry', stylers: [{ color: '#A5E3E0' }] },
  { featureType: 'poi.park', elementType: 'geometry', stylers: [{ color: '#A9DDCB' }] },
  { featureType: 'landscape.natural', elementType: 'geometry', stylers: [{ color: '#D3E8DA' }] },
  { featureType: 'poi.business', stylers: [{ visibility: 'off' }] },
  { featureType: 'transit', stylers: [{ visibility: 'off' }] },
  { elementType: 'labels.text.fill', stylers: [{ color: '#3F5552' }] },
  { elementType: 'labels.text.stroke', stylers: [{ color: '#F7F5EE' }] },
];

/** Sin conexión el mapa pierde el color. */
export const offlineMapStyle: MapStyleElement[] = [
  ...mapStyle,
  { stylers: [{ saturation: -100 }] },
];
