import axios from 'axios';

const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || 'http://127.0.0.1:8000';

export const apiClient = axios.create({
  baseURL: API_BASE_URL,
  headers: {
    'Content-Type': 'application/json',
  },
  timeout: 5000,
});

export const checkHealth = async () => {
  try {
    const response = await apiClient.get('/');
    return response.data;
  } catch (err) {
    return { status: 'offline', error: err.message };
  }
};

export const calculateMeetingPoint = async (payload) => {
  try {
    const response = await apiClient.post('/api/find-meeting-point', payload);
    return response.data;
  } catch {
    const response = await apiClient.post('/api/calculate-meeting-point', payload);
    return response.data;
  }
};

// Reverse geocoding helper via OpenStreetMap Nominatim
export const reverseGeocode = async (lat, lng) => {
  try {
    const res = await fetch(
      `https://nominatim.openstreetmap.org/reverse?format=json&lat=${lat}&lon=${lng}`,
      { headers: { 'Accept-Language': 'id' } }
    );
    const data = await res.json();
    if (data?.display_name) {
      return data.display_name.split(',').slice(0, 3).join(',');
    }
  } catch {
    // fallback
  }
  return `Area Sekitar (${lat.toFixed(4)}, ${lng.toFixed(4)})`;
};

// Hitung jarak Haversine (km)
const calculateHaversineKm = (lat1, lon1, lat2, lon2) => {
  const R = 6371;
  const dLat = ((lat2 - lat1) * Math.PI) / 180;
  const dLon = ((lon2 - lon1) * Math.PI) / 180;
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos((lat1 * Math.PI) / 180) *
      Math.cos((lat2 * Math.PI) / 180) *
      Math.sin(dLon / 2) *
      Math.sin(dLon / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return R * c;
};

// Setelah optimasi batch OSRM, backend normalnya selesai dalam 2–10 detik.
const CALCULATE_TIMEOUT_MS = 35000;

const SIMULATION_PLACES_BY_CATEGORY = {
  cafe: [
    {
      name: 'Historica Coffee & Pastry',
      note: 'Wi-Fi 100 Mbps · Stopkontak tiap meja · Tenang',
      tags: ['wifi', 'colokan'],
      baseScore: 95,
    },
    {
      name: 'Kopi Nalar Co-Working',
      note: 'Ruang diskusi lega · Banyak colokan · Buka 24 Jam',
      tags: ['wifi', 'colokan', 'midnight'],
      baseScore: 92,
    },
    {
      name: 'Teras Senja Cafe',
      note: 'Harga mahasiswa (< 25rb) · Buka sampai 23.00 · Outdoor adem',
      tags: ['budget', 'wifi', 'midnight'],
      baseScore: 89,
    },
    {
      name: 'Oost Koffie & Space',
      note: 'Area indoor AC dingin & outdoor banyak colokan',
      tags: ['colokan', 'wifi'],
      baseScore: 86,
    },
    {
      name: 'Titik Temu Mahasiswa',
      note: 'Menu kopi & camilan terjangkau (< 25rb) · Dekat jalan utama',
      tags: ['budget', 'colokan'],
      baseScore: 83,
    },
  ],
  restaurant: [
    {
      name: 'Warung Makan Mbak Yanti',
      note: 'Paket nasi mahasiswa (< 25rb) · Meja besar buat rame-rame',
      tags: ['budget'],
      baseScore: 94,
    },
    {
      name: 'Dapur Kayu Bistro & Wi-Fi',
      note: 'Wi-Fi stabil · Banyak colokan · Buka sampai 23.00',
      tags: ['wifi', 'colokan', 'midnight'],
      baseScore: 91,
    },
    {
      name: 'Bakmi & Kopi Sentral',
      note: 'Harga ramah kantong (< 25rb) · Buka 24 jam · Parkir luas',
      tags: ['budget', 'midnight'],
      baseScore: 88,
    },
    {
      name: 'Kedai Nusantara Tengah Kota',
      note: 'Porsi sharing · Wi-Fi kencang · Stopkontak di sudut ruangan',
      tags: ['wifi', 'colokan'],
      baseScore: 85,
    },
    {
      name: 'Sate & Soto Cak Haris',
      note: 'Favorit mahasiswa (< 25rb) · Buka sampai tengah malam',
      tags: ['budget', 'midnight'],
      baseScore: 82,
    },
  ],
  park: [
    {
      name: 'Taman Bungkul Surabaya',
      note: 'Gratis (< 25rb) · Wi-Fi publik area · Terbuka 24 jam',
      tags: ['budget', 'wifi', 'midnight'],
      baseScore: 95,
    },
    {
      name: 'Taman Apsari Pusat Kota',
      note: 'Gratis (< 25rb) · Teduh & banyak bangku duduk · Buka 24 jam',
      tags: ['budget', 'midnight'],
      baseScore: 91,
    },
    {
      name: 'Taman Prestasi Tepi Sungai',
      note: 'Gratis (< 25rb) · Area rindang & spot kumpul santai',
      tags: ['budget', 'wifi'],
      baseScore: 88,
    },
    {
      name: 'Taman Ekspresi Genteng',
      note: 'Gratis (< 25rb) · Dekat halte · Nyaman buat diskusi sore',
      tags: ['budget'],
      baseScore: 85,
    },
    {
      name: 'Hutan Kota & Taman Sejuk',
      note: 'Gratis (< 25rb) · Akses 24 jam · Suasana tenang',
      tags: ['budget', 'midnight'],
      baseScore: 82,
    },
  ],
};

const fairnessLabel = (diffMinutes) => {
  if (diffMinutes > 8) return 'Cukup Adil';
  if (diffMinutes > 5) return 'Adil';
  return 'Sangat Adil';
};

// Ubah state frontend ke format MeetingPointRequest milik backend (schemas.py)
const toBackendRequest = (payload) => {
  const tags = payload.preferences || [];
  return {
    participants: payload.participants
      .filter((p) => typeof p.lat === 'number' && typeof p.lng === 'number')
      .map((p, idx) => ({
        id: String(p.id ?? idx + 1),
        name: p.name || `Teman ${idx + 1}`,
        address: p.address || null,
        location: { lat: p.lat, lng: p.lng },
      })),
    transport_mode: payload.transportMode || 'driving',
    category: payload.category || 'cafe',
    radius: payload.radius || 800,
    // Kunci yang dibaca rank_places() di scoring.py
    preferences: {
      power_sockets: tags.includes('colokan'),
      wifi: tags.includes('wifi'),
      budget_friendly: tags.includes('budget'),
      open_24h: tags.includes('midnight'),
    },
  };
};

// Ubah MeetingPointResponse backend ke bentuk yang dipakai Workspace & MapView
const fromBackendResponse = (data, payload) => {
  const opt = data.optimal_point;

  const routes = (data.participant_routes || []).map((r, idx) => {
    const source = payload.participants.find((p) => String(p.id) === r.participant_id) || payload.participants[idx] || {};
    const mins = Math.max(1, Math.round(r.duration_minutes));
    return {
      id: r.participant_id,
      name: r.participant_name,
      address: source.address || 'Lokasi',
      duration: `${mins} mnt`,
      distance: `${r.distance_km.toFixed(1)} km`,
      distNum: r.distance_km,
      durationNum: mins,
      polyline: r.polyline,
    };
  });

  const durations = routes.map((r) => r.durationNum);
  const minDur = durations.length ? Math.min(...durations) : 0;
  const maxDur = durations.length ? Math.max(...durations) : 0;
  const maxDiff = maxDur - minDur;

  const recommendations = (data.recommendations || []).map((p) => {
    const facilities = [
      p.has_wifi && 'Wi-Fi',
      p.has_power_sockets && 'Colokan',
      p.is_budget_friendly && 'Ramah kantong',
      p.is_24_hours && 'Buka 24 jam',
    ].filter(Boolean);
    const dLat = p.lat - opt.lat;
    const dLng = p.lng - opt.lng;
    const travelInfo =
      typeof p.time_disparity_minutes === 'number'
        ? `Selisih ${p.time_disparity_minutes.toLocaleString('id-ID')} mnt · terlama ${Math.round(p.max_travel_minutes)} mnt`
        : null;
    return {
      name: p.name,
      dist: `${Math.round(p.distance_meters)} m`,
      score: `${Math.round(p.score)}% Match`,
      travelInfo,
      // Alamat OSM panjang sekali; cukup jalan + kelurahan (bagian setelah nama tempat)
      note: [
        facilities.join(' · ') || 'Fasilitas belum tercatat di OpenStreetMap',
        p.address?.split(',').map((s) => s.trim()).filter((s) => s && s !== p.name && !/^RW\s/.test(s)).slice(0, 2).join(', '),
      ].filter(Boolean).join(' — '),
      tags: [
        p.has_power_sockets && 'colokan',
        p.has_wifi && 'wifi',
        p.is_budget_friendly && 'budget',
        p.is_24_hours && 'midnight',
      ].filter(Boolean),
      lat: p.lat,
      lng: p.lng,
      x: 50 + dLng * 3000,
      y: 50 + dLat * 3000,
    };
  });

  return {
    optimal_point: {
      name: opt.name,
      lat: opt.lat,
      lng: opt.lng,
      fairness_score: fairnessLabel(maxDiff),
      max_diff_minutes: maxDiff,
      min_duration_minutes: minDur,
      max_duration_minutes: maxDur,
    },
    participant_routes: routes,
    recommendations,
  };
};

// Mode Cerdas: Mencoba menghubungkan ke backend terlebih dahulu.
// Jika backend gagal/dibatalkan, otomatis beralih ke simulasi dan mengembalikan alasan kegagalannya.
export const calculateWithFallback = async (payload, forceSimulation = false, options = {}) => {
  let fallbackReason = null;

  if (!forceSimulation) {
    try {
      const response = await apiClient.post('/api/find-meeting-point', toBackendRequest(payload), {
        timeout: CALCULATE_TIMEOUT_MS,
        signal: options.signal,
      });
      if (response?.data?.optimal_point) {
        return {
          data: fromBackendResponse(response.data, payload),
          isSimulated: false,
        };
      }
      fallbackReason = 'Respons backend tidak lengkap.';
    } catch (err) {
      const detail = err.response?.data?.detail;
      const isCanceled = err.code === 'ERR_CANCELED' || err.name === 'CanceledError';
      fallbackReason = isCanceled
        ? 'Pencarian backend dibatalkan.'
        : err.code === 'ECONNABORTED'
          ? 'Backend terlalu lama merespons.'
          : typeof detail === 'string'
            ? detail
            : err.response
              ? `Backend menolak permintaan (HTTP ${err.response.status}).`
              : 'Backend tidak bisa dihubungi.';
      console.warn('Backend gagal, beralih ke Mode Simulasi:', err.message, detail);
    }
  }

  // Simulasi kalkulasi alami dengan jeda proses halus
  await new Promise((res) => setTimeout(res, 650));

  // Hitung koordinat centroid geometris riil dari peserta
  const validParticipants = payload.participants.filter(
    (p) => typeof p.lat === 'number' && typeof p.lng === 'number'
  );

  let optLat = -7.2685;
  let optLng = 112.76;

  if (validParticipants.length > 0) {
    optLat = validParticipants.reduce((acc, p) => acc + p.lat, 0) / validParticipants.length;
    optLng = validParticipants.reduce((acc, p) => acc + p.lng, 0) / validParticipants.length;
  }

  const mode = payload.transportMode || 'driving';
  const modeSpeedKmh = mode === 'walking' ? 5 : mode === 'cycling' ? 14 : 26;
  const overheadMins = mode === 'walking' ? 1 : mode === 'cycling' ? 2 : 3;

  // Hitung jarak jalan raya estimasi (faktor rute darat ~1.35x jarak lurus)
  const participantRoutes = payload.participants.map((p, idx) => {
    const pLat = typeof p.lat === 'number' ? p.lat : optLat + (Math.random() - 0.5) * 0.04;
    const pLng = typeof p.lng === 'number' ? p.lng : optLng + (Math.random() - 0.5) * 0.04;

    const straightDist = calculateHaversineKm(pLat, pLng, optLat, optLng);
    const roadDist = Math.max(0.4, parseFloat((straightDist * 1.35).toFixed(1)));
    const durationMin = Math.max(4, Math.round((roadDist / modeSpeedKmh) * 60 + overheadMins));

    return {
      id: p.id || idx + 1,
      name: p.name || `Teman ${idx + 1}`,
      address: p.address || 'Titik Berangkat',
      lat: pLat,
      lng: pLng,
      duration: `${durationMin} mnt`,
      distance: `${roadDist} km`,
      distNum: roadDist,
      durationNum: durationMin,
    };
  });

  const durations = participantRoutes.map((r) => r.durationNum);
  const minDur = Math.min(...durations);
  const maxDur = Math.max(...durations);
  const maxDiff = maxDur - minDur;

  let fairnessRating = 'Sangat Adil';
  if (maxDiff > 8) fairnessRating = 'Cukup Adil';
  else if (maxDiff > 5) fairnessRating = 'Adil';

  const selectedCategory = payload.category || 'cafe';
  const templates = SIMULATION_PLACES_BY_CATEGORY[selectedCategory] || SIMULATION_PLACES_BY_CATEGORY.cafe;
  const requestedTags = Array.isArray(payload.preferences) ? payload.preferences : [];
  const searchRadiusMeters = Number(payload.radius) || 800;

  // Skala jarak tempat simulasi agar proporsional dengan radius pilihan user (20% - 85% radius)
  const unitOffsets = [
    [-0.28, -0.21],
    [0.32, 0.36],
    [-0.5, 0.45],
    [0.55, -0.38],
    [0.24, -0.74],
  ];
  const radiusDegLat = searchRadiusMeters / 111320;
  const radiusDegLng = searchRadiusMeters / (111320 * Math.cos((optLat * Math.PI) / 180));

  const scoredTemplates = templates.map((item, idx) => {
    const matchedCount = requestedTags.filter((t) => item.tags.includes(t)).length;
    const tagBonus = requestedTags.length ? (matchedCount / requestedTags.length) * 10 - (requestedTags.length - matchedCount) * 3 : 0;
    const computedScore = Math.max(60, Math.min(99, Math.round(item.baseScore + tagBonus - idx)));
    return { ...item, computedScore, matchedCount, origIdx: idx };
  });

  scoredTemplates.sort((a, b) => b.computedScore - a.computedScore || a.origIdx - b.origIdx);

  const recommendations = scoredTemplates.map((item, idx) => {
    const [oy, ox] = unitOffsets[idx % unitOffsets.length];
    const cLat = optLat + oy * radiusDegLat;
    const cLng = optLng + ox * radiusDegLng;
    const distMeter = Math.min(
      searchRadiusMeters,
      Math.max(80, Math.round(calculateHaversineKm(optLat, optLng, cLat, cLng) * 1000))
    );

    return {
      name: item.name,
      dist: `${distMeter} m`,
      score: `${item.computedScore}% Match`,
      note: item.note,
      tags: item.tags,
      lat: cLat,
      lng: cLng,
      x: 50 + ox * 35,
      y: 50 + oy * 35,
    };
  });

  // Tentukan nama wilayah titik tengah
  let optimalAreaName = 'Dharmahusada';
  if (optLng < 112.7) optimalAreaName = 'Mayjend Sungkono, Surabaya Barat';
  else if (optLng > 112.78) optimalAreaName = 'Kertajaya, Surabaya Timur';
  else if (optLat < -7.31) optimalAreaName = 'Wonokromo, Surabaya Selatan';
  else if (optLat > -7.25) optimalAreaName = 'Perak, Surabaya Utara';
  else optimalAreaName = 'Gubeng / Tegalsari, Surabaya Pusat';

  return {
    isSimulated: true,
    fallbackReason,
    data: {
      optimal_point: {
        name: optimalAreaName,
        lat: optLat,
        lng: optLng,
        fairness_score: fairnessRating,
        max_diff_minutes: maxDiff,
        min_duration_minutes: minDur,
        max_duration_minutes: maxDur,
      },
      participant_routes: participantRoutes,
      recommendations,
    },
  };
};
