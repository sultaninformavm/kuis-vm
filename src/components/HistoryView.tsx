import { Calendar, ChevronRight, TrendingUp } from 'lucide-react';
import type { HistoryItem } from '../types/vm';

interface HistoryViewProps {
  history: HistoryItem[];
  loading: boolean;
  onInspectPeriod: (periodId: string) => void;
}

export function HistoryView({ history, loading, onInspectPeriod }: HistoryViewProps) {
  const orderedAsc = [...history].reverse();

  const avgScore =
    history.length > 0
      ? Math.round(history.reduce((sum, item) => sum + item.skor, 0) / history.length)
      : 0;

  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 py-6 sm:py-9 space-y-7">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
        <div>
          <p className="text-xs font-semibold text-slate-500">Rekam Jejak Pemahaman VM</p>
          <h1 className="mt-1 font-display text-2xl sm:text-3xl font-extrabold text-slate-900">
            Riwayat & Tren Skor
          </h1>
        </div>
        {history.length > 0 && (
          <div className="text-sm text-slate-600">
            Rata-rata Anda:{' '}
            <span className="font-mono-nums font-bold text-slate-900">{avgScore}%</span>{' '}
            <span className="text-slate-400">·</span>{' '}
            <span className="font-mono-nums">{history.length}</span> periode selesai
          </div>
        )}
      </div>

      {loading ? (
        <div className="bg-white border border-slate-200 rounded-3xl p-8 animate-pulse space-y-4">
          <div className="h-40 bg-slate-100 rounded-2xl" />
          <div className="h-12 bg-slate-100 rounded-xl" />
        </div>
      ) : history.length === 0 ? (
        <div className="bg-white border border-slate-200 rounded-3xl p-10 text-center">
          <TrendingUp className="w-10 h-10 text-slate-300 mx-auto" />
          <h2 className="mt-3 font-display text-xl font-bold text-slate-900">
            Belum Ada Riwayat Kuis
          </h2>
          <p className="mt-1.5 text-sm text-slate-500 max-w-md mx-auto">
            Selesaikan kuis periode aktif di Beranda untuk mulai mencatat skor dan membangun grafik tren Anda.
          </p>
        </div>
      ) : (
        <>
          {/* Simple SVG Trend Chart (FR-24) */}
          <div className="bg-white border border-slate-200 rounded-3xl p-6 sm:p-7">
            <div className="flex items-center justify-between gap-4 mb-4">
              <h2 className="font-display text-base sm:text-lg font-bold text-slate-900">
                Grafik Tren Skor (%)
              </h2>
              <span className="text-xs font-semibold text-slate-500">
                Garis putus-putus = Target 75%
              </span>
            </div>

            <div className="w-full overflow-x-auto">
              <svg
                viewBox="0 0 600 190"
                className="w-full min-w-[340px] h-44"
                role="img"
                aria-label="Grafik tren skor kuis per periode"
              >
                {/* Grid lines 0, 50, 75, 100 */}
                {[0, 50, 75, 100].map((val) => {
                  const y = 150 - (val / 100) * 120;
                  const isTarget = val === 75;
                  return (
                    <g key={val}>
                      <line
                        x1="40"
                        y1={y}
                        x2="575"
                        y2={y}
                        stroke={isTarget ? '#10B981' : '#E2E8F0'}
                        strokeWidth={isTarget ? '1.5' : '1'}
                        strokeDasharray={isTarget ? '5 4' : undefined}
                      />
                      <text
                        x="32"
                        y={y + 4}
                        textAnchor="end"
                        className="fill-slate-400 text-[10px] font-mono"
                      >
                        {val}
                      </text>
                    </g>
                  );
                })}

                {/* Polyline when >= 2 points */}
                {orderedAsc.length > 1 && (
                  <polyline
                    fill="none"
                    stroke="#0284C7"
                    strokeWidth="3"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    points={orderedAsc
                      .map((item, idx) => {
                        const x =
                          60 + (idx / Math.max(1, orderedAsc.length - 1)) * 495;
                        const y = 150 - (item.skor / 100) * 120;
                        return `${x},${y}`;
                      })
                      .join(' ')}
                  />
                )}

                {/* Data points */}
                {orderedAsc.map((item, idx) => {
                  const x =
                    orderedAsc.length === 1
                      ? 300
                      : 60 + (idx / Math.max(1, orderedAsc.length - 1)) * 495;
                  const y = 150 - (item.skor / 100) * 120;
                  return (
                    <g key={item.id_sesi}>
                      <circle
                        cx={x}
                        cy={y}
                        r="6"
                        fill={item.skor >= 75 ? '#16A34A' : '#D97706'}
                        stroke="#FFFFFF"
                        strokeWidth="2"
                      />
                      <text
                        x={x}
                        y={y - 11}
                        textAnchor="middle"
                        className="fill-slate-800 text-[11px] font-bold font-mono"
                      >
                        {item.skor}%
                      </text>
                      <text
                        x={x}
                        y="174"
                        textAnchor="middle"
                        className="fill-slate-500 text-[10px]"
                      >
                        {item.id_periode}
                      </text>
                    </g>
                  );
                })}
              </svg>
            </div>
          </div>

          {/* History List */}
          <div className="bg-white border border-slate-200 rounded-3xl divide-y divide-slate-100">
            {history.map((item) => (
              <button
                key={item.id_sesi}
                type="button"
                onClick={() => onInspectPeriod(item.id_periode)}
                className="w-full px-5 sm:px-7 py-4 flex items-center justify-between gap-4 hover:bg-slate-50 transition-colors text-left cursor-pointer first:rounded-t-3xl last:rounded-b-3xl"
              >
                <div className="min-w-0">
                  <div className="flex items-center gap-2 text-xs text-slate-500">
                    <Calendar className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                    <span className="font-mono-nums">{item.id_periode}</span>
                    <span aria-hidden="true">·</span>
                    <span>
                      {item.benar_count}/{item.total_count} benar
                    </span>
                  </div>
                  <p className="mt-1 font-display font-bold text-slate-900 truncate">
                    {item.judul_periode}
                  </p>
                </div>

                <div className="flex items-center gap-4 shrink-0">
                  <div className="text-right">
                    <p
                      className={`font-mono-nums text-lg font-bold ${
                        item.skor >= 75 ? 'text-emerald-700' : 'text-amber-700'
                      }`}
                    >
                      {item.skor}%
                    </p>
                    <p className="font-mono-nums text-xs text-slate-500">
                      +{item.poin_didapat} poin
                    </p>
                  </div>
                  <ChevronRight className="w-4 h-4 text-slate-400" />
                </div>
              </button>
            ))}
          </div>
        </>
      )}
    </div>
  );
}
