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

// Hill Climbing memanggil OSRM puluhan kali, jadi butuh waktu jauh lebih lama dari health check.
const CALCULATE_TIMEOUT_MS = 180000;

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
    return {
      name: p.name,
      dist: `${Math.round(p.distance_meters)} m`,
      score: `${Math.round(p.score)}% Match`,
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
// Jika backend gagal, otomatis beralih ke simulasi dan mengembalikan alasan kegagalannya.
export const calculateWithFallback = async (payload, forceSimulation = false) => {
  let fallbackReason = null;

  if (!forceSimulation) {
    try {
      const response = await apiClient.post('/api/find-meeting-point', toBackendRequest(payload), {
        timeout: CALCULATE_TIMEOUT_MS,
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
      fallbackReason =
        err.code === 'ECONNABORTED'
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
  await new Promise((res) => setTimeout(res, 850));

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

  // Hitung jarak jalan raya estimasi (faktor rute darat ~1.3x jarak lurus)
  const participantRoutes = payload.participants.map((p, idx) => {
    const pLat = typeof p.lat === 'number' ? p.lat : optLat + (Math.random() - 0.5) * 0.04;
    const pLng = typeof p.lng === 'number' ? p.lng : optLng + (Math.random() - 0.5) * 0.04;

    const straightDist = calculateHaversineKm(pLat, pLng, optLat, optLng);
    const roadDist = Math.max(0.7, parseFloat((straightDist * 1.35).toFixed(1)));
    
    // Kecepatan motor perkotaan rata-rata 25-30 km/jam + lampu merah 3-4 menit
    const durationMin = Math.max(6, Math.round((roadDist / 26) * 60 + 3));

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

  // Daftar nama tempat rekomendasi dinamis berpusat di titik optimal
  const cafeTemplates = [
    { name: 'Historica Coffee & Pastry', note: 'Wi-Fi 100 Mbps · Stopkontak tiap meja · Tenang', score: '95% Match' },
    { name: 'Kopi Nalar Co-Working', note: 'Ruang diskusi lega · Parkir motor/mobil luas · Buka 24 Jam', score: '92% Match' },
    { name: 'Teras Senja Cafe', note: 'Harga mahasiswa (< 20rb) · Buka sampai 23.00 · Outdoor adem', score: '89% Match' },
    { name: 'Oost Koffie & Space', note: 'Area indoor AC dingin & outdoor banyak colokan', score: '86% Match' },
    { name: 'Titik Temu Mahasiswa', note: 'Menu kopi & camilan terjangkau · Dekat akses jalan utama', score: '83% Match' },
  ];

  const recommendations = cafeTemplates.map((item, idx) => {
    const offsets = [
      [-0.002, -0.0015],
      [0.0018, 0.0022],
      [-0.003, 0.0028],
      [0.0025, -0.002],
      [0.001, -0.0032],
    ];
    const cLat = optLat + offsets[idx % offsets.length][0];
    const cLng = optLng + offsets[idx % offsets.length][1];
    const distMeter = Math.round(calculateHaversineKm(optLat, optLng, cLat, cLng) * 1000);

    return {
      name: item.name,
      dist: `${distMeter} m`,
      score: item.score,
      note: item.note,
      lat: cLat,
      lng: cLng,
      x: 50 + offsets[idx % offsets.length][1] * 3000,
      y: 50 + offsets[idx % offsets.length][0] * 3000,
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
