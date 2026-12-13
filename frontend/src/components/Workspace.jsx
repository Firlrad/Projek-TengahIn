import React, { useState, useEffect, useRef } from 'react';
import {
  MapPin,
  Car,
  Bike,
  Footprints,
  Coffee,
  UtensilsCrossed,
  Trees,
  Search,
  Crosshair,
  Trash2,
  Plus,
  ArrowLeft,
  X,
  Check,
  Copy,
  ArrowUpRight,
  AlertCircle,
  Zap,
  Wifi,
  Moon,
  Wallet,
  Clock,
  Fuel,
  PanelLeftClose,
  PanelLeft,
  Loader2,
  HelpCircle,
  ArrowRight
} from 'lucide-react';
import { calculateWithFallback, reverseGeocode } from '../services/api';
import MapView from './MapView';
import { Logo } from './brand';
import { LINE_COLORS } from './brandColors';

const SURABAYA_SUGGESTIONS = [
  { name: 'ITS Sukolilo, Surabaya Timur', lat: -7.28197, lng: 112.79532 },
  { name: 'Unair Kampus B, Gubeng', lat: -7.27138, lng: 112.75882 },
  { name: 'Pakuwon Mall, Surabaya Barat', lat: -7.29745, lng: 112.67568 },
  { name: 'Tunjungan Plaza, Surabaya Pusat', lat: -7.2625, lng: 112.7428 },
  { name: 'UINSA Kampus Ahmad Yani, Surabaya Selatan', lat: -7.3328, lng: 112.7351 },
  { name: 'Universitas Ciputra, CitraLand', lat: -7.2891, lng: 112.6325 },
  { name: 'Royal Plaza, Wonokromo', lat: -7.3094, lng: 112.7348 }
];

const DEFAULT_RECOMMENDATIONS = [
  {
    name: 'Historica Coffee & Pastry',
    dist: '180 m',
    score: '94% Match',
    note: 'Wi-Fi 100 Mbps · Stopkontak tiap meja · Tenang',
    tags: ['colokan', 'wifi', 'budget'],
    lat: -7.2721,
    lng: 112.7485,
    x: 44,
    y: 42
  },
  {
    name: 'Kopi Nalar Dharmahusada',
    dist: '260 m',
    score: '91% Match',
    note: 'Ruang diskusi lega · Parkir motor/mobil luas · Buka 24 Jam',
    tags: ['colokan', 'wifi', 'midnight'],
    lat: -7.269,
    lng: 112.763,
    x: 54,
    y: 46
  },
  {
    name: 'Teras Kertajaya Coffee',
    dist: '340 m',
    score: '88% Match',
    note: 'Harga mahasiswa (< 20rb) · Buka sampai 23.00 · Outdoor adem',
    tags: ['budget', 'wifi', 'midnight'],
    lat: -7.278,
    lng: 112.768,
    x: 41,
    y: 53
  },
  {
    name: 'Oost Koffie & Eatery',
    dist: '490 m',
    score: '85% Match',
    note: 'Area indoor AC dingin & outdoor banyak colokan',
    tags: ['colokan', 'wifi'],
    lat: -7.263,
    lng: 112.752,
    x: 50,
    y: 38
  },
  {
    name: 'Jokopi Gubeng Airlangga',
    dist: '620 m',
    score: '82% Match',
    note: 'Menu kopi ramah kantong · Dekat halte Suroboyo Bus',
    tags: ['budget', 'colokan'],
    lat: -7.267,
    lng: 112.754,
    x: 46,
    y: 58
  }
];

let uniqueIdCounter = 0;
const createUniqueId = (prefix = 'id') => {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return `${prefix}-${crypto.randomUUID()}`;
  }
  uniqueIdCounter += 1;
  return `${prefix}-${uniqueIdCounter}`;
};

const DEFAULT_PARTICIPANTS = [
  { id: 1, name: 'Raka', address: 'ITS Sukolilo, Surabaya Timur', color: 'bg-indigo-600', lat: -7.28197, lng: 112.79532 },
  { id: 2, name: 'Sinta', address: 'Unair Kampus B, Gubeng', color: 'bg-amber-500', lat: -7.27138, lng: 112.75882 },
  { id: 3, name: 'Dimas', address: 'Pakuwon Mall, Surabaya Barat', color: 'bg-rose-500', lat: -7.29745, lng: 112.67568 }
];

const DEFAULT_CALCULATION_RESULT = {
  optimalPoint: 'Dharmahusada',
  optimalLat: -7.2685,
  optimalLng: 112.76,
  fairnessScore: 'Sangat Adil',
  timeDiff: '3 menit',
  minDuration: '11 menit',
  maxDuration: '14 menit',
  routes: [
    { name: 'Raka (ITS Sukolilo)', duration: '12 mnt', distance: '4.2 km', distNum: 4.2, color: 'bg-indigo-600' },
    { name: 'Sinta (Unair Kampus B)', duration: '11 mnt', distance: '3.1 km', distNum: 3.1, color: 'bg-amber-500' },
    { name: 'Dimas (Pakuwon Mall)', duration: '14 mnt', distance: '6.4 km', distNum: 6.4, color: 'bg-rose-500' }
  ],
  recommendations: DEFAULT_RECOMMENDATIONS
};

const WORKSPACE_DRAFT_KEY = 'tengahin_workspace_draft';

const readWorkspaceDraft = () => {
  try {
    const raw = sessionStorage.getItem(WORKSPACE_DRAFT_KEY);
    return raw ? JSON.parse(raw) : {};
  } catch {
    return {};
  }
};

export default function Workspace({ onBackToHome, backendStatus }) {
  // Navigation & Layout states
  const [activeTab, setActiveTab] = useState('input'); // 'input' | 'results' | 'history'
  const [sidebarOpen, setSidebarOpen] = useState(true); // Toggleable sidebar
  const [mapViewMode, setMapViewMode] = useState('leaflet'); // 'leaflet' | 'vector'
  const [isLoading, setIsLoading] = useState(false);
  const [showAiModal, setShowAiModal] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');
  const [copiedToast, setCopiedToast] = useState(false);

  // Simulation Mode state
  const [forceSimulation, setForceSimulation] = useState(() => {
    const draft = readWorkspaceDraft();
    return typeof draft.forceSimulation === 'boolean'
      ? draft.forceSimulation
      : backendStatus !== 'healthy';
  });

  // Preferences state
  const [transportMode, setTransportMode] = useState(() => readWorkspaceDraft().transportMode || 'driving');
  const [category, setCategory] = useState(() => readWorkspaceDraft().category || 'cafe');
  const [radius, setRadius] = useState(() => readWorkspaceDraft().radius || 800);
  const [selectedStudentTags, setSelectedStudentTags] = useState(() => {
    const tags = readWorkspaceDraft().selectedStudentTags;
    return Array.isArray(tags) ? tags : ['colokan', 'wifi'];
  });

  // Participants state (with real coordinates)
  const [participants, setParticipants] = useState(() => {
    const savedParticipants = readWorkspaceDraft().participants;
    return Array.isArray(savedParticipants) && savedParticipants.length >= 2
      ? savedParticipants
      : DEFAULT_PARTICIPANTS;
  });
  const [activeSuggestionIdx, setActiveSuggestionIdx] = useState(null);
  const [liveGeocodeResults, setLiveGeocodeResults] = useState([]);
  const [isSearchingGeocode, setIsSearchingGeocode] = useState(false);
  const [locatingIdx, setLocatingIdx] = useState(null);
  const debounceTimerRef = useRef(null);
  const abortControllerRef = useRef(null);
  const gpsTimerRef = useRef(null);

  // Calculation Results state
  const [calculationResult, setCalculationResult] = useState(DEFAULT_CALCULATION_RESULT);

  // History state (saved in localStorage)
  const [historySessions, setHistorySessions] = useState(() => {
    try {
      const saved = localStorage.getItem('tengahin_history_sessions');
      return saved ? JSON.parse(saved) : [
        {
          id: 'sample-1',
          date: 'Hari ini, 19.30',
          participantCount: 3,
          participants: DEFAULT_PARTICIPANTS,
          optimalPoint: 'Dharmahusada',
          topCafe: 'Historica Coffee & Pastry',
          timeDiff: 'Beda 3 menit',
          result: DEFAULT_CALCULATION_RESULT
        }
      ];
    } catch {
      return [];
    }
  });

  // Map state
  const [focusedCafe, setFocusedCafe] = useState(null);
  const [mapScale, setMapScale] = useState(1);
  const [mapTranslate, setMapTranslate] = useState({ x: 0, y: 0 });

  // Escape key for modal
  useEffect(() => {
    const handleKeyDown = (e) => {
      if (e.key === 'Escape' && showAiModal) {
        setShowAiModal(false);
      }
    };
    if (showAiModal) {
      document.body.style.overflow = 'hidden';
      window.addEventListener('keydown', handleKeyDown);
    } else {
      document.body.style.overflow = '';
    }
    return () => {
      document.body.style.overflow = '';
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [showAiModal]);

  // Save workspace draft to sessionStorage so navigating back to home keeps user input
  useEffect(() => {
    try {
      sessionStorage.setItem(
        WORKSPACE_DRAFT_KEY,
        JSON.stringify({
          participants,
          transportMode,
          category,
          radius,
          selectedStudentTags,
          forceSimulation
        })
      );
    } catch {
      // ignore storage errors
    }
  }, [participants, transportMode, category, radius, selectedStudentTags, forceSimulation]);

  // Save history to localStorage
  useEffect(() => {
    try {
      localStorage.setItem('tengahin_history_sessions', JSON.stringify(historySessions));
    } catch (e) {
      console.warn('Gagal menyimpan riwayat ke localStorage:', e);
    }
  }, [historySessions]);

  // Cleanup timers / pending requests on unmount
  useEffect(() => {
    return () => {
      if (gpsTimerRef.current) clearTimeout(gpsTimerRef.current);
      if (abortControllerRef.current) abortControllerRef.current.abort();
    };
  }, []);

  // Click outside to close address suggestions
  useEffect(() => {
    const handleClickOutside = (e) => {
      if (!e.target.closest('.address-input-wrapper')) {
        setActiveSuggestionIdx(null);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  // Participant handlers
  const updateParticipant = (index, field, value) => {
    setParticipants((prev) => {
      const next = [...prev];
      next[index] = { ...next[index], [field]: value };
      return next;
    });
    setErrorMessage('');
  };

  // Live Geocoding search using Nominatim OpenStreetMap (Debounced)
  const handleAddressTyping = (idx, text) => {
    updateParticipant(idx, 'address', text);

    if (debounceTimerRef.current) clearTimeout(debounceTimerRef.current);

    if (text.trim().length >= 3) {
      setIsSearchingGeocode(true);
      debounceTimerRef.current = setTimeout(async () => {
        try {
          const res = await fetch(
            `https://nominatim.openstreetmap.org/search?format=json&q=${encodeURIComponent(
              text
            )}&countrycodes=id&limit=4`,
            { headers: { 'Accept-Language': 'id' } }
          );
          const data = await res.json();
          setLiveGeocodeResults(
            data.map((item) => ({
              name: item.display_name.split(',').slice(0, 3).join(','),
              lat: parseFloat(item.lat),
              lng: parseFloat(item.lon)
            }))
          );
        } catch {
          // Graceful fallback to local suggestions
          setLiveGeocodeResults([]);
        } finally {
          setIsSearchingGeocode(false);
        }
      }, 500);
    } else {
      setLiveGeocodeResults([]);
      setIsSearchingGeocode(false);
    }
  };

  const handlePickAddress = (idx, item) => {
    setParticipants((prev) => {
      const next = [...prev];
      next[idx] = {
        ...next[idx],
        address: item.name,
        lat: item.lat,
        lng: item.lng
      };
      return next;
    });
    setActiveSuggestionIdx(null);
    setLiveGeocodeResults([]);
  };

  const addParticipant = () => {
    const colors = ['bg-indigo-600', 'bg-amber-500', 'bg-rose-500', 'bg-emerald-600', 'bg-sky-500', 'bg-purple-600'];
    setParticipants((prev) => [
      ...prev,
      {
        id: createUniqueId('p'),
        name: `Teman ${prev.length + 1}`,
        address: '',
        color: colors[prev.length % colors.length],
        lat: -7.27 + (Math.random() - 0.5) * 0.05,
        lng: 112.75 + (Math.random() - 0.5) * 0.05
      }
    ]);
    setErrorMessage('');
  };

  const removeParticipant = (index) => {
    if (participants.length <= 2) {
      setErrorMessage('Minimal 2 teman ya, agar titik tengahnya bisa dihitung!');
      return;
    }
    setParticipants((prev) => prev.filter((_, idx) => idx !== index));
    setErrorMessage('');
  };

  const handleUseMyLocation = (index) => {
    if (!navigator.geolocation) {
      setErrorMessage('Browser tidak mendukung GPS. Menggunakan lokasi default.');
      updateParticipant(index, 'address', 'Lokasi Saya (Gubeng, Surabaya)');
      return;
    }

    if (gpsTimerRef.current) clearTimeout(gpsTimerRef.current);
    setLocatingIdx(index);
    let settled = false;

    const fallbackToDefault = (msg) => {
      if (settled) return;
      settled = true;
      if (gpsTimerRef.current) {
        clearTimeout(gpsTimerRef.current);
        gpsTimerRef.current = null;
      }
      setLocatingIdx(null);
      setErrorMessage(msg);
      setParticipants((prev) => {
        const next = [...prev];
        if (next[index]) {
          next[index] = {
            ...next[index],
            address: 'Lokasi Saya (Gubeng, Surabaya)',
            lat: -7.2685,
            lng: 112.7521
          };
        }
        return next;
      });
    };

    gpsTimerRef.current = setTimeout(() => {
      fallbackToDefault('Sinyal GPS terlalu lama merespons. Menggunakan lokasi default.');
    }, 7500);

    navigator.geolocation.getCurrentPosition(
      async (pos) => {
        if (settled) return;
        settled = true;
        if (gpsTimerRef.current) {
          clearTimeout(gpsTimerRef.current);
          gpsTimerRef.current = null;
        }
        const lat = pos.coords.latitude;
        const lng = pos.coords.longitude;
        try {
          const streetAddress = await reverseGeocode(lat, lng);
          setParticipants((prev) => {
            const next = [...prev];
            if (next[index]) {
              next[index] = {
                ...next[index],
                address: streetAddress,
                lat,
                lng
              };
            }
            return next;
          });
        } catch {
          setParticipants((prev) => {
            const next = [...prev];
            if (next[index]) {
              next[index] = {
                ...next[index],
                address: `Lokasi GPS Saya (${lat.toFixed(4)}, ${lng.toFixed(4)})`,
                lat,
                lng
              };
            }
            return next;
          });
        } finally {
          setLocatingIdx(null);
        }
      },
      () => {
        fallbackToDefault('Gagal mendeteksi sinyal GPS. Menggunakan lokasi default.');
      },
      { timeout: 6500, maximumAge: 60000, enableHighAccuracy: false }
    );
  };

  const toggleStudentTag = (tagKey) => {
    setSelectedStudentTags((prev) =>
      prev.includes(tagKey) ? prev.filter((t) => t !== tagKey) : [...prev, tagKey]
    );
  };

  // Calculation trigger
  const handleCalculate = async () => {
    const emptyAddress = participants.some((p) => !p.address.trim());
    if (emptyAddress) {
      setErrorMessage('Pastikan semua teman sudah diisi alamat titik berangkatnya ya!');
      return;
    }
    if (participants.length < 2) {
      setErrorMessage('Minimal 2 orang teman untuk mencari titik tengah yang adil!');
      return;
    }

    if (abortControllerRef.current) {
      abortControllerRef.current.abort();
    }
    const controller = new AbortController();
    abortControllerRef.current = controller;

    setErrorMessage('');
    setIsLoading(true);

    try {
      const payload = {
        participants,
        transportMode,
        category,
        radius,
        preferences: selectedStudentTags
      };

      const result = await calculateWithFallback(payload, forceSimulation, {
        signal: controller.signal
      });

      const optimalName = result.data.optimal_point?.name || 'Dharmahusada';
      const maxDiff = result.data.optimal_point?.max_diff_minutes ?? 3;
      const minDur = result.data.optimal_point?.min_duration_minutes ?? 11;
      const maxDur = result.data.optimal_point?.max_duration_minutes ?? 14;

      const nextResult = {
        optimalPoint: optimalName,
        optimalLat: result.data.optimal_point?.lat || -7.2685,
        optimalLng: result.data.optimal_point?.lng || 112.76,
        fairnessScore: result.data.optimal_point?.fairness_score || 'Sangat Adil',
        timeDiff: `${maxDiff} menit`,
        minDuration: `${minDur} menit`,
        maxDuration: `${maxDur} menit`,
        routes: (result.data.participant_routes || []).map((r, i) => {
          const distNum = parseFloat(r.distance) || (3.5 + i * 1.1);
          return {
            name: `${r.name} (${r.address || 'Lokasi'})`,
            duration: r.duration || `${10 + i * 2} mnt`,
            distance: r.distance || `${distNum.toFixed(1)} km`,
            distNum,
            color: participants[i]?.color || 'bg-indigo-600'
          };
        }),
        recommendations: result.data.recommendations?.length ? result.data.recommendations : DEFAULT_RECOMMENDATIONS,
        isSimulated: result.isSimulated,
        fallbackReason: result.fallbackReason || null
      };

      setCalculationResult(nextResult);

      // Save to History automatically (including full calculation result)
      const now = new Date();
      const newSession = {
        id: createUniqueId('session'),
        date:
          now.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) +
          ', ' +
          now.toLocaleDateString('id-ID', { day: 'numeric', month: 'short' }),
        participantCount: participants.length,
        participants: JSON.parse(JSON.stringify(participants)),
        transportMode,
        category,
        radius,
        selectedStudentTags: [...selectedStudentTags],
        optimalPoint: optimalName,
        topCafe: nextResult.recommendations?.[0]?.name || 'Historica Coffee & Pastry',
        timeDiff: `Beda ${maxDiff} menit`,
        result: nextResult
      };

      setHistorySessions((prev) => [newSession, ...prev.slice(0, 9)]);

      setIsLoading(false);
      setActiveTab('results');
      resetMapZoom();
    } catch {
      setIsLoading(false);
      setErrorMessage('Terjadi kendala saat kalkulasi. Menggunakan mode simulasi offline.');
    } finally {
      if (abortControllerRef.current === controller) {
        abortControllerRef.current = null;
      }
    }
  };

  const handleCancelLiveToSimulation = () => {
    if (abortControllerRef.current) {
      abortControllerRef.current.abort();
    }
  };

  // Restore history session
  const handleRestoreSession = async (session) => {
    const restoredParticipants = JSON.parse(JSON.stringify(session.participants));
    setParticipants(restoredParticipants);
    if (session.transportMode) setTransportMode(session.transportMode);
    if (session.category) setCategory(session.category);
    if (session.radius) setRadius(session.radius);
    if (Array.isArray(session.selectedStudentTags)) setSelectedStudentTags(session.selectedStudentTags);

    if (session.result) {
      setCalculationResult(session.result);
    } else if (session.id === 'sample-1') {
      setCalculationResult(DEFAULT_CALCULATION_RESULT);
    } else {
      // Fallback untuk riwayat lama yang belum menyimpan snapshot result
      const recomputed = await calculateWithFallback(
        {
          participants: restoredParticipants,
          transportMode: session.transportMode || transportMode,
          category: session.category || category,
          radius: session.radius || radius,
          preferences: session.selectedStudentTags || selectedStudentTags
        },
        true
      );
      const opt = recomputed.data.optimal_point || {};
      setCalculationResult({
        optimalPoint: opt.name || session.optimalPoint || 'Dharmahusada',
        optimalLat: opt.lat || -7.2685,
        optimalLng: opt.lng || 112.76,
        fairnessScore: opt.fairness_score || 'Sangat Adil',
        timeDiff: `${opt.max_diff_minutes ?? 3} menit`,
        minDuration: `${opt.min_duration_minutes ?? 11} menit`,
        maxDuration: `${opt.max_duration_minutes ?? 14} menit`,
        routes: (recomputed.data.participant_routes || []).map((r, i) => ({
          name: `${r.name} (${r.address || 'Lokasi'})`,
          duration: r.duration,
          distance: r.distance,
          distNum: parseFloat(r.distance) || 3.5,
          color: restoredParticipants[i]?.color || 'bg-indigo-600'
        })),
        recommendations: recomputed.data.recommendations?.length
          ? recomputed.data.recommendations
          : DEFAULT_RECOMMENDATIONS,
        isSimulated: true,
        fallbackReason: null
      });
    }

    setActiveTab('results');
    resetMapZoom();
  };

  const handleDeleteHistoryItem = (id) => {
    setHistorySessions((prev) => prev.filter((s) => s.id !== id));
  };

  const handleClearAllHistory = () => {
    setHistorySessions([]);
    try {
      localStorage.removeItem('tengahin_history_sessions');
    } catch {}
  };

  // Map Controls
  const handleFocusCafe = (cafe) => {
    setFocusedCafe(cafe);
    setMapScale(1.3);
    setMapTranslate({
      x: (50 - cafe.x) * 3.5,
      y: (50 - cafe.y) * 3.5
    });
  };

  const resetMapZoom = () => {
    setFocusedCafe(null);
    setMapScale(1);
    setMapTranslate({ x: 0, y: 0 });
  };

  // Clean Share Text Formatter (No emojis)
  const generateShareText = () => {
    const topCafe = calculationResult.recommendations[0] || DEFAULT_RECOMMENDATIONS[0];
    const participantRoutes = calculationResult.routes
      .map((p) => {
        const gasCost = Math.round(p.distNum * 500);
        return `- ${p.name}: ${p.duration} (${p.distance}) ~Bensin Rp ${gasCost.toLocaleString('id-ID')}`;
      })
      .join('\n');

    return `[TengahIn — Rekomendasi Titik Temu Adil]
========================================
Lokasi Optimal: ${calculationResult.optimalPoint}
Selisih Waktu: Cuma beda ${calculationResult.timeDiff} (${calculationResult.minDuration} - ${calculationResult.maxDuration})

Tempat Rekomendasi: ${topCafe.name}
Kecocokan: ${topCafe.score} (${topCafe.note})
Google Maps: https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(topCafe.name + ' Surabaya')}

Estimasi Perjalanan Teman:
${participantRoutes}

Dihitung adil menggunakan TengahIn.`;
  };

  const handleCopySummary = () => {
    const text = generateShareText();
    navigator.clipboard.writeText(text);
    setCopiedToast(true);
    setTimeout(() => setCopiedToast(false), 2500);
  };

  const lineColor = (idx) => LINE_COLORS[idx % LINE_COLORS.length];

  const parseMins = (s) => parseFloat(String(s)) || 0;
  const maxRouteMins = Math.max(1, ...calculationResult.routes.map((r) => parseMins(r.duration)));

  const TABS = [
    { key: 'input', num: '01', label: 'Peserta' },
    { key: 'results', num: '02', label: 'Hasil' },
    { key: 'history', num: '03', label: `Riwayat · ${historySessions.length}` }
  ];

  const TRANSPORT = [
    { key: 'driving', label: 'Motor / mobil', Icon: Car },
    { key: 'cycling', label: 'Sepeda', Icon: Bike },
    { key: 'walking', label: 'Jalan kaki', Icon: Footprints }
  ];

  const CATEGORIES = [
    { key: 'cafe', label: 'Kafe', Icon: Coffee },
    { key: 'restaurant', label: 'Resto', Icon: UtensilsCrossed },
    { key: 'park', label: 'Taman', Icon: Trees }
  ];

  const STUDENT_TAGS = [
    { key: 'colokan', label: 'Banyak colokan', Icon: Zap },
    { key: 'wifi', label: 'Wi-Fi kencang', Icon: Wifi },
    { key: 'midnight', label: 'Buka sampai malam', Icon: Moon },
    { key: 'budget', label: 'Di bawah 25rb', Icon: Wallet }
  ];

  return (
    <div className="h-screen flex flex-col-reverse lg:flex-row bg-paper text-ink font-body animate-fade-in overflow-hidden relative">

      {/* ================= SIDEBAR ================= */}
      <aside
        className={`w-full lg:w-[440px] shrink-0 bg-paper-50 border-t-2 lg:border-t-0 lg:border-r-2 border-ink flex flex-col h-[62vh] lg:h-screen z-20 transition-all duration-300 ease-in-out ${
          sidebarOpen ? 'translate-y-0 lg:translate-x-0' : 'translate-y-full lg:-ml-[440px] pointer-events-none opacity-0'
        }`}
      >
        {/* Header */}
        <header className="px-4 h-16 border-b-2 border-ink flex items-center justify-between gap-2 shrink-0">
          <div className="flex items-center gap-2">
            <button
              onClick={onBackToHome}
              className="w-9 h-9 rounded-md flex items-center justify-center hover:bg-paper-200 transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-signal"
              title="Kembali ke beranda"
            >
              <ArrowLeft className="w-5 h-5" />
            </button>
            <Logo size={28} />
            <span className="font-display font-extrabold text-lg tracking-tight">
              tengah<span className="text-signal">in</span>
            </span>
          </div>

          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={() => setForceSimulation(!forceSimulation)}
              title="Ganti antara mode simulasi dan backend live"
              className="inline-flex items-center gap-1.5 h-8 px-2.5 rounded-md border-[1.5px] border-ink/25 hover:border-ink font-mono text-[11px] font-medium transition"
            >
              <span className={`w-2 h-2 rounded-sm ${forceSimulation ? 'bg-line-yellow' : 'bg-mint animate-pulse'}`}></span>
              {forceSimulation ? 'SIMULASI' : 'LIVE API'}
            </button>
            <button
              type="button"
              onClick={() => setShowAiModal(true)}
              className="w-8 h-8 rounded-md flex items-center justify-center hover:bg-paper-200 transition"
              title="Cara hitungnya"
            >
              <HelpCircle className="w-[18px] h-[18px]" />
            </button>
            <button
              type="button"
              onClick={() => setSidebarOpen(false)}
              className="w-8 h-8 rounded-md flex items-center justify-center hover:bg-paper-200 transition"
              title="Sembunyikan panel"
            >
              <PanelLeftClose className="w-[18px] h-[18px]" />
            </button>
          </div>
        </header>

        {/* Tabs */}
        <div role="tablist" className="grid grid-cols-3 border-b-2 border-ink shrink-0">
          {TABS.map((t, i) => {
            const active = activeTab === t.key;
            return (
              <button
                key={t.key}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => setActiveTab(t.key)}
                className={`relative py-3 text-left px-2.5 sm:px-3.5 transition-colors ${i > 0 ? 'border-l-2 border-ink' : ''} ${
                  active ? 'bg-ink text-paper' : 'hover:bg-paper-200'
                }`}
              >
                <span className={`block font-mono text-[10px] ${active ? 'text-signal' : 'text-ink-500'}`}>{t.num}</span>
                <span className="block text-[13px] sm:text-sm font-semibold truncate">{t.label}</span>
              </button>
            );
          })}
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto scroll-thin">

          {/* ---------- TAB: INPUT ---------- */}
          {activeTab === 'input' && !isLoading && (
            <div className="animate-fade-in">
              {forceSimulation && (
                <div className="mx-4 mt-4 px-3 py-2.5 rounded-md bg-line-yellow/15 border-[1.5px] border-line-yellow text-xs leading-relaxed">
                  <strong className="font-semibold">Mode simulasi.</strong> Pencarian alamat tetap pakai OpenStreetMap, tapi hitungannya jalan di browser (jarak Haversine).
                </div>
              )}

              {errorMessage && (
                <div className="mx-4 mt-4 px-3 py-2.5 rounded-md bg-signal-soft border-[1.5px] border-signal text-signal-dark text-xs flex items-start gap-2 animate-fade-in">
                  <AlertCircle className="w-4 h-4 shrink-0 mt-px" />
                  <span>{errorMessage}</span>
                </div>
              )}

              {/* Participants */}
              <section className="px-4 pt-5 pb-6">
                <div className="flex items-baseline justify-between mb-4">
                  <h3 className="font-display font-bold text-lg">Siapa aja yang ikut?</h3>
                  <span className="font-mono text-xs text-ink-500">{participants.length} orang</span>
                </div>

                <ol className="relative">
                  {participants.map((p, idx) => (
                    <li key={p.id} className="relative pl-11 pb-4 last:pb-0">
                      {/* connector line */}
                      {idx < participants.length - 1 && (
                        <span className="absolute left-[15px] top-8 bottom-0 w-[3px] bg-ink/15" aria-hidden="true" />
                      )}
                      {/* station dot */}
                      <span
                        className="absolute left-0 top-0.5 w-8 h-8 rounded-full border-[3px] border-ink flex items-center justify-center font-mono text-xs font-bold text-white"
                        style={{ background: lineColor(idx) }}
                      >
                        {idx + 1}
                      </span>

                      <div className="flex items-center gap-2 h-9">
                        <input
                          type="text"
                          value={p.name}
                          onChange={(e) => updateParticipant(idx, 'name', e.target.value)}
                          placeholder="Nama"
                          aria-label={`Nama peserta ${idx + 1}`}
                          className="flex-1 min-w-0 bg-transparent border-0 border-b-[1.5px] border-transparent hover:border-ink/20 focus:border-ink focus:outline-none focus:ring-0 px-0 py-1 font-semibold text-[15px] placeholder:text-ink-400"
                        />
                        {participants.length > 2 && (
                          <button
                            type="button"
                            onClick={() => removeParticipant(idx)}
                            title="Hapus peserta"
                            className="w-8 h-8 rounded-md text-ink-400 hover:text-signal hover:bg-signal-soft flex items-center justify-center transition"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        )}
                      </div>

                      <div className="relative address-input-wrapper mt-1.5">
                        <Search className="w-4 h-4 text-ink-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                        <input
                          type="text"
                          value={p.address}
                          onFocus={() => setActiveSuggestionIdx(idx)}
                          onChange={(e) => handleAddressTyping(idx, e.target.value)}
                          placeholder="Kos, kampus, atau nama jalan"
                          aria-label={`Alamat berangkat ${p.name || 'peserta'}`}
                          className="w-full rounded-md border-[1.5px] border-ink/25 bg-white pl-9 pr-10 py-2.5 text-sm placeholder:text-ink-400 focus:outline-none focus:border-ink focus:shadow-hard-sm transition"
                        />
                        <button
                          type="button"
                          onClick={() => handleUseMyLocation(idx)}
                          disabled={locatingIdx === idx}
                          title={locatingIdx === idx ? 'Lagi nyari sinyal GPS…' : 'Pakai lokasi GPS'}
                          className="w-8 h-8 rounded text-ink-700 hover:bg-paper-200 disabled:opacity-50 absolute right-1 top-1/2 -translate-y-1/2 flex items-center justify-center transition"
                        >
                          {locatingIdx === idx ? <Loader2 className="w-4 h-4 animate-spin" /> : <Crosshair className="w-4 h-4" />}
                        </button>

                        {activeSuggestionIdx === idx && (
                          <div className="absolute left-0 right-0 top-full mt-1.5 z-40 bg-paper-50 border-2 border-ink rounded-md shadow-hard max-h-64 overflow-y-auto animate-fade-in">
                            {isSearchingGeocode && (
                              <div className="px-3 py-2.5 text-xs text-ink-500 flex items-center gap-2 border-b border-ink/10">
                                <Loader2 className="w-3.5 h-3.5 animate-spin" />
                                Nyari di OpenStreetMap…
                              </div>
                            )}

                            {liveGeocodeResults.length > 0 && (
                              <div>
                                <p className="px-3 pt-2.5 pb-1 eyebrow !text-[10px]">Hasil pencarian</p>
                                {liveGeocodeResults.map((item, sIdx) => (
                                  <button
                                    key={sIdx}
                                    type="button"
                                    onMouseDown={() => handlePickAddress(idx, item)}
                                    className="w-full text-left px-3 py-2 text-sm hover:bg-ink hover:text-paper flex items-center gap-2 transition-colors"
                                  >
                                    <MapPin className="w-3.5 h-3.5 shrink-0" />
                                    <span className="truncate">{item.name}</span>
                                  </button>
                                ))}
                              </div>
                            )}

                            <div>
                              <p className="px-3 pt-2.5 pb-1 eyebrow !text-[10px]">Tempat populer</p>
                              {SURABAYA_SUGGESTIONS.map((sug, sIdx) => (
                                <button
                                  key={sIdx}
                                  type="button"
                                  onMouseDown={() => handlePickAddress(idx, sug)}
                                  className="w-full text-left px-3 py-2 text-sm text-ink-700 hover:bg-ink hover:text-paper flex items-center gap-2 transition-colors"
                                >
                                  <MapPin className="w-3.5 h-3.5 shrink-0 opacity-50" />
                                  <span className="truncate">{sug.name}</span>
                                </button>
                              ))}
                            </div>
                          </div>
                        )}
                      </div>
                    </li>
                  ))}
                </ol>

                <button
                  type="button"
                  onClick={addParticipant}
                  className="mt-4 ml-11 inline-flex items-center gap-2 px-3 py-2 rounded-md border-[1.5px] border-dashed border-ink/40 text-sm font-semibold text-ink-700 hover:border-ink hover:text-ink hover:bg-paper-200 transition"
                >
                  <Plus className="w-4 h-4" />
                  Tambah teman
                </button>
              </section>

              {/* Preferences */}
              <section className="px-4 pt-6 pb-8 border-t-2 border-ink/10 flex flex-col gap-5">
                <h3 className="font-display font-bold text-lg">Preferensi</h3>

                <Field label="Berangkat naik">
                  <div className="grid grid-cols-3 gap-1.5">
                    {TRANSPORT.map(({ key, label, Icon }) => (
                      <button
                        key={key}
                        type="button"
                        onClick={() => setTransportMode(key)}
                        className={`chip justify-center ${transportMode === key ? 'chip-on' : 'chip-off'}`}
                      >
                        <Icon className="w-3.5 h-3.5" />
                        {label}
                      </button>
                    ))}
                  </div>
                </Field>

                <Field label="Mau ke mana">
                  <div className="grid grid-cols-3 gap-1.5">
                    {CATEGORIES.map(({ key, label, Icon }) => (
                      <button
                        key={key}
                        type="button"
                        onClick={() => setCategory(key)}
                        className={`chip justify-center ${category === key ? 'chip-on' : 'chip-off'}`}
                      >
                        <Icon className="w-3.5 h-3.5" />
                        {label}
                      </button>
                    ))}
                  </div>
                </Field>

                <Field label="Wajib ada">
                  <div className="flex flex-wrap gap-1.5">
                    {STUDENT_TAGS.map(({ key, label, Icon }) => {
                      const on = selectedStudentTags.includes(key);
                      return (
                        <button
                          key={key}
                          type="button"
                          onClick={() => toggleStudentTag(key)}
                          aria-pressed={on}
                          className={`chip ${on ? 'chip-on' : 'chip-off'}`}
                        >
                          {on ? <Check className="w-3.5 h-3.5" /> : <Icon className="w-3.5 h-3.5" />}
                          {label}
                        </button>
                      );
                    })}
                  </div>
                </Field>

                <Field
                  label="Radius cari tempat"
                  right={<span className="font-mono text-sm font-bold">{radius >= 1000 ? `${(radius / 1000).toFixed(1)} km` : `${radius} m`}</span>}
                >
                  <input
                    type="range"
                    min="200"
                    max="2000"
                    step="100"
                    value={radius}
                    onChange={(e) => setRadius(Number(e.target.value))}
                    className="range-ink w-full mt-2"
                    aria-label="Radius pencarian tempat"
                  />
                  <div className="flex justify-between font-mono text-[10px] text-ink-500 mt-2">
                    <span>200 m</span>
                    <span>2 km</span>
                  </div>
                </Field>
              </section>
            </div>
          )}

          {/* ---------- LOADING ---------- */}
          {isLoading && (
            <div className="p-6">
              <p className="eyebrow mb-3">{forceSimulation ? 'Simulasi lokal' : 'Backend live'}</p>
              <h4 className="font-display font-bold text-2xl leading-tight">Lagi nyari titik yang adil…</h4>
              {!forceSimulation && (
                <p className="mt-2 text-xs text-ink-500">Ngecek rute asli lewat OSRM, biasanya ±3–10 detik.</p>
              )}
              <ul className="mt-6 space-y-3 font-mono text-xs text-ink">
                {['Ngitung titik tengah awal', 'Ngecek rute jalan tiap orang', 'Geser titik, kurangi selisih', 'Nyari tempat di sekitarnya'].map(
                  (s) => (
                    <li key={s} className="flex items-center gap-3">
                      <Loader2 className="w-3.5 h-3.5 animate-spin shrink-0 text-signal" />
                      <span>{s}</span>
                    </li>
                  )
                )}
              </ul>
              {!forceSimulation && (
                <button
                  type="button"
                  onClick={handleCancelLiveToSimulation}
                  className="btn-ghost w-full mt-6 !py-2 text-xs"
                >
                  Batalkan &amp; pakai simulasi cepat
                </button>
              )}
            </div>
          )}

          {/* ---------- TAB: RESULTS ---------- */}
          {activeTab === 'results' && !isLoading && (
            <div className="animate-fade-in">
              {calculationResult.isSimulated && (
                <div className="mx-4 mt-4 px-3 py-2.5 rounded-md bg-line-yellow/15 border-[1.5px] border-line-yellow text-xs leading-relaxed">
                  <strong className="font-semibold">Hasil simulasi, bukan hasil algoritma.</strong>{' '}
                  {calculationResult.fallbackReason
                    ? `${calculationResult.fallbackReason} Titik temu cuma rata-rata koordinat, waktu tempuh perkiraan.`
                    : 'Titik temu cuma rata-rata koordinat, waktu tempuh perkiraan.'}
                </div>
              )}

              {/* Verdict */}
              <section className="px-4 pt-5 pb-6 border-b-2 border-ink">
                <div className="flex items-center justify-between">
                  <p className="eyebrow">Titik temu</p>
                  <span className="font-mono text-[11px] font-bold uppercase px-2 py-0.5 rounded bg-mint text-white">
                    {calculationResult.fairnessScore}
                  </span>
                </div>
                <h3 className="mt-1 font-display font-extrabold text-3xl leading-tight tracking-tight">
                  {calculationResult.optimalPoint}
                </h3>

                <div className="mt-5 grid grid-cols-3 border-2 border-ink rounded-md overflow-hidden">
                  <Metric label="Selisih" value={calculationResult.timeDiff} highlight />
                  <Metric label="Tercepat" value={calculationResult.minDuration} />
                  <Metric label="Terlama" value={calculationResult.maxDuration} />
                </div>

                <button
                  type="button"
                  onClick={handleCopySummary}
                  className="btn-ink w-full mt-4 !py-2.5 text-sm"
                >
                  {copiedToast ? <Check className="w-4 h-4" /> : <Copy className="w-4 h-4" />}
                  {copiedToast ? 'Tersalin, tinggal paste ke grup' : 'Salin ringkasan buat grup'}
                </button>
              </section>

              {/* Per-person */}
              <section className="px-4 py-6 border-b-2 border-ink">
                <div className="flex items-baseline justify-between mb-4">
                  <h4 className="font-display font-bold text-lg">Perjalanan tiap orang</h4>
                  <span className="font-mono text-[10px] text-ink-500 uppercase">{calculationResult.isSimulated === false ? 'rute osrm' : 'estimasi'}</span>
                </div>
                <ul className="space-y-4">
                  {calculationResult.routes.map((route, rIdx) => {
                    const gasCost = Math.round(route.distNum * 500);
                    const ojolCost = Math.max(10000, Math.round(8500 + route.distNum * 1900));
                    const mins = parseMins(route.duration);
                    return (
                      <li key={rIdx}>
                        <div className="flex items-center justify-between gap-3 text-sm">
                          <span className="flex items-center gap-2 min-w-0">
                            <span className="w-3 h-3 rounded-sm shrink-0" style={{ background: lineColor(rIdx) }} />
                            <span className="font-semibold truncate">{route.name}</span>
                          </span>
                          <span className="font-mono font-bold shrink-0">{route.duration}</span>
                        </div>
                        <div className="mt-1.5 h-2 bg-paper-200 rounded-sm overflow-hidden">
                          <div
                            className="h-full rounded-sm transition-all duration-700"
                            style={{ width: `${(mins / maxRouteMins) * 100}%`, background: lineColor(rIdx) }}
                          />
                        </div>
                        <div className="mt-1.5 flex flex-wrap gap-x-4 gap-y-1 font-mono text-[11px] text-ink-500">
                          <span>{route.distance}</span>
                          {transportMode === 'driving' ? (
                            <>
                              <span className="inline-flex items-center gap-1"><Fuel className="w-3 h-3" />Rp {gasCost.toLocaleString('id-ID')}</span>
                              <span>ojol ~Rp {ojolCost.toLocaleString('id-ID')}</span>
                            </>
                          ) : (
                            <span>{transportMode === 'cycling' ? 'Naik sepeda · bebas bensin' : 'Jalan kaki · bebas bensin'}</span>
                          )}
                        </div>
                      </li>
                    );
                  })}
                </ul>
              </section>

              {/* Places */}
              <section className="px-4 py-6">
                <div className="flex items-baseline justify-between mb-4">
                  <h4 className="font-display font-bold text-lg">Tempat di sekitar</h4>
                  <span className="font-mono text-[10px] text-ink-500 uppercase">radius {radius} m</span>
                </div>

                <ol className="flex flex-col gap-2.5">
                  {calculationResult.recommendations.map((cafe, idx) => {
                    const focused = focusedCafe?.name === cafe.name;
                    return (
                      <li
                        key={idx}
                        className={`rounded-md border-2 transition-all ${
                          focused ? 'border-ink bg-white shadow-hard' : 'border-ink/15 bg-white hover:border-ink/50'
                        }`}
                      >
                        <button
                          type="button"
                          onClick={() => handleFocusCafe(cafe)}
                          className="w-full text-left p-3.5 flex gap-3"
                          title="Lihat di peta"
                        >
                          <span className={`font-mono text-xs font-bold pt-0.5 ${idx === 0 ? 'text-signal' : 'text-ink-400'}`}>
                            {String(idx + 1).padStart(2, '0')}
                          </span>
                          <span className="flex-1 min-w-0">
                            <span className="flex items-start justify-between gap-2">
                              <span className="font-semibold leading-snug">{cafe.name}</span>
                              <span className="font-mono text-xs font-bold shrink-0">{cafe.score}</span>
                            </span>
                            <span className="block font-mono text-[11px] text-ink-500 mt-0.5">{cafe.dist} dari titik temu</span>
                            <span className="block text-xs text-ink-700 mt-1.5 leading-relaxed">{cafe.note}</span>
                          </span>
                        </button>
                        <div className="px-3.5 pb-3 pl-[2.6rem] -mt-1">
                          <a
                            href={`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(cafe.name + ' Surabaya')}`}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1 text-xs font-semibold underline decoration-ink/30 underline-offset-2 hover:decoration-signal hover:text-signal"
                          >
                            Buka di Google Maps
                            <ArrowUpRight className="w-3 h-3" />
                          </a>
                        </div>
                      </li>
                    );
                  })}
                </ol>

                <button
                  type="button"
                  onClick={() => setActiveTab('input')}
                  className="btn-ghost w-full mt-5 !py-2.5 text-sm"
                >
                  <ArrowLeft className="w-4 h-4" />
                  Ubah peserta / preferensi
                </button>
              </section>
            </div>
          )}

          {/* ---------- TAB: HISTORY ---------- */}
          {activeTab === 'history' && !isLoading && (
            <div className="px-4 py-5 animate-fade-in">
              <div className="flex items-baseline justify-between mb-4">
                <h3 className="font-display font-bold text-lg">Pencarian sebelumnya</h3>
                {historySessions.length > 0 && (
                  <button
                    type="button"
                    onClick={handleClearAllHistory}
                    className="text-xs font-semibold text-ink-500 hover:text-signal underline underline-offset-2"
                  >
                    Hapus semua
                  </button>
                )}
              </div>

              {historySessions.length === 0 ? (
                <div className="py-14 text-center border-2 border-dashed border-ink/20 rounded-md">
                  <Clock className="w-6 h-6 mx-auto text-ink-400" />
                  <p className="mt-3 text-sm text-ink-500 max-w-[16rem] mx-auto leading-relaxed">
                    Belum ada. Tiap kali kamu ngitung titik temu, hasilnya otomatis disimpen di sini.
                  </p>
                </div>
              ) : (
                <ul className="flex flex-col gap-2.5">
                  {historySessions.map((session) => (
                    <li key={session.id} className="group rounded-md border-2 border-ink/15 hover:border-ink bg-white transition">
                      <div className="p-3.5">
                        <div className="flex items-center justify-between font-mono text-[11px] text-ink-500">
                          <span>{session.date}</span>
                          <span className="text-mint font-bold">{session.timeDiff}</span>
                        </div>
                        <p className="mt-1.5 font-display font-bold text-base">{session.optimalPoint}</p>
                        <p className="text-xs text-ink-700 mt-0.5">
                          {session.participantCount} orang · {session.topCafe}
                        </p>
                      </div>
                      <div className="flex border-t-[1.5px] border-ink/10">
                        <button
                          type="button"
                          onClick={() => handleRestoreSession(session)}
                          className="flex-1 inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold hover:bg-paper-200 transition"
                        >
                          Buka lagi
                          <ArrowRight className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDeleteHistoryItem(session.id)}
                          className="px-3.5 text-ink-400 hover:text-signal hover:bg-signal-soft border-l-[1.5px] border-ink/10 transition"
                          title="Hapus dari riwayat"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          )}
        </div>

        {/* Sticky CTA on input tab */}
        {activeTab === 'input' && !isLoading && (
          <div className="shrink-0 p-4 border-t-2 border-ink bg-paper-50">
            <button type="button" onClick={handleCalculate} className="btn-signal w-full text-base">
              Cari titik temu
              <ArrowRight className="w-5 h-5" />
            </button>
          </div>
        )}
      </aside>

      {/* ================= MAP ================= */}
      <main className="relative flex-1 h-[38vh] lg:h-screen overflow-hidden flex flex-col justify-between p-3 sm:p-4 z-10">
        {mapViewMode === 'leaflet' ? (
          <div className="absolute inset-0 z-0">
            <MapView
              participants={participants}
              optimalPoint={{
                name: calculationResult.optimalPoint,
                lat: calculationResult.optimalLat,
                lng: calculationResult.optimalLng
              }}
              recommendations={calculationResult.recommendations}
              radius={radius}
              focusedCafe={focusedCafe}
              onSelectCafe={handleFocusCafe}
              sidebarOpen={sidebarOpen}
            />
          </div>
        ) : (
          <div
            id="map-viewport"
            style={{
              transform: `scale(${mapScale}) translate(${mapTranslate.x}px, ${mapTranslate.y}px)`,
              transformOrigin: 'center center'
            }}
            className="absolute inset-0 map-grid transition-transform duration-500 ease-out select-none p-4"
          >
            <svg className="w-full h-full" viewBox="0 0 1000 800" preserveAspectRatio="xMidYMid meet" aria-label="Peta skema titik temu">
              <path d="M560 0 C 520 200, 640 420, 580 800" stroke="#BFD3DA" strokeWidth="36" fill="none" />
              {[
                'M820 520 H640 Q600 520 570 480 L480 390',
                'M520 120 V300 Q520 340 500 360 L480 390',
                'M160 560 H300 Q340 560 370 520 L480 390'
              ].map((d, i) => (
                <path key={i} d={d} stroke={lineColor(i)} strokeWidth="14" fill="none" strokeLinecap="round" strokeLinejoin="round" />
              ))}
              {[
                [820, 520],
                [520, 120],
                [160, 560]
              ].map(([x, y], i) => (
                <g key={i}>
                  <circle cx={x} cy={y} r="16" fill="#FBF8F2" stroke="#17150F" strokeWidth="5" />
                  <text x={x} y={y - 28} textAnchor="middle" fontFamily="JetBrains Mono, monospace" fontSize="20" fontWeight="700" fill="#17150F">
                    {(participants[i]?.name || `Teman ${i + 1}`).toUpperCase()}
                  </text>
                </g>
              ))}
              <circle cx="480" cy="390" r="120" fill="#E5482A" fillOpacity="0.07" stroke="#E5482A" strokeWidth="3" strokeDasharray="10 8" />
              <circle cx="480" cy="390" r="28" fill="#FBF8F2" stroke="#17150F" strokeWidth="7" />
              <circle cx="480" cy="390" r="10" fill="#17150F" />
              <g transform="translate(520 380)">
                <rect width="250" height="56" rx="6" fill="#17150F" />
                <text x="16" y="24" fontFamily="JetBrains Mono, monospace" fontSize="15" fontWeight="700" fill="#E5482A">TITIK TEMU</text>
                <text x="16" y="44" fontFamily="JetBrains Mono, monospace" fontSize="15" fill="#F3EEE3">
                  {calculationResult.optimalPoint.slice(0, 24)}
                </text>
              </g>
            </svg>
          </div>
        )}

        {/* Top controls */}
        <div className="relative z-20 flex flex-wrap items-start justify-between gap-2 pointer-events-none">
          <div className="pointer-events-auto flex items-center gap-2">
            {!sidebarOpen && (
              <button
                type="button"
                onClick={() => setSidebarOpen(true)}
                className="inline-flex items-center gap-2 h-9 px-3 rounded-md bg-paper-50 border-2 border-ink shadow-hard-sm text-sm font-semibold hover:bg-paper-200 transition"
              >
                <PanelLeft className="w-4 h-4" />
                Panel
              </button>
            )}
            <div className="inline-flex h-9 rounded-md bg-paper-50 border-2 border-ink shadow-hard-sm overflow-hidden text-xs font-semibold">
              {[
                ['leaflet', 'Peta'],
                ['vector', 'Skema']
              ].map(([key, label], i) => (
                <button
                  key={key}
                  type="button"
                  onClick={() => setMapViewMode(key)}
                  className={`px-3 transition ${i > 0 ? 'border-l-2 border-ink' : ''} ${
                    mapViewMode === key ? 'bg-ink text-paper' : 'hover:bg-paper-200'
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* Legend */}
        <div className="relative z-20 self-start pointer-events-auto bg-paper-50 border-2 border-ink rounded-md shadow-hard-sm px-3 py-2 flex flex-wrap items-center gap-x-4 gap-y-1.5 text-xs font-medium">
          <span className="flex items-center gap-1.5">
            <span className="flex -space-x-1">
              {[0, 1, 2].map((i) => (
                <span key={i} className="w-3 h-3 rounded-full border-[1.5px] border-ink" style={{ background: lineColor(i) }} />
              ))}
            </span>
            Peserta
          </span>
          <span className="flex items-center gap-1.5">
            <span className="w-3.5 h-3.5 rounded-full border-[3px] border-ink bg-paper-50" />
            Titik temu
          </span>
          <span className="flex items-center gap-1.5">
            <span className="w-3.5 h-3.5 rounded-sm bg-ink" />
            Tempat
          </span>
        </div>
      </main>

      {/* ================= MODAL: CARA HITUNG ================= */}
      {showAiModal && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-ink/60 p-4 animate-fade-in"
          onClick={(e) => {
            if (e.target === e.currentTarget) setShowAiModal(false);
          }}
          role="dialog"
          aria-modal="true"
          aria-labelledby="how-title"
        >
          <div className="bg-paper-50 rounded-lg border-2 border-ink shadow-hard-lg max-w-md w-full max-h-[90vh] overflow-y-auto">
            <header className="flex items-start justify-between gap-4 px-6 pt-6">
              <div>
                <p className="eyebrow">Cara hitungnya</p>
                <h2 id="how-title" className="font-display font-bold text-2xl mt-1 leading-tight">
                  Tiga langkah, satu titik yang adil
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setShowAiModal(false)}
                aria-label="Tutup"
                className="w-9 h-9 shrink-0 rounded-md border-2 border-ink flex items-center justify-center hover:bg-paper-200 transition"
              >
                <X className="w-4 h-4" />
              </button>
            </header>

            <ol className="px-6 py-5 space-y-5">
              {[
                ['Centroid', 'Rata-rata koordinat semua orang dipakai sebagai titik awal.'],
                ['Hill climbing (minimax)', 'Titik digeser sedikit demi sedikit pakai durasi rute jalan dari OSRM, sampai waktu tempuh orang yang paling jauh nggak bisa dikurangi lagi.'],
                ['Kurasi tempat', 'Tempat di sekitar titik itu diurutkan berdasarkan jarak dan fasilitas yang kamu pilih.']
              ].map(([t, d], i) => (
                <li key={t} className="flex gap-4">
                  <span
                    className="w-8 h-8 shrink-0 rounded-full border-[3px] border-ink flex items-center justify-center font-mono text-xs font-bold text-white"
                    style={{ background: lineColor(i) }}
                  >
                    {i + 1}
                  </span>
                  <div>
                    <h3 className="font-semibold">{t}</h3>
                    <p className="text-sm text-ink-700 mt-0.5 leading-relaxed">{d}</p>
                  </div>
                </li>
              ))}
            </ol>

            <footer className="px-6 pb-6">
              <button type="button" onClick={() => setShowAiModal(false)} className="btn-ink w-full !py-2.5 text-sm">
                Oke, paham
              </button>
            </footer>
          </div>
        </div>
      )}
    </div>
  );
}

function Field({ label, right, children }) {
  return (
    <div>
      <div className="flex items-center justify-between mb-2">
        <span className="eyebrow">{label}</span>
        {right}
      </div>
      {children}
    </div>
  );
}

function Metric({ label, value, highlight = false }) {
  return (
    <div className={`px-3 py-2.5 [&:not(:first-child)]:border-l-2 border-ink ${highlight ? 'bg-ink text-paper' : 'bg-white'}`}>
      <div className={`font-mono text-[10px] uppercase ${highlight ? 'text-signal' : 'text-ink-500'}`}>{label}</div>
      <div className="font-display font-bold text-lg leading-tight mt-0.5">{value}</div>
    </div>
  );
}
