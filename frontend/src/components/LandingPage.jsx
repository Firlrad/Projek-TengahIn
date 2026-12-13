import React, { useState, useEffect, useRef } from 'react';
import { ArrowRight, ArrowUpRight, Plus, Minus, Coffee, Wifi, Zap } from 'lucide-react';
import { Logo } from './brand';

// Scroll-reveal wrapper (IntersectionObserver)
function Reveal({ children, delay = 0, className = '' }) {
  const [isVisible, setIsVisible] = useState(false);
  const ref = useRef(null);

  useEffect(() => {
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) {
          setIsVisible(true);
          observer.unobserve(entry.target);
        }
      },
      { threshold: 0.12, rootMargin: '0px 0px -40px 0px' }
    );
    const el = ref.current;
    if (el) observer.observe(el);
    return () => {
      if (el) observer.unobserve(el);
    };
  }, []);

  return (
    <div
      ref={ref}
      style={{ transitionDelay: `${delay}ms` }}
      className={`transition-all duration-700 ease-out ${
        isVisible ? 'opacity-100 translate-y-0' : 'opacity-0 translate-y-6'
      } ${className}`}
    >
      {children}
    </div>
  );
}

const HERO_RIDERS = [
  { name: 'Raka', from: 'ITS Sukolilo', mins: 12, color: '#E5482A' },
  { name: 'Sinta', from: 'Unair Kampus B', mins: 11, color: '#2B48D8' },
  { name: 'Dimas', from: 'Pakuwon Mall', mins: 14, color: '#E9A90C' },
];

const TICKER = [
  'ITS Sukolilo — 12 mnt',
  'Unair Kampus B — 11 mnt',
  'Pakuwon Mall — 14 mnt',
  'Tunjungan Plaza — 9 mnt',
  'UINSA Ahmad Yani — 15 mnt',
  'Universitas Ciputra — 16 mnt',
  'Royal Plaza — 10 mnt',
];

const FAQS = [
  {
    q: 'Perlu daftar atau bikin akun dulu?',
    a: 'Nggak. Buka webnya, masukin lokasi teman-teman, langsung jalan. Tanpa login, tanpa install apa-apa.',
  },
  {
    q: 'Bisa buat berapa orang?',
    a: 'Minimal dua, maksimal sebanyak geng kamu. Makin banyak orang, makin kerasa bedanya dibanding nebak-nebak titik tengah sendiri.',
  },
  {
    q: 'Cuma bisa di Surabaya?',
    a: 'Contohnya memang Surabaya, tapi bisa dipakai di kota mana pun di Indonesia selama ada rute jalan rayanya di OpenStreetMap.',
  },
  {
    q: 'Tempat yang direkomendasiin beneran enak buat nugas?',
    a: 'Tempat di sekitar titik temu diurutkan berdasarkan jarak dan fasilitas yang kamu centang: colokan, Wi-Fi, jam buka, dan harga.',
  },
];

export default function LandingPage({ onStartSearching }) {
  const [openFaqIndex, setOpenFaqIndex] = useState(0);

  const handleStart = () => {
    window.scrollTo({ top: 0, behavior: 'smooth' });
    onStartSearching();
  };

  const scrollToSection = (e, id) => {
    e.preventDefault();
    document.getElementById(id)?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  return (
    <div className="min-h-screen flex flex-col paper-grain text-ink font-body animate-fade-in overflow-x-hidden">
      {/* ───────── Header ───────── */}
      <header className="sticky top-0 z-30 bg-paper/90 backdrop-blur-sm border-b-2 border-ink">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between">
          <button
            type="button"
            onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })}
            className="flex items-center gap-2.5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-signal rounded"
          >
            <Logo />
            <span className="font-display font-extrabold text-xl tracking-tight">
              tengah<span className="text-signal">in</span>
            </span>
          </button>

          <nav aria-label="Navigasi utama" className="flex items-center gap-1 sm:gap-2">
            {[
              ['cara-kerja', 'Cara kerja'],
              ['kenapa-adil', 'Kenapa adil'],
              ['faq', 'FAQ'],
            ].map(([id, label]) => (
              <a
                key={id}
                href={`#${id}`}
                onClick={(e) => scrollToSection(e, id)}
                className="hidden md:inline-block text-sm font-medium text-ink-700 hover:text-ink px-3 py-2 rounded hover:bg-paper-200 transition-colors"
              >
                {label}
              </a>
            ))}
            <button onClick={handleStart} className="btn-ink !py-2 !px-4 text-sm ml-2">
              Buka peta
              <ArrowRight className="w-4 h-4" />
            </button>
          </nav>
        </div>
      </header>

      <main className="flex-1">
        {/* ───────── Hero ───────── */}
        <section className="max-w-6xl mx-auto px-4 sm:px-6 pt-12 pb-16 md:pt-20 md:pb-24">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-12 lg:gap-10 items-center">
            <Reveal className="lg:col-span-6 flex flex-col items-start">
              <p className="eyebrow mb-5 flex items-center gap-2">
                <span className="inline-block w-6 h-[2px] bg-signal" />
                Pencari titik temu buat mahasiswa
              </p>

              <h1 className="font-display font-extrabold text-[2.75rem] leading-[0.98] sm:text-6xl lg:text-[4.5rem] tracking-[-0.03em]">
                Ketemuan di{' '}
                <span className="relative inline-block">
                  <span className="relative z-10">tengah,</span>
                  <svg
                    className="absolute left-0 -bottom-1 w-full h-4 z-0"
                    viewBox="0 0 200 16"
                    preserveAspectRatio="none"
                    aria-hidden="true"
                  >
                    <path d="M2 11 C 50 3, 120 3, 198 9" stroke="#E5482A" strokeWidth="6" fill="none" strokeLinecap="round" />
                  </svg>
                </span>
                <br />
                bukan di rumah
                <br />
                yang paling deket.
              </h1>

              <p className="mt-6 text-lg text-ink-700 leading-relaxed max-w-md">
                Masukin lokasi semua orang. TengahIn nyari tempat yang waktu tempuhnya paling
                seimbang lewat rute jalan beneran, terus kasih rekomendasi kafe buat nugas di
                sekitarnya.
              </p>

              <div className="mt-8 flex flex-col sm:flex-row gap-3 w-full sm:w-auto">
                <button onClick={handleStart} className="btn-signal text-base">
                  Cari titik temu
                  <ArrowRight className="w-5 h-5" />
                </button>
                <a
                  href="#kenapa-adil"
                  onClick={(e) => scrollToSection(e, 'kenapa-adil')}
                  className="btn-ghost text-base"
                >
                  Kok bisa adil?
                </a>
              </div>

              <dl className="mt-10 grid grid-cols-3 gap-6 border-t-2 border-ink pt-5 w-full max-w-md">
                <Stat value="0" label="akun yang perlu dibuat" />
                <Stat value="2+" label="orang per pencarian" />
                <Stat value="OSM" label="data peta terbuka" />
              </dl>
            </Reveal>

            <Reveal delay={150} className="lg:col-span-6">
              <HeroTransitCard />
            </Reveal>
          </div>
        </section>

        {/* ───────── Ticker ───────── */}
        <div className="border-y-2 border-ink bg-ink text-paper overflow-hidden" aria-hidden="true">
          <div className="marquee-track flex whitespace-nowrap py-3 w-max">
            {[...TICKER, ...TICKER].map((t, i) => (
              <span key={i} className="font-mono text-sm px-6 flex items-center gap-6">
                {t}
                <span className="w-2 h-2 rounded-full bg-signal" />
              </span>
            ))}
          </div>
        </div>

        {/* ───────── Cara kerja ───────── */}
        <section id="cara-kerja" className="scroll-mt-20 max-w-6xl mx-auto px-4 sm:px-6 py-20 md:py-28">
          <Reveal>
            <div className="grid md:grid-cols-12 gap-6 mb-14">
              <p className="eyebrow md:col-span-3">01 — Cara kerja</p>
              <h2 className="md:col-span-9 font-display font-bold text-3xl sm:text-5xl leading-[1.05] tracking-tight">
                Tiga pemberhentian, dari grup chat yang ribut sampai duduk bareng di kafe.
              </h2>
            </div>
          </Reveal>

          <ol className="relative grid md:grid-cols-3 gap-10 md:gap-6">
            <div className="hidden md:block absolute top-[22px] left-0 right-0 h-[3px] bg-ink" aria-hidden="true" />
            {[
              {
                n: '1',
                title: 'Masukin titik berangkat',
                body: 'Ketik alamat kos atau kampus, atau pencet tombol GPS. Tambah teman sebanyak yang ikut.',
              },
              {
                n: '2',
                title: 'Sistem nyari jalur paling adil',
                body: 'Titik digeser pelan-pelan sampai orang yang paling jauh pun nggak kelamaan di jalan.',
              },
              {
                n: '3',
                title: 'Pilih tempat, berangkat',
                body: 'Muncul daftar kafe dan tempat nugas di sekitar titik temu, plus kira-kira ongkos bensin tiap orang.',
              },
            ].map((s, i) => (
              <Reveal key={s.n} delay={i * 120}>
                <li className="relative list-none">
                  <span className="relative z-10 flex w-12 h-12 items-center justify-center rounded-full border-[3px] border-ink bg-paper-50 font-display font-extrabold text-lg">
                    {s.n}
                  </span>
                  <h3 className="mt-5 font-display font-bold text-xl">{s.title}</h3>
                  <p className="mt-2 text-ink-700 leading-relaxed">{s.body}</p>
                </li>
              </Reveal>
            ))}
          </ol>
        </section>

        {/* ───────── Kenapa adil ───────── */}
        <section id="kenapa-adil" className="scroll-mt-20 border-t-2 border-ink bg-paper-50">
          <div className="max-w-6xl mx-auto px-4 sm:px-6 py-20 md:py-28 grid lg:grid-cols-12 gap-12">
            <Reveal className="lg:col-span-5">
              <p className="eyebrow mb-4">02 — Kenapa adil</p>
              <h2 className="font-display font-bold text-3xl sm:text-5xl leading-[1.05] tracking-tight">
                Titik tengah di peta belum tentu adil di jalan.
              </h2>
              <p className="mt-6 text-ink-700 leading-relaxed">
                Rata-rata koordinat cuma ngitung garis lurus. Padahal ada sungai, tol, dan jalan
                satu arah. TengahIn mulai dari titik tengah itu, lalu menggesernya pakai{' '}
                <em>hill climbing</em> sampai <strong>waktu tempuh terlama</strong> sekecil
                mungkin. Istilahnya <span className="font-mono text-sm bg-paper-200 px-1.5 py-0.5 rounded">minimax</span>.
              </p>
              <ul className="mt-8 space-y-3 text-sm">
                {[
                  ['Centroid', 'rata-rata koordinat sebagai titik awal'],
                  ['Rute OSRM', 'durasi dihitung dari jalan raya, bukan garis lurus'],
                  ['Minimax', 'yang paling jauh dibuat sedekat mungkin'],
                ].map(([k, v]) => (
                  <li key={k} className="flex gap-3 items-baseline">
                    <span className="font-mono text-xs font-bold uppercase tracking-wider w-24 shrink-0">{k}</span>
                    <span className="text-ink-700">{v}</span>
                  </li>
                ))}
              </ul>
            </Reveal>

            <Reveal delay={150} className="lg:col-span-7">
              <FairnessCompare />
            </Reveal>
          </div>
        </section>

        {/* ───────── FAQ ───────── */}
        <section id="faq" className="scroll-mt-20 border-t-2 border-ink">
          <div className="max-w-6xl mx-auto px-4 sm:px-6 py-20 md:py-28 grid md:grid-cols-12 gap-8">
            <Reveal className="md:col-span-4">
              <p className="eyebrow mb-4">03 — FAQ</p>
              <h2 className="font-display font-bold text-3xl sm:text-4xl leading-tight tracking-tight">
                Yang sering ditanyain.
              </h2>
            </Reveal>

            <div className="md:col-span-8 border-t-2 border-ink">
              {FAQS.map((faq, index) => {
                const isOpen = openFaqIndex === index;
                return (
                  <div key={index} className="border-b-2 border-ink">
                    <button
                      type="button"
                      onClick={() => setOpenFaqIndex(isOpen ? null : index)}
                      className="w-full py-5 flex items-center justify-between gap-4 text-left group focus-visible:outline-none focus-visible:bg-paper-200"
                      aria-expanded={isOpen}
                    >
                      <span className="flex items-baseline gap-4">
                        <span className="font-mono text-xs text-ink-500">0{index + 1}</span>
                        <span className="font-display font-semibold text-lg sm:text-xl group-hover:text-signal transition-colors">
                          {faq.q}
                        </span>
                      </span>
                      <span className="w-8 h-8 shrink-0 rounded-full border-2 border-ink flex items-center justify-center">
                        {isOpen ? <Minus className="w-4 h-4" /> : <Plus className="w-4 h-4" />}
                      </span>
                    </button>
                    {isOpen && (
                      <p className="pb-6 pl-9 pr-12 text-ink-700 leading-relaxed animate-fade-in">{faq.a}</p>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        </section>

        {/* ───────── CTA ───────── */}
        <section className="px-4 sm:px-6 pb-20">
          <Reveal>
            <div className="max-w-6xl mx-auto bg-ink text-paper rounded-lg border-2 border-ink shadow-hard-lg overflow-hidden relative">
              <svg className="absolute right-0 top-0 h-full w-1/2 opacity-30 hidden md:block" viewBox="0 0 400 300" preserveAspectRatio="xMaxYMid slice" aria-hidden="true">
                <path d="M400 40 H260 Q230 40 230 70 V150" stroke="#E5482A" strokeWidth="10" fill="none" />
                <path d="M400 260 H300 Q270 260 255 235 L230 150" stroke="#2B48D8" strokeWidth="10" fill="none" />
                <path d="M60 150 H230" stroke="#E9A90C" strokeWidth="10" fill="none" />
                <circle cx="230" cy="150" r="20" fill="#F3EEE3" stroke="#F3EEE3" strokeWidth="6" />
              </svg>
              <div className="relative p-8 sm:p-14 max-w-xl">
                <h3 className="font-display font-extrabold text-4xl sm:text-5xl leading-[1.02] tracking-tight">
                  Udah, nggak usah voting lagi.
                </h3>
                <p className="mt-4 text-paper-300 text-lg leading-relaxed">
                  Masukin lokasi semua orang, kirim hasilnya ke grup, beres.
                </p>
                <button
                  onClick={handleStart}
                  className="mt-8 inline-flex items-center gap-2 rounded-md border-2 border-paper bg-signal px-6 py-3.5 font-semibold text-white shadow-[4px_4px_0_0_#F3EEE3] transition-all hover:-translate-x-0.5 hover:-translate-y-0.5 hover:shadow-[6px_6px_0_0_#F3EEE3] active:translate-x-0.5 active:translate-y-0.5 active:shadow-none"
                >
                  Mulai sekarang
                  <ArrowUpRight className="w-5 h-5" />
                </button>
              </div>
            </div>
          </Reveal>
        </section>
      </main>

      {/* ───────── Footer ───────── */}
      <footer className="border-t-2 border-ink">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 py-6 flex flex-col sm:flex-row items-center justify-between gap-3 text-sm text-ink-700">
          <p className="font-display font-bold text-ink">
            tengah<span className="text-signal">in</span>
            <span className="font-body font-normal text-ink-500"> · proyek UAS, Surabaya 2026</span>
          </p>
          <p className="font-mono text-xs text-ink-500">Peta © kontributor OpenStreetMap</p>
        </div>
      </footer>
    </div>
  );
}

/* ───────── Pieces ───────── */

function Stat({ value, label }) {
  return (
    <div>
      <dt className="sr-only">{label}</dt>
      <dd className="font-display font-extrabold text-3xl tracking-tight">{value}</dd>
      <dd className="text-xs text-ink-500 mt-1 leading-snug">{label}</dd>
    </div>
  );
}

function HeroTransitCard() {
  const maxMins = Math.max(...HERO_RIDERS.map((r) => r.mins));
  return (
    <div className="relative">
      <div className="bg-paper-50 border-2 border-ink rounded-lg shadow-hard-lg overflow-hidden">
        {/* card header */}
        <div className="flex items-center justify-between px-4 py-2.5 border-b-2 border-ink bg-paper-100">
          <span className="font-mono text-xs font-bold tracking-wider">PETA JALUR · SURABAYA</span>
          <span className="font-mono text-xs text-ink-500">3 orang</span>
        </div>

        {/* transit map */}
        <div className="map-grid relative">
          <svg viewBox="0 0 520 320" className="w-full h-auto block" aria-label="Ilustrasi tiga jalur menuju satu titik temu">
            {/* river */}
            <path d="M330 0 C 300 90, 380 170, 340 320" stroke="#BFD3DA" strokeWidth="18" fill="none" />
            {/* lines */}
            <path className="draw-line" d="M40 60 H150 Q175 60 190 80 L250 160" stroke="#E5482A" strokeWidth="9" fill="none" strokeLinecap="round" strokeLinejoin="round" />
            <path className="draw-line" style={{ animationDelay: '0.2s' }} d="M480 70 V110 Q480 130 460 130 H330 Q310 130 295 145 L250 160" stroke="#2B48D8" strokeWidth="9" fill="none" strokeLinecap="round" strokeLinejoin="round" />
            <path className="draw-line" style={{ animationDelay: '0.4s' }} d="M60 280 H170 Q195 280 210 260 L250 160" stroke="#E9A90C" strokeWidth="9" fill="none" strokeLinecap="round" strokeLinejoin="round" />

            {/* origin stations */}
            {[
              [40, 60, 'ITS'],
              [480, 70, 'UNAIR'],
              [60, 280, 'PAKUWON'],
            ].map(([x, y, label]) => (
              <g key={label}>
                <circle cx={x} cy={y} r="9" fill="#FBF8F2" stroke="#17150F" strokeWidth="3" />
                <text
                  x={x}
                  y={y - 18}
                  textAnchor="middle"
                  fontFamily="JetBrains Mono, monospace"
                  fontSize="12"
                  fontWeight="700"
                  fill="#17150F"
                >
                  {label}
                </text>
              </g>
            ))}

            {/* meeting station */}
            <circle cx="250" cy="160" r="22" fill="#E5482A" opacity="0.25" className="pulse-ring" style={{ transformOrigin: '250px 160px' }} />
            <circle cx="250" cy="160" r="17" fill="#FBF8F2" stroke="#17150F" strokeWidth="4" />
            <circle cx="250" cy="160" r="6" fill="#17150F" />
          </svg>

          {/* station label */}
          <div className="absolute left-[52%] top-[57%] ml-6 -translate-y-1/2">
            <div className="bg-ink text-paper px-2.5 py-1.5 rounded font-mono text-[11px] leading-tight shadow-hard-sm">
              <div className="font-bold">TITIK TEMU</div>
              <div className="text-paper-300">Dharmahusada</div>
            </div>
          </div>
        </div>

        {/* travel times */}
        <div className="border-t-2 border-ink px-4 py-4 space-y-2.5">
          {HERO_RIDERS.map((r) => (
            <div key={r.name} className="flex items-center gap-3 text-sm">
              <span className="w-3 h-3 rounded-sm shrink-0" style={{ background: r.color }} />
              <span className="w-28 sm:w-36 truncate">
                <span className="font-semibold">{r.name}</span>
                <span className="text-ink-500"> · {r.from}</span>
              </span>
              <span className="flex-1 h-2 bg-paper-200 rounded-sm overflow-hidden">
                <span
                  className="block h-full"
                  style={{ width: `${(r.mins / maxMins) * 100}%`, background: r.color }}
                />
              </span>
              <span className="font-mono font-bold w-14 text-right">{r.mins} mnt</span>
            </div>
          ))}
        </div>
      </div>

      {/* floating cafe ticket */}
      <div className="absolute -bottom-16 left-2 sm:-left-6 rotate-[-3deg] bg-paper-50 border-2 border-ink rounded-md shadow-hard px-4 py-3 w-60">
        <div className="flex items-center gap-2">
          <Coffee className="w-4 h-4" />
          <span className="font-display font-bold text-sm truncate">Historica Coffee</span>
        </div>
        <div className="mt-1.5 flex items-center gap-3 text-[11px] text-ink-700 font-mono">
          <span>180 m</span>
          <span className="inline-flex items-center gap-1"><Zap className="w-3 h-3" />colokan</span>
          <span className="inline-flex items-center gap-1"><Wifi className="w-3 h-3" />wifi</span>
        </div>
      </div>

      {/* sticker */}
      <div className="absolute -top-5 -right-2 sm:-right-5 rotate-[8deg] bg-signal text-white border-2 border-ink rounded-full w-24 h-24 flex flex-col items-center justify-center text-center shadow-hard-sm">
        <span className="font-display font-extrabold text-2xl leading-none">3</span>
        <span className="font-mono text-[10px] leading-tight mt-0.5">MENIT<br />SELISIH</span>
      </div>
    </div>
  );
}

function FairnessCompare() {
  const rows = [
    {
      title: 'Rata-rata koordinat',
      tag: 'garis lurus',
      data: [
        ['Raka', 7, '#E5482A'],
        ['Sinta', 9, '#2B48D8'],
        ['Dimas', 26, '#E9A90C'],
      ],
      verdict: 'Dimas 26 mnt, yang lain santai. Selisih 19 menit.',
      bad: true,
    },
    {
      title: 'TengahIn (minimax)',
      tag: 'rute jalan',
      data: [
        ['Raka', 12, '#E5482A'],
        ['Sinta', 11, '#2B48D8'],
        ['Dimas', 14, '#E9A90C'],
      ],
      verdict: 'Paling lama 14 mnt. Selisih cuma 3 menit.',
      bad: false,
    },
  ];
  const scale = 26;

  return (
    <div className="grid gap-5">
      {rows.map((row) => (
        <div
          key={row.title}
          className={`border-2 border-ink rounded-lg p-5 sm:p-6 ${row.bad ? 'bg-paper-100' : 'bg-paper-50 shadow-hard'}`}
        >
          <div className="flex items-center justify-between mb-4">
            <h3 className="font-display font-bold text-lg">{row.title}</h3>
            <span className="font-mono text-[11px] uppercase tracking-wider border-[1.5px] border-ink rounded px-2 py-0.5">
              {row.tag}
            </span>
          </div>
          <div className="space-y-2">
            {row.data.map(([name, mins, color]) => (
              <div key={name} className="flex items-center gap-3 text-sm">
                <span className="w-12 font-semibold">{name}</span>
                <span className="flex-1 h-5 bg-paper-200 rounded-sm relative overflow-hidden">
                  <span
                    className="absolute inset-y-0 left-0 rounded-sm"
                    style={{ width: `${(mins / scale) * 100}%`, background: color, opacity: row.bad ? 0.55 : 1 }}
                  />
                </span>
                <span className="font-mono font-bold w-14 text-right">{mins} mnt</span>
              </div>
            ))}
          </div>
          <p className={`mt-4 text-sm font-medium ${row.bad ? 'text-signal-dark' : 'text-mint'}`}>
            {row.bad ? '✕ ' : '✓ '}
            {row.verdict}
          </p>
        </div>
      ))}
    </div>
  );
}
