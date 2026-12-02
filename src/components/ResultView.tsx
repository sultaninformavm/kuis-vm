import { ArrowLeft, BookOpen, CheckCircle2, Flame, Sparkles, Trophy, XCircle } from 'lucide-react';
import type { ResultResponse } from '../types/vm';

interface ResultViewProps {
  result: ResultResponse;
  onBackHome: () => void;
  onOpenHistory: () => void;
}

export function ResultView({ result, onBackHome, onOpenHistory }: ResultViewProps) {
  const { sesi, periode, user, benar_count, total_count, bonus_perfect, details } = result;
  const wrongItems = details.filter((d) => !d.benar);
  const isPassing = sesi.skor >= 75;

  return (
    <div className="max-w-4xl mx-auto px-4 sm:px-6 py-6 sm:py-9 space-y-7">
      <button
        type="button"
        onClick={onBackHome}
        className="inline-flex items-center gap-2 text-sm font-semibold text-slate-600 hover:text-slate-900 cursor-pointer"
      >
        <ArrowLeft className="w-4 h-4" />
        <span>Kembali ke Beranda</span>
      </button>

      {/* Score Celebration / Summary Header */}
      <div className="bg-white border border-slate-200 rounded-3xl p-6 sm:p-9">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-6">
          <div>
            <p className="text-xs font-semibold text-slate-500">
              Hasil Resmi · {periode.judul}
            </p>
            <h1 className="mt-1.5 font-display text-2xl sm:text-3xl font-extrabold text-slate-900">
              {benar_count === total_count
                ? 'Sempurna! Semua Standar Dikuasai'
                : isPassing
                ? 'Bagus! Pemahaman VM Memenuhi Target'
                : 'Terus Asah Pemahaman Standar VM'}
            </h1>
            <p className="mt-2 text-sm text-slate-600">
              {user.nama} · {user.nama_toko || user.toko}
            </p>
          </div>

          <div className="flex items-center gap-3 shrink-0">
            <div
              className={`px-6 py-4 rounded-2xl border text-center ${
                isPassing
                  ? 'bg-emerald-50 border-emerald-200'
                  : 'bg-amber-50 border-amber-200'
              }`}
            >
              <p className="text-xs font-semibold text-slate-600">Skor Akhir</p>
              <p
                className={`font-mono-nums text-3xl sm:text-4xl font-extrabold ${
                  isPassing ? 'text-emerald-700' : 'text-amber-700'
                }`}
              >
                {sesi.skor}%
              </p>
            </div>
          </div>
        </div>

        {/* 3 Result KPIs */}
        <div className="mt-7 pt-6 border-t border-slate-100 grid grid-cols-3 gap-3 sm:gap-5">
          <div>
            <p className="text-xs font-semibold text-slate-500">Jawaban Benar</p>
            <p className="mt-1 font-mono-nums text-xl sm:text-2xl font-bold text-slate-900">
              {benar_count} / {total_count}
            </p>
          </div>

          <div>
            <p className="text-xs font-semibold text-slate-500 flex items-center gap-1">
              <Trophy className="w-3.5 h-3.5 text-emerald-600" />
              <span>Poin Diraih</span>
            </p>
            <p className="mt-1 font-mono-nums text-xl sm:text-2xl font-bold text-emerald-700">
              +{sesi.poin_didapat}
              {bonus_perfect > 0 && (
                <span className="ml-1.5 text-xs font-sans font-semibold text-amber-600">
                  (termasuk +{bonus_perfect} bonus)
                </span>
              )}
            </p>
          </div>

          <div>
            <p className="text-xs font-semibold text-slate-500 flex items-center gap-1">
              <Flame className="w-3.5 h-3.5 text-amber-500" />
              <span>Streak Periode</span>
            </p>
            <p className="mt-1 font-mono-nums text-xl sm:text-2xl font-bold text-slate-900">
              {user.streak}
            </p>
          </div>
        </div>
      </div>

      {/* Wrong Answers & Study References Highlight (FR-23) */}
      {wrongItems.length > 0 && (
        <div className="bg-white border border-slate-200 rounded-3xl p-6 sm:p-8 space-y-5">
          <div className="flex items-center gap-2">
            <BookOpen className="w-5 h-5 text-rose-600" />
            <h2 className="font-display text-lg sm:text-xl font-bold text-slate-900">
              Perlu Ditinjau ({wrongItems.length} Soal)
            </h2>
          </div>

          <div className="divide-y divide-slate-100">
            {wrongItems.map((item) => (
              <div key={item.id_soal} className="py-4 first:pt-0 last:pb-0 space-y-2">
                <p className="text-xs font-semibold text-slate-500">
                  {item.topik} · Rujukan: {item.rujukan_judul}
                </p>
                <p className="text-sm sm:text-base font-bold text-slate-900">
                  {item.pertanyaan}
                </p>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs sm:text-sm pt-1">
                  <div className="p-2.5 rounded-xl bg-rose-50 border border-rose-200 text-rose-900 flex items-start gap-2">
                    <XCircle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
                    <span>
                      Jawaban Anda:{' '}
                      <strong>
                        {item.tipe === 'urutkan'
                          ? item.jawaban_user.split('|').join(' → ')
                          : item.jawaban_user}
                      </strong>
                    </span>
                  </div>
                  <div className="p-2.5 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-900 flex items-start gap-2">
                    <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                    <span>
                      Kunci Benar:{' '}
                      <strong>
                        {item.tipe === 'urutkan'
                          ? item.kunci_benar.split('|').join(' → ')
                          : item.kunci_benar}
                      </strong>
                    </span>
                  </div>
                </div>
                <p className="text-sm text-slate-600 leading-relaxed">{item.pembahasan}</p>
                {item.rujukan_ringkasan && (
                  <p className="text-xs text-slate-500">
                    Ringkasan materi ({item.file_id}): {item.rujukan_ringkasan}
                  </p>
                )}
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Full Breakdown of All 5 Questions */}
      <div className="bg-white border border-slate-200 rounded-3xl p-6 sm:p-8">
        <h2 className="font-display text-lg font-bold text-slate-900 mb-4">
          Ringkasan Seluruh Soal
        </h2>
        <div className="divide-y divide-slate-100">
          {details.map((item, idx) => (
            <div key={item.id_soal} className="py-3.5 flex items-start gap-3">
              {item.benar ? (
                <CheckCircle2 className="w-5 h-5 text-emerald-600 shrink-0 mt-0.5" />
              ) : (
                <XCircle className="w-5 h-5 text-rose-600 shrink-0 mt-0.5" />
              )}
              <div className="min-w-0 flex-1">
                <p className="text-xs font-semibold text-slate-500">
                  Soal {idx + 1} · {item.topik} · {item.rujukan_judul}
                </p>
                <p className="text-sm font-semibold text-slate-900 mt-0.5">
                  {item.pertanyaan}
                </p>
                <p className="text-xs text-slate-600 mt-1">{item.pembahasan}</p>
              </div>
            </div>
          ))}
        </div>

        <div className="mt-6 pt-5 border-t border-slate-100 flex flex-col sm:flex-row gap-3">
          <button
            type="button"
            onClick={onBackHome}
            className="btn-tactile flex-1 min-h-[48px] rounded-2xl bg-emerald-600 hover:bg-emerald-500 border-b-4 border-emerald-800 text-white font-display font-bold text-sm cursor-pointer"
          >
            Kembali ke Beranda
          </button>
          <button
            type="button"
            onClick={onOpenHistory}
            className="btn-tactile flex-1 min-h-[48px] rounded-2xl bg-white hover:bg-slate-50 border-2 border-slate-200 border-b-4 text-slate-800 font-display font-bold text-sm inline-flex items-center justify-center gap-2 cursor-pointer"
          >
            <Sparkles className="w-4 h-4 text-sky-600" />
            <span>Lihat Tren Riwayat</span>
          </button>
        </div>
      </div>
    </div>
  );
}
