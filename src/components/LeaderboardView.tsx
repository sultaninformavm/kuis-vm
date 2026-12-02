import { useState } from 'react';
import { Award, Building2, Flame, Users } from 'lucide-react';
import type { LeaderboardResponse } from '../lib/api';

interface LeaderboardViewProps {
  data: LeaderboardResponse | null;
  loading: boolean;
  currentEmail: string;
}

export function LeaderboardView({ data, loading, currentEmail }: LeaderboardViewProps) {
  const [viewMode, setViewMode] = useState<'store' | 'individual'>('store');

  const showIndividualTab =
    Boolean(data?.show_individual) && (data?.individual_leaderboard?.length || 0) > 0;

  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 py-6 sm:py-9 space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <p className="text-xs font-semibold text-slate-500">
            {data?.periode ? data.periode.judul : 'Periode Berjalan'}
          </p>
          <h1 className="mt-1 font-display text-2xl sm:text-3xl font-extrabold text-slate-900">
            Peringkat Pemahaman VM
          </h1>
        </div>

        {showIndividualTab && (
          <div className="inline-flex p-1 bg-slate-200/70 rounded-xl self-start sm:self-auto">
            <button
              type="button"
              onClick={() => setViewMode('store')}
              className={`px-3.5 py-2 rounded-lg text-xs sm:text-sm font-semibold inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer transition-colors ${
                viewMode === 'store'
                  ? 'bg-white text-slate-900 shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <Building2 className="w-4 h-4" />
              <span>Per Toko</span>
            </button>
            <button
              type="button"
              onClick={() => setViewMode('individual')}
              className={`px-3.5 py-2 rounded-lg text-xs sm:text-sm font-semibold inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer transition-colors ${
                viewMode === 'individual'
                  ? 'bg-white text-slate-900 shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <Users className="w-4 h-4" />
              <span>Individu</span>
            </button>
          </div>
        )}
      </div>

      {loading || !data ? (
        <div className="bg-white border border-slate-200 rounded-3xl p-8 animate-pulse space-y-3">
          <div className="h-10 bg-slate-100 rounded-xl" />
          <div className="h-10 bg-slate-100 rounded-xl" />
          <div className="h-10 bg-slate-100 rounded-xl" />
        </div>
      ) : viewMode === 'store' || !showIndividualTab ? (
        <div className="bg-white border border-slate-200 rounded-3xl overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50/70 text-xs font-semibold text-slate-500">
                  <th className="py-3.5 px-4 sm:px-6 w-14">Peringkat</th>
                  <th className="py-3.5 px-4">Toko</th>
                  <th className="py-3.5 px-4 text-right">Partisipasi</th>
                  <th className="py-3.5 px-4 sm:px-6 text-right">Rata-rata Skor</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-sm">
                {data.store_leaderboard.map((row, idx) => (
                  <tr key={row.kode_toko} className="hover:bg-slate-50/80 transition-colors">
                    <td className="py-3.5 px-4 sm:px-6 font-mono-nums font-bold text-slate-700">
                      #{idx + 1}
                    </td>
                    <td className="py-3.5 px-4">
                      <p className="font-semibold text-slate-900">{row.nama_toko}</p>
                      <p className="text-xs text-slate-500">
                        {row.kode_toko} · {row.area}
                      </p>
                    </td>
                    <td className="py-3.5 px-4 text-right font-mono-nums text-slate-700">
                      {row.peserta_selesai}/{row.peserta_terdaftar}{' '}
                      <span className="text-xs text-slate-400">({row.completion_rate}%)</span>
                    </td>
                    <td className="py-3.5 px-4 sm:px-6 text-right">
                      <span
                        className={`font-mono-nums font-bold ${
                          row.rata_rata_skor >= 75
                            ? 'text-emerald-700'
                            : row.rata_rata_skor > 0
                            ? 'text-amber-700'
                            : 'text-slate-400'
                        }`}
                      >
                        {row.rata_rata_skor}%
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      ) : (
        <div className="bg-white border border-slate-200 rounded-3xl overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50/70 text-xs font-semibold text-slate-500">
                  <th className="py-3.5 px-4 sm:px-6 w-14">Peringkat</th>
                  <th className="py-3.5 px-4">Peserta</th>
                  <th className="py-3.5 px-4 text-right">Streak</th>
                  <th className="py-3.5 px-4 sm:px-6 text-right">Total Poin</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-sm">
                {data.individual_leaderboard.map((row, idx) => {
                  const isMe = row.email.toLowerCase() === currentEmail.toLowerCase();
                  return (
                    <tr
                      key={row.email}
                      className={isMe ? 'bg-emerald-50/50' : 'hover:bg-slate-50/80 transition-colors'}
                    >
                      <td className="py-3.5 px-4 sm:px-6 font-mono-nums font-bold text-slate-700">
                        {idx === 0 ? (
                          <span className="inline-flex items-center gap-1 text-amber-600">
                            <Award className="w-4 h-4" />1
                          </span>
                        ) : (
                          `#${idx + 1}`
                        )}
                      </td>
                      <td className="py-3.5 px-4">
                        <p className="font-semibold text-slate-900">
                          {row.nama} {isMe && <span className="text-emerald-700">(Anda)</span>}
                        </p>
                        <p className="text-xs text-slate-500">{row.nama_toko}</p>
                      </td>
                      <td className="py-3.5 px-4 text-right font-mono-nums text-slate-700">
                        <span className="inline-flex items-center gap-1">
                          <Flame className="w-3.5 h-3.5 text-amber-500" />
                          {row.streak}
                        </span>
                      </td>
                      <td className="py-3.5 px-4 sm:px-6 text-right font-mono-nums font-bold text-emerald-700">
                        {row.total_poin}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
