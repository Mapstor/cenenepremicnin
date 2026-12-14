'use client';
// Small street map with one sale's location (sale pages).
import { useEffect, useRef } from 'react';
import 'maplibre-gl/dist/maplibre-gl.css';

const STYLE_URL = 'https://tiles.openfreemap.org/styles/positron';
const FALLBACK = { version: 8 as const, sources: {}, layers: [{ id: 'bg', type: 'background' as const, paint: { 'background-color': '#eef0f3' } }] };

export default function SaleMap({ lat, lon }: { lat: number; lon: number }) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    let map: import('maplibre-gl').Map | null = null;
    let cancelled = false;
    (async () => {
      const lib = await import('maplibre-gl');
      if (cancelled || !ref.current) return;
      map = new lib.Map({
        container: ref.current, style: STYLE_URL, center: [lon, lat], zoom: 15.5, cooperativeGestures: true,
        dragRotate: false, pitchWithRotate: false, touchPitch: false,
        attributionControl: { compact: true, customAttribution: 'Prodaje: Geodetska uprava RS' },
        locale: {
          'NavigationControl.ZoomIn': 'Povečaj', 'NavigationControl.ZoomOut': 'Pomanjšaj', 'Popup.Close': 'Zapri',
          'CooperativeGesturesHandler.WindowsHelpText': 'Za povečavo zemljevida držite Ctrl in vrtite kolešček',
          'CooperativeGesturesHandler.MacHelpText': 'Za povečavo zemljevida držite ⌘ in vrtite kolešček',
          'CooperativeGesturesHandler.MobileHelpText': 'Zemljevid premikate z dvema prstoma',
        },
      });
      map.addControl(new lib.NavigationControl({ showCompass: false }), 'top-right');
      let styled = false;
      const t = window.setTimeout(() => { if (!styled) map?.setStyle(FALLBACK); }, 7000);
      map.on('style.load', () => {
        styled = true;
        window.clearTimeout(t);
        if (!map || map.getSource('pt')) return;
        map.addSource('pt', { type: 'geojson', data: { type: 'Feature', properties: {}, geometry: { type: 'Point', coordinates: [lon, lat] } } });
        map.addLayer({ id: 'pt', type: 'circle', source: 'pt', paint: { 'circle-radius': 9, 'circle-color': '#e0502a', 'circle-stroke-color': '#fff', 'circle-stroke-width': 3 } });
      });
    })();
    return () => { cancelled = true; map?.remove(); };
  }, [lat, lon]);
  return <div ref={ref} style={{ height: 320, background: '#eef0f3', border: '1px solid #d3d8e0' }} role="region" aria-label="Lokacija prodaje na zemljevidu" />;
}
