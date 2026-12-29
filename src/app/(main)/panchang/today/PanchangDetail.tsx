'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import { motion, AnimatePresence } from 'framer-motion';
import { ArrowLeft, ChevronLeft, ChevronRight, Globe, Share2, ShieldCheck, X } from 'lucide-react';
import { computeAstronomy } from '@sangam/panchang-engine';
import { ObservanceStatusNotice } from '@/components/ui/ObservanceStatusNotice';
import { WhyTodayCard } from '@/components/calendar/WhyTodayCard';
import { WhyTodayExplanationModal } from '@/components/calendar/WhyTodayExplanationModal';
import { useSacredCalendar, type SacredCalendarData } from '@/hooks/useSacredCalendar';
import { lunarMonthLabel } from '@/lib/calendar/lunar-month-label';
import { localSpiritualDate } from '@/lib/sacred-time';
import { PANCHANG_TRUST_META, REFERENCE_LOCATION_UJJAIN, resolveObservanceLocation } from '@/lib/panchang';
import type { ClientObservanceResult } from '@/lib/calendar/observance-formatter';
import { createClient } from '@/lib/supabase';
import { useProfileLocation } from '@/hooks/useProfileLocation';
import { useZenithSensory } from '@/contexts/ZenithSensoryContext';
import { PanchangSkyCanvas, type SkyPhase } from './PanchangSkyCanvas';
import { SolarHorizonArcWeb } from './SolarHorizonArcWeb';
import { declinationForDate, minutesNowInTimezone, parseClockMinutes, wrapMinutes } from './solarDayHelpers';

interface Props {
  lat: number;
  lon: number;
  city: string;
  tradition: string;
  timezone: string;
  isReference: boolean;
}

const TRADITION_META: Record<string, { badge: string; note: string; accent: string }> = {
  hindu: { badge: '🕉️ Vedic', note: 'Vikram Samvat', accent: '#B8541B' },
  sikh: { badge: '☬ Nanakshahi', note: 'Nanakshahi Calendar', accent: '#1a4d7b' },
  buddhist: { badge: '☸️ Buddhist', note: 'Buddhist Lunar', accent: '#5c6b1a' },
  jain: { badge: '🤲 Jain', note: 'Vira Samvat', accent: '#7b5a1a' },
};

const MONTHS = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December',
];
const DAY_LABELS = ['Su', 'Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa'];

function getSkyPhase(nowMin: number, sunriseMin: number, sunsetMin: number): SkyPhase {
  if (nowMin < sunriseMin - 60) return 'night';
  if (nowMin < sunriseMin - 15) return 'predawn';
  if (nowMin < sunriseMin + 45) return 'dawn';
  if (nowMin < (sunriseMin + sunsetMin) / 2) return 'morning';
  if (nowMin < sunsetMin - 45) return 'afternoon';
  if (nowMin < sunsetMin + 45) return 'dusk';
  if (nowMin < sunsetMin + 120) return 'evening';
  return 'night';
}

const PHASE_LABELS: Record<SkyPhase, string> = {
  night: 'Night',
  predawn: 'Pre-dawn',
  dawn: 'Dawn',
  morning: 'Morning',
  afternoon: 'Afternoon',
  dusk: 'Dusk',
  evening: 'Evening',
};

function isSameDay(a: Date, b: Date) {
  return (
    a.getFullYear() === b.getFullYear() &&
    a.getMonth() === b.getMonth() &&
    a.getDate() === b.getDate()
  );
}

const GLASS_ICON_BUTTON = {
  background: 'rgba(12, 10, 7, 0.45)',
  border: '1px solid rgba(255, 255, 255, 0.2)',
};

const INFO_TEXT: Record<string, string> = {
  Tithi: 'Lunar day (1–30). Each tithi has a presiding deity and governs which activities are auspicious.',
  Nakshatra: "Moon's mansion in 1 of 27 star-clusters. Your moon nakshatra shapes emotion, instinct, and timing.",
  Yoga: 'Sun + Moon combined longitude across 27 yogas. Indicates the overall quality and nature of the day.',
  Karana: 'Half of a tithi — the moon moves 6° per karana. There are 11 karanas, 7 movable and 4 fixed. Governs the finer timing within each tithi for rituals and acts.',
  Vara: 'Vedic day of the week. Each day has a ruling planet and presiding deity who blesses related acts.',
  Sunrise: 'Calculated for your location. Brahma Muhurta starts 96 minutes before sunrise — the ideal waking time.',
  Sunset: 'Sandhya kaal — ideal for evening prayers, japa, and quiet reflection as day meets night.',
  'Brahma Muhurta': 'The sacred pre-dawn window — 96 to 48 minutes before sunrise. The mind is clearest, subtle energies are elevated, and the shastras call this the best time for meditation, japa, and pranayama.',
  'Rahu Kaal': 'A 90-min daily window ruled by Rahu (shadow planet). Avoid starting new ventures or auspicious acts.',
  'Abhijit Muhurat': 'The most auspicious ~48-min window around solar noon. Ideal for important new beginnings.',
};

function GlassCard({ children, className = '' }: { children: React.ReactNode; className?: string }) {
  return (
    <div
      className={`rounded-2xl border backdrop-blur-md ${className}`}
      style={{
        background: 'var(--card-bg)',
        borderColor: 'var(--card-border)',
        color: 'var(--text-cream)',
      }}
    >
      {children}
    </div>
  );
}

function InfoTooltip({ text }: { text: string }) {
  const [show, setShow] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!show) return;
    function handler(e: MouseEvent) {
      if (ref.current && !ref.current.contains(e.target as Node)) setShow(false);
    }
    document.addEventListener('mousedown', handler);
    return () => document.removeEventListener('mousedown', handler);
  }, [show]);

  return (
    <div ref={ref} className="relative flex-shrink-0">
      <button
        type="button"
        onClick={(e) => {
          e.stopPropagation();
          setShow((s) => !s);
        }}
        className="flex h-5 w-5 items-center justify-center rounded-full text-[10px] font-bold transition hover:opacity-80 cursor-pointer"
        style={{
          background: 'var(--surface-soft)',
          border: '1px solid var(--card-border)',
          color: 'var(--brand-primary-strong)',
        }}
        aria-label="More info"
      >
        i
      </button>
      <AnimatePresence>
        {show && (
          <motion.div
            initial={{ opacity: 0, y: 4, scale: 0.95 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 2, scale: 0.95 }}
            transition={{ duration: 0.15 }}
            className="absolute bottom-7 right-0 z-50 w-56 rounded-xl px-3 py-2.5 text-left"
            style={{
              background: 'var(--surface-raised)',
              border: '1px solid var(--card-border)',
              color: 'var(--text-muted-warm)',
              boxShadow: '0 8px 32px rgba(0,0,0,0.28)',
            }}
          >
            <p className="text-[11px] leading-relaxed">{text}</p>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

const PLAY_MINUTES_PER_SECOND = 48;
const PLAY_TICK_MS = 50;

export default function PanchangDetail({ lat, lon, city, tradition, timezone, isReference }: Props) {
  const profileLocation = useProfileLocation();
  if (profileLocation) {
    const resolved = resolveObservanceLocation({ saved: profileLocation });
    lat = resolved.lat;
    lon = resolved.lon;
    city = resolved.label;
    timezone = resolved.tz;
    isReference = resolved.isReference;
    tradition = profileLocation.tradition;
  }

  const { playHaptic } = useZenithSensory();
  const tradMeta = TRADITION_META[tradition] ?? TRADITION_META.hindu;
  const today = useMemo(() => new Date(), []);

  const [selected, setSelected] = useState<Date>(today);
  const [viewYear, setViewYear] = useState(today.getFullYear());
  const [viewMonth, setViewMonth] = useState(today.getMonth());
  const [isLoggedIn, setIsLoggedIn] = useState(false);
  const [displayTz, setDisplayTz] = useState<'local' | 'ist'>('local');
  const [upcomingObservances, setUpcomingObservances] = useState<ClientObservanceResult[]>([]);
  const [whyTodayObservance, setWhyTodayObservance] = useState<ClientObservanceResult | null>(null);
  const [dismissedBanner, setDismissedBanner] = useState(false);

  const effectiveTimezone = displayTz === 'ist' ? 'Asia/Kolkata' : (timezone || 'Asia/Kolkata');
  const [minutes, setMinutes] = useState(() => minutesNowInTimezone(effectiveTimezone));
  const [playing, setPlaying] = useState(false);
  const [moonPeek, setMoonPeek] = useState(false);

  useEffect(() => {
    try {
      if (sessionStorage.getItem('shoonaya_dismissed_ekadashi')) setDismissedBanner(true);
    } catch {}

    const tzQuery = timezone || 'Asia/Kolkata';
    fetch(`/api/calendar/upcoming?days=7&reviewed=1&tz=${encodeURIComponent(tzQuery)}`)
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (data?.observances) setUpcomingObservances(data.observances);
      })
      .catch(() => {});
  }, [timezone]);

  const p: SacredCalendarData = useSacredCalendar(selected, lat, lon, tradition, effectiveTimezone);
  const lunarMonth = useMemo(() => (tradition === 'sikh' ? null : lunarMonthLabel(selected)), [selected, tradition]);
  const ujjainReference: SacredCalendarData = useSacredCalendar(
    selected,
    REFERENCE_LOCATION_UJJAIN.lat,
    REFERENCE_LOCATION_UJJAIN.lon,
    tradition,
    REFERENCE_LOCATION_UJJAIN.tz,
  );

  const todayObservance = useMemo(() => {
    const todayIso = localSpiritualDate(timezone, 4);
    const matches = upcomingObservances.filter(
      (observance) =>
        observance.civilDate === todayIso ||
        observance.reviewPlacementDate === todayIso ||
        observance.candidateDates.includes(todayIso),
    );
    return matches.find((observance) => observance.isPrimary) ?? matches[0] ?? null;
  }, [timezone, upcomingObservances]);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const client = createClient();
    client.auth.getUser().then(({ data }) => {
      setIsLoggedIn(!!data.user);
    });
  }, []);

  useEffect(() => {
    if (!playing) return;
    const id = setInterval(() => {
      setMinutes((m) => wrapMinutes(m + (PLAY_MINUTES_PER_SECOND * PLAY_TICK_MS) / 1000));
    }, PLAY_TICK_MS);
    return () => clearInterval(id);
  }, [playing]);

  const sunriseMin = parseClockMinutes(p.sunrise) ?? 375;
  const sunsetMin = parseClockMinutes(p.sunset) ?? 1095;
  const noonMin = (sunriseMin + sunsetMin) / 2;
  const declinationRad = useMemo(() => declinationForDate(selected), [selected]);
  const moonPhaseFrac = useMemo(() => computeAstronomy(selected).elongation / 360, [selected]);

  const skyPhase = useMemo(
    () => getSkyPhase(minutes, sunriseMin, sunsetMin),
    [minutes, sunriseMin, sunsetMin],
  );

  const isToday = isSameDay(selected, today);

  const resetNow = useCallback(() => {
    setPlaying(false);
    setMinutes(isToday ? minutesNowInTimezone(effectiveTimezone) : Math.round(noonMin));
  }, [isToday, effectiveTimezone, noonMin]);

  const scrubDelta = useCallback((delta: number) => {
    setPlaying(false);
    setMinutes((m) => wrapMinutes(m + delta));
  }, []);

  const changeMinutes = useCallback((nextMin: number) => {
    setPlaying(false);
    setMinutes(wrapMinutes(nextMin));
  }, []);

  const calendarDays = useMemo(() => {
    const firstDay = new Date(viewYear, viewMonth, 1).getDay();
    const daysInMonth = new Date(viewYear, viewMonth + 1, 0).getDate();
    const cells: (Date | null)[] = Array(firstDay).fill(null);
    for (let d = 1; d <= daysInMonth; d += 1) cells.push(new Date(viewYear, viewMonth, d));
    while (cells.length % 7 !== 0) cells.push(null);
    return cells;
  }, [viewYear, viewMonth]);

  function prevMonth() {
    if (viewMonth === 0) {
      setViewMonth(11);
      setViewYear((y) => y - 1);
    } else setViewMonth((m) => m - 1);
  }

  function nextMonth() {
    if (viewMonth === 11) {
      setViewMonth(0);
      setViewYear((y) => y + 1);
    } else setViewMonth((m) => m + 1);
  }

  const dateLabel = selected.toLocaleDateString('en-IN', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  });

  async function share() {
    const origin = typeof window !== 'undefined' ? window.location.origin : 'https://www.shoonaya.com';
    const link = `${origin}/panchang/today`;
    const text =
      `🪔 Panchang — ${dateLabel}\n\n` +
      `📅 Tithi: ${p.tithi} (${p.paksha} Paksha)\n` +
      `⭐ Nakshatra: ${p.nakshatra}\n🕉️ Yoga: ${p.yoga}\n📆 Vara: ${p.vara}\n` +
      `🌅 Sunrise: ${p.sunrise}  🌆 Sunset: ${p.sunset}\n` +
      `⚠️ Rahu Kaal: ${p.rahuKaal}\n✨ Abhijit Muhurat: ${p.abhijitMuhurat}\n\n` +
      `Check yours at: ${link}\n\n— Shoonaya`;

    if (navigator.share) {
      try {
        await navigator.share({ title: 'Daily Panchang', text });
        return;
      } catch {}
    }
    try {
      await navigator.clipboard.writeText(text);
      const toast = (await import('react-hot-toast')).default;
      toast.success('Copied to clipboard 📋');
    } catch {}
  }

  const limbs = [
    {
      key: 'Tithi' as const,
      emoji: '⏳',
      label: 'Tithi · Lunar Day',
      value: p.tithi,
      sub: p.tithiUpto ? `${p.paksha} Paksha · upto ${p.tithiUpto}` : `${p.paksha} Paksha`,
    },
    {
      key: 'Nakshatra' as const,
      emoji: '⭐',
      label: 'Nakshatra',
      value: p.nakshatra,
      sub: p.nakshatraUpto ? `upto ${p.nakshatraUpto}` : undefined,
    },
    {
      key: 'Yoga' as const,
      emoji: '🕉️',
      label: 'Yoga',
      value: p.yoga,
      sub: p.yogaUpto ? `upto ${p.yogaUpto}` : undefined,
    },
    {
      key: 'Karana' as const,
      emoji: '🌓',
      label: 'Karana',
      value: p.karana,
      sub: p.karanaUpto ? `upto ${p.karanaUpto}` : undefined,
    },
    {
      key: 'Vara' as const,
      emoji: '☀️',
      label: 'Vara',
      value: p.vara,
      sub: p.samvatYear > 0 ? `${p.samvatYear} ${p.eraName}` : undefined,
    },
  ];

  return (
    <div
      className="relative -mx-4 -mt-4 pb-28 min-h-screen"
      style={{ background: 'var(--surface-base)', color: 'var(--text-cream)' }}
    >
      {/* Top-Bleed Interactive 3D Sky & Tithi Moon Hero */}
      <div className="relative">
        <PanchangSkyCanvas
          minutes={minutes}
          sunriseMin={sunriseMin}
          sunsetMin={sunsetMin}
          noonMin={noonMin}
          latitudeDeg={lat}
          declinationRad={declinationRad}
          moonPhaseFrac={moonPhaseFrac}
          skyPhase={skyPhase}
          phaseLabel={PHASE_LABELS[skyPhase]}
          playing={playing}
          moonPeek={moonPeek}
          onScrubDelta={scrubDelta}
          onTogglePlay={() => setPlaying((pl) => !pl)}
          onToggleMoonPeek={() => setMoonPeek((mk) => !mk)}
        />

        {/* Floating Header over top scrim */}
        <div className="absolute inset-x-4 top-12 z-20 flex items-center gap-3">
          <Link
            href="/panchang"
            className="w-10 h-10 rounded-xl flex items-center justify-center transition text-white"
            style={GLASS_ICON_BUTTON}
            aria-label="Back to Panchang hub"
          >
            <ArrowLeft size={16} />
          </Link>
          <div className="flex-1 min-w-0">
            <div className="flex items-center gap-2 flex-wrap">
              <h1 className="font-serif text-xl sm:text-2xl font-semibold text-[#FAF6EF] tracking-tight leading-tight">
                Today&apos;s Panchang
              </h1>
              <span
                className="text-[10px] font-bold px-2.5 py-0.5 rounded-full text-white"
                style={{ background: tradMeta.accent }}
              >
                {tradMeta.badge}
              </span>
            </div>
            <p className="text-xs text-white/80 mt-0.5 truncate">
              {PHASE_LABELS[skyPhase]}{city ? ` · 📍 ${city}` : ''} · {effectiveTimezone}
            </p>
          </div>
          <button
            type="button"
            onClick={share}
            className="w-11 h-11 rounded-xl flex items-center justify-center transition text-white cursor-pointer"
            style={GLASS_ICON_BUTTON}
            aria-label="Share"
          >
            <Share2 size={15} />
          </button>
        </div>
      </div>

      {/* Focal Tithi + Sunrise/Sunset Dissolution Band */}
      <div className="px-4 pt-2 pb-4 text-center space-y-1.5">
        <p className="text-xs font-semibold uppercase tracking-wider" style={{ color: 'var(--brand-primary-strong)' }}>
          {dateLabel}
        </p>
        <h2 className="font-serif text-3xl sm:text-4xl font-bold" style={{ color: 'var(--text-cream)' }}>
          {p.tithi}
        </h2>
        <p className="text-sm font-semibold" style={{ color: 'var(--brand-primary-strong)' }}>
          {p.paksha} Paksha{lunarMonth ? ` · ${lunarMonth.text} ${p.labels.monthLabel}` : ''}
        </p>
        <p className="text-xs" style={{ color: 'var(--text-dim)' }}>
          {p.vara} · Sunrise {p.sunrise} · Sunset {p.sunset}
        </p>
        {timezone && timezone !== 'Asia/Kolkata' && (
          <div className="pt-1 flex justify-center">
            <button
              type="button"
              onClick={() => setDisplayTz((tz) => (tz === 'local' ? 'ist' : 'local'))}
              className="flex items-center gap-1.5 rounded-full px-3 py-1 text-[11px] font-semibold transition cursor-pointer"
              style={{
                background: 'var(--surface-soft)',
                border: '1px solid var(--card-border)',
                color: 'var(--text-cream)',
              }}
            >
              <span style={{ color: displayTz === 'local' ? 'var(--brand-primary-strong)' : 'var(--text-dim)' }}>Your time</span>
              <span style={{ color: 'var(--text-dim)' }}>↔</span>
              <span style={{ color: displayTz === 'ist' ? 'var(--brand-primary-strong)' : 'var(--text-dim)' }}>IST</span>
            </button>
          </div>
        )}
      </div>

      <div className="relative z-10 px-4 max-w-3xl mx-auto space-y-4">
        {/* Location Notice */}
        {isReference && (
          <div
            className="rounded-2xl p-4 border flex items-center gap-3"
            style={{ background: 'var(--card-bg)', borderColor: 'var(--card-border)' }}
          >
            <div
              className="w-9 h-9 rounded-xl flex items-center justify-center flex-shrink-0"
              style={{ background: 'var(--brand-primary-soft)', border: '1px solid var(--card-border)' }}
            >
              <Globe size={18} style={{ color: 'var(--brand-primary-strong)' }} />
            </div>
            <p className="text-xs" style={{ color: 'var(--text-muted-warm)' }}>
              Showing Ujjain reference timings — set your location for local times.
            </p>
            {!isLoggedIn && (
              <Link
                href="/auth"
                className="text-[11px] font-bold px-2.5 py-1.5 rounded-lg whitespace-nowrap ml-auto"
                style={{ background: 'var(--surface-soft)', color: 'var(--brand-primary-strong)' }}
              >
                Sign in
              </Link>
            )}
          </div>
        )}

        {/* Observance Uncertainty & Status Notice */}
        {todayObservance && (
          <div className="space-y-3">
            <ObservanceStatusNotice
              status={todayObservance.status}
              reviewStatus={todayObservance.reviewStatus}
              primaryDate={todayObservance.civilDate}
              alternatives={todayObservance.alternatives}
              sourceRefs={todayObservance.sourceRefs}
              requestedTradition={tradition}
            />
            <WhyTodayCard
              observance={todayObservance}
              onOpenModal={() => setWhyTodayObservance(todayObservance)}
            />
          </div>
        )}

        {/* Smart Banner */}
        {(() => {
          if (dismissedBanner || upcomingObservances.length === 0) return null;
          const todayObs = todayObservance?.status === 'resolved' ? todayObservance : null;
          if (!todayObs) return null;
          return (
            <motion.div
              initial={{ opacity: 0, y: -10 }}
              animate={{ opacity: 1, y: 0 }}
              className="relative overflow-hidden rounded-xl p-3 border"
              style={{
                background: 'var(--brand-primary-soft)',
                borderColor: 'var(--card-border)',
              }}
            >
              <button
                type="button"
                onClick={() => {
                  try { sessionStorage.setItem('shoonaya_dismissed_ekadashi', 'true'); } catch {}
                  setDismissedBanner(true);
                }}
                className="absolute top-2 right-2 cursor-pointer"
                style={{ color: 'var(--text-dim)' }}
                aria-label="Dismiss observance banner"
              >
                <X size={14} />
              </button>
              <div className="flex items-center gap-2.5">
                <span className="text-xl leading-none">{todayObs.emoji}</span>
                <div>
                  <p className="text-sm font-semibold" style={{ color: 'var(--text-cream)' }}>{todayObs.display_name}</p>
                  <p className="text-[11px] font-medium mt-0.5" style={{ color: 'var(--brand-primary-strong)' }}>Today in your timezone</p>
                </div>
              </div>
            </motion.div>
          );
        })()}

        {/* 24h Interactive Solar Horizon ARC */}
        <SolarHorizonArcWeb
          sunriseLabel={p.sunrise}
          sunsetLabel={p.sunset}
          brahmaLabel={p.brahmaMuhurta}
          abhijitLabel={p.abhijitMuhurat}
          rahuLabel={p.rahuKaal}
          declinationRad={declinationRad}
          latitudeDeg={lat}
          minutes={minutes}
          isToday={isToday}
          tzLabel={effectiveTimezone}
          infoText={INFO_TEXT}
          onChangeMinutes={changeMinutes}
          onResetNow={resetNow}
        />

        {/* Always-Visible 5-Limb Pancha-Anga Bento */}
        <GlassCard className="p-4 space-y-3">
          <div className="flex items-center justify-between">
            <span className="text-[10px] font-bold uppercase tracking-wider" style={{ color: 'var(--text-dim)' }}>
              Pancha-Anga · 5 Sacred Limbs
            </span>
            <span className="text-[11px] font-semibold" style={{ color: 'var(--brand-primary-strong)' }}>
              {p.paksha} Paksha
            </span>
          </div>

          <div
            className="rounded-xl p-3.5 border flex items-start justify-between gap-3"
            style={{ background: 'var(--card-bg-soft)', borderColor: 'var(--card-border-soft)' }}
          >
            <div>
              <p className="text-[10px] font-semibold uppercase tracking-wider" style={{ color: 'var(--text-dim)' }}>
                {limbs[0].emoji} {limbs[0].label}
              </p>
              <p className="font-serif text-xl font-bold mt-0.5">{limbs[0].value}</p>
              {limbs[0].sub && (
                <p className="text-xs mt-0.5" style={{ color: 'var(--text-dim)' }}>{limbs[0].sub}</p>
              )}
            </div>
            <InfoTooltip text={INFO_TEXT[limbs[0].key]} />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            {limbs.slice(1).map((limb) => (
              <div
                key={limb.key}
                className="rounded-xl p-3.5 border flex items-start justify-between gap-2"
                style={{ background: 'var(--card-bg-soft)', borderColor: 'var(--card-border-soft)' }}
              >
                <div className="min-w-0">
                  <p className="text-[10px] font-semibold uppercase tracking-wider" style={{ color: 'var(--text-dim)' }}>
                    {limb.emoji} {limb.label}
                  </p>
                  <p className="text-sm font-semibold mt-0.5">{limb.value}</p>
                  {limb.sub && (
                    <p className="text-[11px] mt-0.5" style={{ color: 'var(--text-dim)' }}>{limb.sub}</p>
                  )}
                </div>
                <InfoTooltip text={INFO_TEXT[limb.key]} />
              </div>
            ))}
          </div>
        </GlassCard>

        {/* Interactive Month Calendar */}
        <GlassCard className="p-4 space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="font-serif text-base font-bold flex items-center gap-2">
              <span>🗓️</span> {MONTHS[viewMonth]} {viewYear}
            </h3>
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={prevMonth}
                className="w-8 h-8 rounded-lg flex items-center justify-center border transition cursor-pointer"
                style={{ background: 'var(--surface-soft)', borderColor: 'var(--card-border)' }}
                aria-label="Previous month"
              >
                <ChevronLeft size={16} />
              </button>
              <button
                type="button"
                onClick={nextMonth}
                className="w-8 h-8 rounded-lg flex items-center justify-center border transition cursor-pointer"
                style={{ background: 'var(--surface-soft)', borderColor: 'var(--card-border)' }}
                aria-label="Next month"
              >
                <ChevronRight size={16} />
              </button>
            </div>
          </div>

          <div className="grid grid-cols-7 gap-1.5 text-center">
            {DAY_LABELS.map((d) => (
              <span key={d} className="text-[10px] font-bold uppercase tracking-wider" style={{ color: 'var(--text-dim)' }}>
                {d}
              </span>
            ))}
            {calendarDays.map((date, idx) => {
              if (!date) return <div key={`empty-${idx}`} />;
              const isSel = isSameDay(date, selected);
              const isCurToday = isSameDay(date, today);
              return (
                <button
                  key={idx}
                  type="button"
                  onClick={() => {
                    setSelected(date);
                    playHaptic('light');
                  }}
                  className="h-9 rounded-xl flex items-center justify-center text-xs font-semibold transition cursor-pointer"
                  style={
                    isSel
                      ? { background: 'var(--brand-primary)', color: '#0C0A07', fontWeight: 700 }
                      : isCurToday
                        ? { background: 'var(--brand-primary-soft)', border: '1px solid var(--brand-primary)', color: 'var(--text-cream)' }
                        : { color: 'var(--text-muted-warm)' }
                  }
                >
                  {date.getDate()}
                </button>
              );
            })}
          </div>
        </GlassCard>

        {/* Spiritual Alignment + Trust + Ujjain Reference Comparison */}
        <motion.div
          key={selected.toISOString()}
          initial={{ opacity: 0, y: 6 }}
          animate={{ opacity: 1, y: 0 }}
          className="space-y-3"
        >
          <div
            className="rounded-xl px-4 py-3 flex items-start gap-3 border"
            style={{ background: 'var(--card-bg)', borderColor: 'var(--card-border)' }}
          >
            <ShieldCheck size={16} className="shrink-0 mt-0.5" style={{ color: 'var(--brand-primary-strong)' }} />
            <div className="min-w-0">
              <p className="text-xs font-semibold">{PANCHANG_TRUST_META.methodLabel}</p>
              <p className="text-[11px] mt-0.5" style={{ color: 'var(--text-muted-warm)' }}>{PANCHANG_TRUST_META.precisionLabel}</p>
              <p className="text-[10px] leading-relaxed mt-1.5" style={{ color: 'var(--text-dim)' }}>{PANCHANG_TRUST_META.guidanceNote}</p>
            </div>
          </div>

          {!isReference && (
            <div
              className="rounded-xl px-4 py-3 flex items-start gap-3 border"
              style={{ background: 'var(--card-bg)', borderColor: 'var(--card-border)' }}
            >
              <Globe size={16} className="shrink-0 mt-0.5" style={{ color: 'var(--brand-primary-strong)' }} />
              <div className="min-w-0 flex-1">
                <p className="text-xs font-semibold">
                  {city || 'Your location'} vs. Ujjain (reference)
                </p>
                <div className="grid grid-cols-2 gap-x-3 mt-1.5 text-[11px]">
                  <div>
                    <p className="text-[10px] uppercase tracking-wide" style={{ color: 'var(--text-dim)' }}>{city || 'Your location'}</p>
                    <p className="mt-0.5" style={{ color: 'var(--text-muted-warm)' }}>{p.tithi} · Sunrise {p.sunrise}</p>
                  </div>
                  <div>
                    <p className="text-[10px] uppercase tracking-wide" style={{ color: 'var(--text-dim)' }}>Ujjain</p>
                    <p className="mt-0.5" style={{ color: 'var(--text-muted-warm)' }}>{ujjainReference.tithi} · Sunrise {ujjainReference.sunrise}</p>
                  </div>
                </div>
                {p.tithi !== ujjainReference.tithi && (
                  <p className="text-[10px] leading-relaxed mt-1.5" style={{ color: 'var(--brand-primary-strong)' }}>
                    Your tithi differs from the Ujjain reference — this is a real effect of your
                    location&apos;s own sunrise timing, not an error.
                  </p>
                )}
              </div>
            </div>
          )}

          {/* Custom Samvat block */}
          {p.samvatYear > 0 && (
            <div
              className="rounded-xl px-4 py-2.5 border flex items-center justify-between text-[11px]"
              style={{ background: 'var(--card-bg-soft)', borderColor: 'var(--card-border)', color: 'var(--text-muted-warm)' }}
            >
              <span>Vedic Era Reference</span>
              <span className="font-semibold" style={{ color: 'var(--text-cream)' }}>
                {p.samvatYear} {p.eraName}
              </span>
            </div>
          )}

          <div
            className="rounded-xl px-4 py-3 border"
            style={{ background: 'var(--brand-primary-soft)', borderColor: 'var(--card-border)' }}
          >
            <p className="text-xs leading-relaxed" style={{ color: 'var(--text-cream)' }}>
              <span className="font-semibold" style={{ color: 'var(--brand-primary-strong)' }}>Today&apos;s guidance:</span>{' '}
              {p.paksha === 'Shukla'
                ? 'Shukla Paksha — auspicious for new beginnings, prayers, and blessings. Act and grow.'
                : 'Krishna Paksha — quiet reflection. Focus on purification, ancestral gratitude, and inward practices.'}
            </p>
          </div>
        </motion.div>
      </div>

      <WhyTodayExplanationModal
        isOpen={whyTodayObservance != null}
        onClose={() => setWhyTodayObservance(null)}
        observance={whyTodayObservance}
      />
    </div>
  );
}
