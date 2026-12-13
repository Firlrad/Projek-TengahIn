import React, { useEffect, useRef } from 'react';
import L from 'leaflet';

import { LINE_COLORS } from './brandColors';

const esc = (v) =>
  String(v ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

export default function MapView({
  participants = [],
  optimalPoint = { name: 'Dharmahusada', lat: -7.2685, lng: 112.76 },
  recommendations = [],
  radius = 800,
  focusedCafe = null,
  onSelectCafe,
  sidebarOpen = true,
}) {
  const mapContainerRef = useRef(null);
  const mapInstanceRef = useRef(null);
  const layerGroupRef = useRef(null);
  const initialCenterRef = useRef([optimalPoint.lat || -7.2685, optimalPoint.lng || 112.76]);
  const onSelectCafeRef = useRef(onSelectCafe);

  useEffect(() => {
    onSelectCafeRef.current = onSelectCafe;
  }, [onSelectCafe]);

  // Inisialisasi peta Leaflet
  useEffect(() => {
    if (!mapContainerRef.current) return;

    if (!mapInstanceRef.current) {
      const [initialLat, initialLng] = initialCenterRef.current;

      const map = L.map(mapContainerRef.current, {
        center: [initialLat, initialLng],
        zoom: 13,
        zoomControl: false,
      });

      // Basemap OpenStreetMap Tiles
      // OSM tiles, muted via CSS (.leaflet-tile-pane) so the route lines carry the colour
      L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
        maxZoom: 19,
        attribution: '&copy; OpenStreetMap contributors',
      }).addTo(map);

      // Posisi zoom control di pojok kanan atas
      L.control
        .zoom({
          position: 'topright',
        })
        .addTo(map);

      const layerGroup = L.layerGroup().addTo(map);
      layerGroupRef.current = layerGroup;
      mapInstanceRef.current = map;
    }

    return () => {
      if (mapInstanceRef.current) {
        mapInstanceRef.current.remove();
        mapInstanceRef.current = null;
      }
    };
  }, []);

  // Responsif terhadap pembukaan/penutupan sidebar dan perubahan ukuran kontainer
  useEffect(() => {
    if (mapInstanceRef.current) {
      const timer = setTimeout(() => {
        mapInstanceRef.current?.invalidateSize();
      }, 300);
      return () => clearTimeout(timer);
    }
  }, [sidebarOpen]);

  useEffect(() => {
    if (!mapContainerRef.current || !mapInstanceRef.current) return;
    const resizeObserver = new ResizeObserver(() => {
      mapInstanceRef.current?.invalidateSize();
    });
    resizeObserver.observe(mapContainerRef.current);
    return () => resizeObserver.disconnect();
  }, []);

  // Update Markers, Garis Rute, dan Radius ketika data berubah
  useEffect(() => {
    const map = mapInstanceRef.current;
    const layerGroup = layerGroupRef.current;
    if (!map || !layerGroup) return;

    layerGroup.clearLayers();

    const bounds = [];
    const optLat = optimalPoint.lat || -7.2685;
    const optLng = optimalPoint.lng || 112.76;
    bounds.push([optLat, optLng]);

    // 1. Lingkaran Radius Pencarian Tempat Kumpul
    L.circle([optLat, optLng], {
      radius: radius || 800,
      color: '#E5482A',
      fillColor: '#E5482A',
      fillOpacity: 0.06,
      weight: 2,
      dashArray: '8, 8',
    }).addTo(layerGroup);

    // 2. Pin Titik Temu Optimal (Emerald Glow Pin)
    const optimalIcon = L.divIcon({
      className: 'custom-optimal-marker',
      html: `
        <div style="position:relative;width:48px;height:48px;display:flex;align-items:center;justify-content:center;">
          <div class="pulse-ring" style="position:absolute;inset:0;border-radius:9999px;background:rgba(229,72,42,0.35);"></div>
          <div style="width:30px;height:30px;border-radius:9999px;background:#FBF8F2;border:5px solid #17150F;display:flex;align-items:center;justify-content:center;box-shadow:3px 3px 0 0 #17150F;">
            <div style="width:9px;height:9px;border-radius:9999px;background:#17150F;"></div>
          </div>
        </div>
      `,
      iconSize: [48, 48],
      iconAnchor: [24, 24],
    });

    const optimalMarker = L.marker([optLat, optLng], { icon: optimalIcon }).addTo(layerGroup);
    optimalMarker.bindPopup(`
      <div style="font-size: 12px; line-height: 1.45;">
        <div style="font-family: 'JetBrains Mono', monospace; font-size: 10px; font-weight: 700; color: #E5482A; letter-spacing: .08em;">TITIK TEMU</div>
        <strong style="font-size: 14px; color: #17150F;">${esc(optimalPoint.name || 'Dharmahusada, Surabaya')}</strong><br/>
        <span style="color: #6B6557; font-size: 11px;">Waktu tempuh paling seimbang buat semua</span>
      </div>
    `);

    // 3. Pin Peserta & Animasi Garis Rute Jalan Raya
    participants.forEach((p, idx) => {
      const sampleCoords = [
        [-7.28197, 112.79532], // ITS Sukolilo
        [-7.27138, 112.75882], // Unair Gubeng
        [-7.29745, 112.67568], // Pakuwon Barat
        [-7.2625, 112.7428],   // TP Pusat
        [-7.3328, 112.7351],   // UINSA Selatan
      ];
      const pLat = typeof p.lat === 'number' ? p.lat : sampleCoords[idx % sampleCoords.length][0];
      const pLng = typeof p.lng === 'number' ? p.lng : sampleCoords[idx % sampleCoords.length][1];
      bounds.push([pLat, pLng]);

      const markerColor = LINE_COLORS[idx % LINE_COLORS.length];

      // Garis Rute Animasi Bergerak (Dash Flow)
      L.polyline([[pLat, pLng], [optLat, optLng]], {
        color: markerColor,
        weight: 5,
        dashArray: '10, 8',
        opacity: 0.9,
        lineCap: 'round',
        className: 'animate-dash-flow',
      }).addTo(layerGroup);

      const pIcon = L.divIcon({
        className: 'custom-p-marker',
        html: `
          <div style="display:flex;flex-direction:column;align-items:center;cursor:pointer;">
            <div style="width:26px;height:26px;border-radius:9999px;background:${markerColor};border:3px solid #17150F;display:flex;align-items:center;justify-content:center;color:#fff;font:700 11px 'JetBrains Mono',monospace;">${idx + 1}</div>
            <span style="margin-top:3px;background:#17150F;color:#F3EEE3;border-radius:4px;font:600 10px 'Instrument Sans',sans-serif;padding:2px 6px;white-space:nowrap;">
              ${esc(p.name || `Teman ${idx + 1}`)}
            </span>
          </div>
        `,
        iconSize: [80, 48],
        iconAnchor: [40, 13],
      });

      const pMarker = L.marker([pLat, pLng], { icon: pIcon }).addTo(layerGroup);
      pMarker.bindPopup(`
        <div style="font-family: inherit; font-size: 12px;">
          <strong>${esc(p.name)}</strong><br/>
          <span style="color: #6B6557;">${esc(p.address || 'Titik berangkat')}</span>
        </div>
      `);
    });

    // 4. Pin Tempat / Kafe Rekomendasi
    recommendations.forEach((cafe, cIdx) => {
      const sampleOffsets = [
        [-0.002, -0.0015],
        [0.0018, 0.0022],
        [-0.003, 0.0028],
        [0.0025, -0.002],
        [0.001, -0.0032],
      ];
      const cLat = typeof cafe.lat === 'number' ? cafe.lat : (optLat + sampleOffsets[cIdx % sampleOffsets.length][0]);
      const cLng = typeof cafe.lng === 'number' ? cafe.lng : (optLng + sampleOffsets[cIdx % sampleOffsets.length][1]);

      const isFocused = focusedCafe?.name === cafe.name;

      const cafeIcon = L.divIcon({
        className: 'custom-cafe-marker',
        html: `
          <div style="width:${isFocused ? '34px' : '26px'};height:${isFocused ? '34px' : '26px'};border-radius:5px;background:${isFocused ? '#E5482A' : '#17150F'};color:#F3EEE3;border:2px solid ${isFocused ? '#17150F' : '#FBF8F2'};display:flex;align-items:center;justify-content:center;box-shadow:${isFocused ? '3px 3px 0 0 #17150F' : '0 2px 4px rgba(0,0,0,.25)'};transition:all .2s;">
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2"><path d="M18 8h1a4 4 0 0 1 0 8h-1"></path><path d="M2 8h16v9a4 4 0 0 1-4 4H6a4 4 0 0 1-4-4V8z"></path></svg>
          </div>
        `,
        iconSize: [34, 34],
        iconAnchor: [17, 17],
      });

      const cafeMarker = L.marker([cLat, cLng], { icon: cafeIcon }).addTo(layerGroup);
      cafeMarker.on('click', () => {
        if (onSelectCafeRef.current) onSelectCafeRef.current(cafe);
      });

      cafeMarker.bindPopup(`
        <div style="font-family: inherit; font-size: 12px; line-height: 1.4;">
          <strong style="color: #17150F; font-size: 13px;">${esc(cafe.name)}</strong><br/>
          <span style="font-family: 'JetBrains Mono', monospace; font-weight: 700;">${esc(cafe.score)}</span> · <span>${esc(cafe.dist)}</span><br/>
          <span style="color: #6B6557; font-size: 11px;">${esc(cafe.note)}</span>
        </div>
      `);
    });

    // 5. Fit bounds jika ada lebih dari 1 titik dan tidak sedang fokus ke kafe tertentu
    if (!focusedCafe && bounds.length > 1) {
      map.fitBounds(bounds, { padding: [50, 50], maxZoom: 15 });
    }
  }, [participants, optimalPoint, recommendations, radius, focusedCafe]);

  // Efek terbang/pan ketika salah satu kartu kafe diklik
  const optLatForFly = optimalPoint.lat || -7.2685;
  const optLngForFly = optimalPoint.lng || 112.76;
  useEffect(() => {
    const map = mapInstanceRef.current;
    if (!map || !focusedCafe) return;

    const targetLat = typeof focusedCafe.lat === 'number' ? focusedCafe.lat : optLatForFly;
    const targetLng = typeof focusedCafe.lng === 'number' ? focusedCafe.lng : optLngForFly;

    map.flyTo([targetLat, targetLng], 16, { duration: 1.2 });
  }, [focusedCafe, optLatForFly, optLngForFly]);

  return (
    <div className="w-full h-full relative overflow-hidden select-none">
      <div ref={mapContainerRef} className="w-full h-full min-h-[300px]" style={{ zIndex: 1 }} />
    </div>
  );
}
