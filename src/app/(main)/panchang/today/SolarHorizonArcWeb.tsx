'use client';

import { useCallback, useMemo, useRef, useState } from 'react';
import { Moon, Sun, Sunrise, Sunset, AlertTriangle } from 'lucide-react';
import {
  formatClock,
  formatDuration,
  isWithinMinutes,
  MINUTES_PER_DAY,
  parseClockMinutes,
  parseClockRange,
  sunAltitudeDeg,
  wrapMinutes,
  type SolarGeometryInput,
} from './solarDayHelpers';

interface Props {
  sunriseLabel: string;
  sunsetLabel: string;
  brahmaLabel: string;
  abhijitLabel: string;
  rahuLabel: string;
  declinationRad: number;
  latitudeDeg: number;
  minutes: number;
  isToday: boolean;
  tzLabel: string;
  infoText: Record<string, string>;
  onChangeMinutes: (next: number) => void;
  onResetNow: () => void;
}

type EventRow = {
  id: 'brahma' | 'sunrise' | 'abhijit' | 'rahu' | 'sunset';
  name: string;
  when: string;
  at: number;
  start?: number;
  end?: number;
  tone: 'auspicious' | 'caution' | 'neutral';
  icon: typeof Sun;
};

const W = 640;
const H = 180;
const PAD_X = 20;
const HORIZON_Y = 104;
const AMP_UP = 76;
const AMP_DOWN = 40;

export function SolarHorizonArcWeb({
  sunriseLabel,
  sunsetLabel,
  brahmaLabel,
  abhijitLabel,
  rahuLabel,
  declinationRad,
  latitudeDeg,
  minutes,
  isToday,
  tzLabel,
  infoText,
  onChangeMinutes,
  onResetNow,
}: Props) {
  const svgRef = useRef<SVGSVGElement | null>(null);
  const draggingRef = useRef(false);
  const [openInfo, setOpenInfo] = useState<string | null>(null);

  const sunriseMin = parseClockMinutes(sunriseLabel) ?? 375;
  const sunsetMin = parseClockMinutes(sunsetLabel) ?? 1095;
  const noonMin = (sunriseMin + sunsetMin) / 2;
  const geo: SolarGeometryInput = useMemo(
    () => ({ latitudeDeg, declinationRad, noonMinutes: noonMin }),
    [latitudeDeg, declinationRad, noonMin],
  );

  const maxPeakAlt = useMemo(() => {
    const noonAlt = Math.abs(sunAltitudeDeg(noonMin, geo));
    const nightAlt = Math.abs(sunAltitudeDeg(wrapMinutes(noonMin + 720), geo));
    return Math.max(25, noonAlt, nightAlt);
  }, [geo, noonMin]);

  const toX = useCallback((m: number) => PAD_X + (wrapMinutes(m) / MINUTES_PER_DAY) * (W - PAD_X * 2), []);
  const toY = useCallback(
    (m: number) => {
      const alt = sunAltitudeDeg(m, geo);
      if (alt >= 0) return HORIZON_Y - (alt / maxPeakAlt) * AMP_UP;
      return HORIZON_Y + (Math.abs(alt) / maxPeakAlt) * AMP_DOWN;
    },
    [geo, maxPeakAlt],
  );

  const paths = useMemo(() => {
    const cmds: string[] = [];
    for (let m = 0; m <= MINUTES_PER_DAY; m += 10) {
      const x = PAD_X + (m / MINUTES_PER_DAY) * (W - PAD_X * 2);
      const y = toY(m === MINUTES_PER_DAY ? MINUTES_PER_DAY - 0.1 : m);
      cmds.push(`${m === 0 ? 'M' : 'L'}${x.toFixed(1)},${y.toFixed(1)}`);
    }
    const lastX = (W - PAD_X).toFixed(1);
    return {
      stroke: cmds.join(' '),
      area: `${cmds.join(' ')} L${lastX},${HORIZON_Y} L${PAD_X},${HORIZON_Y} Z`,
    };
  }, [toY]);

  const segmentPath = useCallback(
    (startMin: number, endMin: number) => {
      const buildRange = (from: number, to: number) => {
        const seg: string[] = [];
        const steps = Math.max(6, Math.ceil((to - from) / 8));
        for (let i = 0; i <= steps; i += 1) {
          const m = from + ((to - from) * i) / steps;
          seg.push(`${i === 0 ? 'M' : 'L'}${toX(m).toFixed(1)},${toY(m).toFixed(1)}`);
        }
        return seg.join(' ');
      };
      return startMin <= endMin ? [buildRange(startMin, endMin)] : [buildRange(startMin, MINUTES_PER_DAY - 1), buildRange(0, endMin)];
    },
    [toX, toY],
  );

  const windows = useMemo(() => {
    const out: Array<{ id: 'brahma' | 'abhijit' | 'rahu'; start: number; end: number; color: string }> = [];
    const b = parseClockRange(brahmaLabel);
    if (b) out.push({ id: 'brahma', start: b[0], end: b[1], color: '#2A6B4A' });
    const a = parseClockRange(abhijitLabel);
    if (a) out.push({ id: 'abhijit', start: a[0], end: a[1], color: 'var(--brand-primary)' });
    const r = parseClockRange(rahuLabel);
    if (r) out.push({ id: 'rahu', start: r[0], end: r[1], color: '#D97706' });
    return out;
  }, [brahmaLabel, abhijitLabel, rahuLabel]);

  const rows: EventRow[] = useMemo(() => {
    const b = parseClockRange(brahmaLabel);
    const a = parseClockRange(abhijitLabel);
    const r = parseClockRange(rahuLabel);
    return [
      { id: 'brahma', name: 'Brahma Muhurta', when: brahmaLabel, at: b ? b[0] : sunriseMin - 96, start: b?.[0], end: b?.[1], tone: 'auspicious', icon: Moon },
      { id: 'sunrise', name: 'Sunrise', when: sunriseLabel, at: sunriseMin, tone: 'neutral', icon: Sunrise },
      { id: 'abhijit', name: 'Abhijit Muhurat', when: abhijitLabel, at: a ? a[0] : Math.round(noonMin - 24), start: a?.[0], end: a?.[1], tone: 'auspicious', icon: Sun },
      { id: 'rahu', name: 'Rahu Kaal', when: rahuLabel, at: r ? r[0] : sunriseMin + 120, start: r?.[0], end: r?.[1], tone: 'caution', icon: AlertTriangle },
      { id: 'sunset', name: 'Sunset', when: sunsetLabel, at: sunsetMin, tone: 'neutral', icon: Sunset },
    ];
  }, [brahmaLabel, abhijitLabel, rahuLabel, sunriseLabel, sunsetLabel, sunriseMin, sunsetMin, noonMin]);

  const scrubAtClientX = useCallback(
    (clientX: number) => {
      const svg = svgRef.current;
      if (!svg) return;
      const rect = svg.getBoundingClientRect();
      if (!rect.width) return;
      const svgX = ((clientX - rect.left) / rect.width) * W;
      const ratio = Math.max(0, Math.min(1, (svgX - PAD_X) / (W - PAD_X * 2)));
      onChangeMinutes(Math.round(ratio * (MINUTES_PER_DAY - 1)));
    },
    [onChangeMinutes],
  );

  const curAlt = Math.round(sunAltitudeDeg(minutes, geo));
  const cx = toX(minutes);
  const cy = toY(minutes);

  return (
    <div
      className="rounded-2xl border p-4 space-y-3"
      style={{
        background: 'var(--card-bg)',
        borderColor: 'var(--card-border)',
        color: 'var(--text-cream)',
      }}
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <p className="text-[10px] font-bold uppercase tracking-wider" style={{ color: 'var(--text-dim)' }}>
            Solar Horizon · 24h Arc ({tzLabel})
          </p>
          <div className="flex items-baseline gap-2 mt-0.5">
            <span className="font-serif text-xl font-bold">{formatClock(minutes)}</span>
            <span className="text-xs" style={{ color: 'var(--text-dim)' }}>
              {curAlt >= 0 ? `${curAlt}° above horizon` : `${Math.abs(curAlt)}° below horizon`}
            </span>
          </div>
        </div>
        <button
          type="button"
          onClick={onResetNow}
          className="min-h-[36px] px-3 rounded-xl text-xs font-semibold transition cursor-pointer"
          style={{
            background: 'var(--brand-primary-soft)',
            color: 'var(--brand-primary-strong)',
            border: '1px solid var(--card-border)',
          }}
        >
          {isToday ? 'Reset Now' : 'Jump Noon'}
        </button>
      </div>

      {/* Interactive 24h Solar SVG Chart */}
      <div
        className="rounded-xl overflow-hidden border"
        style={{ background: 'var(--surface-soft)', borderColor: 'var(--card-border-soft)' }}
      >
        <svg
          ref={svgRef}
          viewBox={`0 0 ${W} ${H}`}
          className="w-full h-auto block cursor-ew-resize touch-none select-none"
          onPointerDown={(e) => {
            draggingRef.current = true;
            e.currentTarget.setPointerCapture(e.pointerId);
            scrubAtClientX(e.clientX);
          }}
          onPointerMove={(e) => {
            if (draggingRef.current) scrubAtClientX(e.clientX);
          }}
          onPointerUp={() => {
            draggingRef.current = false;
          }}
          role="slider"
          aria-label="Scrub 24-hour solar position"
          aria-valuemin={0}
          aria-valuemax={MINUTES_PER_DAY - 1}
          aria-valuenow={Math.round(wrapMinutes(minutes))}
        >
          <defs>
            <linearGradient id="webSolarDayFill" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0" stopColor="var(--brand-primary)" stopOpacity="0.32" />
              <stop offset="1" stopColor="var(--brand-primary)" stopOpacity="0.02" />
            </linearGradient>
          </defs>

          <rect x={0} y={HORIZON_Y} width={W} height={H - HORIZON_Y} fill="rgba(0,0,0,0.06)" />
          <line x1={PAD_X} y1={HORIZON_Y} x2={W - PAD_X} y2={HORIZON_Y} stroke="var(--card-border)" strokeWidth="1" strokeDasharray="5,4" />

          <path d={paths.area} fill="url(#webSolarDayFill)" />
          <path d={paths.stroke} fill="none" stroke="var(--text-dim)" strokeOpacity="0.45" strokeWidth="2.2" />

          {windows.map((w) =>
            segmentPath(w.start, w.end).map((d, idx) => (
              <path
                key={`${w.id}-${idx}`}
                d={d}
                fill="none"
                stroke={w.color}
                strokeWidth="4.5"
                strokeLinecap="round"
              />
            )),
          )}

          <circle cx={toX(sunriseMin)} cy={HORIZON_Y} r="4" fill="var(--surface-base)" stroke="var(--brand-primary-strong)" strokeWidth="1.8" />
          <circle cx={toX(sunsetMin)} cy={HORIZON_Y} r="4" fill="var(--surface-base)" stroke="var(--brand-primary-strong)" strokeWidth="1.8" />

          <line x1={cx} y1={14} x2={cx} y2={HORIZON_Y + AMP_DOWN} stroke="var(--brand-primary)" strokeOpacity="0.5" strokeWidth="1.5" />
          <circle cx={cx} cy={cy} r="12" fill="var(--brand-primary)" fillOpacity="0.22" />
          <circle cx={cx} cy={cy} r="6" fill={curAlt >= 0 ? 'var(--brand-primary)' : 'var(--text-cream)'} stroke="var(--surface-base)" strokeWidth="2" />

          {[0, 360, 720, 1080, 1439].map((tick) => (
            <text
              key={tick}
              x={toX(tick)}
              y={H - 10}
              fill="var(--text-dim)"
              fontSize="11"
              fontWeight="600"
              textAnchor={tick === 0 ? 'start' : tick === 1439 ? 'end' : 'middle'}
            >
              {tick === 0 ? '12a' : tick === 360 ? '6a' : tick === 720 ? '12p' : tick === 1080 ? '6p' : '12a'}
            </text>
          ))}
        </svg>
      </div>

      {/* Clickable Muhurta & Sun Rows */}
      <div className="space-y-2">
        {rows.map((row) => {
          const Icon = row.icon;
          const isActive =
            row.start !== undefined && row.end !== undefined
              ? isWithinMinutes(minutes, row.start, row.end)
              : Math.abs(wrapMinutes(minutes) - row.at) <= 8;
          const remaining = isActive && row.end !== undefined ? wrapMinutes(row.end - wrapMinutes(minutes)) : null;
          const tip = infoText[row.name];
          const isExpanded = openInfo === row.name;

          return (
            <div key={row.id}>
              <div
                onClick={() => onChangeMinutes(row.at)}
                role="button"
                tabIndex={0}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    onChangeMinutes(row.at);
                  }
                }}
                className="flex items-center gap-3 rounded-xl px-3.5 py-2.5 border transition cursor-pointer"
                style={{
                  background: isActive ? 'var(--brand-primary-soft)' : 'var(--card-bg-soft)',
                  borderColor: isActive ? 'var(--brand-primary)' : 'var(--card-border-soft)',
                }}
              >
                <div
                  className="w-8 h-8 rounded-lg flex items-center justify-center shrink-0"
                  style={{ background: 'var(--surface-soft)' }}
                >
                  <Icon
                    size={15}
                    style={{
                      color:
                        row.tone === 'caution'
                          ? '#D97706'
                          : row.tone === 'auspicious'
                            ? '#2A6B4A'
                            : 'var(--brand-primary-strong)',
                    }}
                  />
                </div>
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="text-xs font-semibold">{row.name}</span>
                    {isActive && (
                      <span
                        className="text-[10px] font-bold px-2 py-0.5 rounded-full"
                        style={{ background: 'var(--brand-primary)', color: '#0C0A07' }}
                      >
                        {remaining && remaining > 0 ? `NOW · ${formatDuration(remaining)} left` : 'NOW'}
                      </span>
                    )}
                  </div>
                  <p className="text-xs mt-0.5" style={{ color: row.tone === 'caution' ? '#D97706' : 'var(--text-dim)' }}>
                    {row.when}
                  </p>
                </div>
                {tip && (
                  <button
                    type="button"
                    aria-label={`About ${row.name}`}
                    onClick={(e) => {
                      e.stopPropagation();
                      setOpenInfo((prev) => (prev === row.name ? null : row.name));
                    }}
                    className="w-7 h-7 rounded-full flex items-center justify-center text-[11px] font-bold shrink-0 cursor-pointer"
                    style={{
                      background: 'var(--surface-soft)',
                      border: '1px solid var(--card-border)',
                      color: 'var(--brand-primary-strong)',
                    }}
                  >
                    i
                  </button>
                )}
              </div>
              {tip && isExpanded && (
                <div
                  className="mt-1.5 rounded-xl px-3.5 py-2 text-xs leading-relaxed border"
                  style={{
                    background: 'var(--surface-soft)',
                    borderColor: 'var(--card-border)',
                    color: 'var(--text-muted-warm)',
                  }}
                >
                  {tip}
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}
