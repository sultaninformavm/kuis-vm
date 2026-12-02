import { ArrowRight, BookOpen, Calendar, CheckCircle2, Clock, Flame, Lock, Play, Trophy } from 'lucide-react';
import type { ActivePeriodResponse, UserProfile } from '../types/vm';

interface HomeViewProps {
  user: UserProfile;
  periodData: ActivePeriodResponse | null;
  loading: boolean;
  startingQuiz: boolean;
  onStartQuiz: () => void;
  onViewResult: () => void;
  onOpenHistory: () => void;
}

export function HomeView({
  user,
  periodData,
  loading,
  startingQuiz,
  onStartQuiz,
  onViewResult,
  onOpenHistory,
}: HomeViewProps) {
  const periode = periodData?.periode || null;
  const session = periodData?.session || null;
  const isCompleted = Boolean(session?.selesai);
  const isInProgress = Boolean(session && !session.selesai);
  const isLocked = Boolean(periodData?.is_locked);
  const totalCount = session?.total_count || periodData?.config.jumlah_soal || 5;

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 py-6 sm:py-9 space-y-8">
      {/* Greeting & Unboxed Identity Metadata */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <p className="text-sm font-medium text-slate-500">
            {user.nama_toko || user.toko} · {user.email}
          </p>
          <h1 className="mt-1 font-display text-2xl sm:text-3xl font-extrabold text-slate-900">
            Halo, {user.nama.split(' ')[0]}
          </h1>
        </div>
        <button
          type="button"
          onClick={onOpenHistory}
          className="self-start sm:self-auto text-sm font-semibold text-emerald-700 hover:text-emerald-800 inline-flex items-center gap-1.5 cursor-pointer"
        >
          <span>Lihat Riwayat Skor</span>
          <ArrowRight className="w-4 h-4" />
        </button>
      </div>

      {/* 3-Column KPI Strip */}
      <div className="grid grid-cols-3 gap-3 sm:gap-5">
        <div className="bg-white border border-slate-200 rounded-2xl p-4 sm:p-5">
          <div className="flex items-center gap-2 text-xs sm:text-sm font-semibold text-slate-500">
            <Flame className="w-4 h-4 text-amber-500 shrink-0" />
            <span className="truncate">Streak Periode</span>
          </div>
          <p className="mt-2 font-mono-nums text-2xl sm:text-3xl font-bold text-slate-900">
            {user.streak}
          </p>
          <p className="mt-0.5 text-xs text-slate-500 hidden sm:block">Periode berturut-turut</p>
        </div>

        <div className="bg-white border border-slate-200 rounded-2xl p-4 sm:p-5">
          <div className="flex items-center gap-2 text-xs sm:text-sm font-semibold text-slate-500">
            <Trophy className="w-4 h-4 text-emerald-600 shrink-0" />
            <span className="truncate">Total Poin</span>
          </div>
          <p className="mt-2 font-mono-nums text-2xl sm:text-3xl font-bold text-slate-900">
            {user.total_poin}
          </p>
          <p className="mt-0.5 text-xs text-slate-500 hidden sm:block">10/soal + 10 bonus 5/5</p>
        </div>

        <div className="bg-white border border-slate-200 rounded-2xl p-4 sm:p-5">
          <div className="flex items-center gap-2 text-xs sm:text-sm font-semibold text-slate-500">
            <CheckCircle2 className="w-4 h-4 text-sky-600 shrink-0" />
            <span className="truncate">Status Kini</span>
          </div>
          <p className="mt-2 font-display text-lg sm:text-2xl font-bold text-slate-900 truncate">
            {isCompleted ? 'Selesai' : isInProgress ? `${session?.answered_count}/${totalCount}` : 'Belum'}
          </p>
          <p className="mt-0.5 text-xs text-slate-500 hidden sm:block">
            {isCompleted ? `Skor ${session?.skor}%` : 'Periode aktif'}
          </p>
        </div>
      </div>

      {/* Dominant Focal Anchor: Active Period Quiz Stage */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
        <div className="lg:col-span-8 bg-white border border-slate-200 rounded-3xl p-6 sm:p-8 flex flex-col justify-between">
          {loading ? (
            <div className="space-y-4 animate-pulse">
              <div className="h-4 w-36 bg-slate-200 rounded" />
              <div className="h-8 w-3/4 bg-slate-200 rounded" />
              <div className="h-14 w-full bg-slate-100 rounded-2xl mt-6" />
            </div>
          ) : !periode ? (
            <div className="py-8 text-center">
              <Calendar className="w-10 h-10 text-slate-300 mx-auto" />
              <h2 className="mt-3 font-display text-xl font-bold text-slate-900">
                Belum Ada Periode Kuis Aktif
              </h2>
              <p className="mt-1.5 text-sm text-slate-500">
                Admin VM Pusat akan membuka link kuis dwimingguan berikutnya segera.
              </p>
            </div>
          ) : (
            <>
              <div>
                <div className="flex flex-wrap items-center gap-2 text-xs font-semibold text-slate-500">
                  <span className="text-emerald-700">Periode Aktif</span>
                  <span aria-hidden="true">·</span>
                  <span className="font-mono-nums">
                    {periode.tanggal_buka} s.d. {periode.tanggal_tutup}
                  </span>
                  <span aria-hidden="true">·</span>
                  <span>{totalCount} Soal Acak</span>
                </div>

                <h2 className="mt-3 font-display text-2xl sm:text-3xl font-extrabold text-slate-900">
                  {periode.judul}
                </h2>

                <p className="mt-3 text-sm sm:text-base text-slate-600 leading-relaxed max-w-2xl">
                  {isCompleted
                    ? `Hebat! Anda telah menuntaskan kuis periode ini dengan skor ${session?.skor}% dan meraih ${session?.poin_didapat} poin.`
                    : isInProgress
                    ? `Progres Anda tersimpan otomatis (${session?.answered_count} dari ${totalCount} soal dijawab). Lanjutkan dari soal terakhir tanpa kehilangan poin.`
                    : 'Soal dipilih acak khusus untuk akun Anda dari materi Visual Merchandising resmi. Jawab satu per satu untuk langsung melihat pembahasan.'}
                </p>

                {isInProgress && (
                  <div className="mt-5">
                    <div className="grid grid-cols-5 gap-2 max-w-md">
                      {Array.from({ length: totalCount }).map((_, idx) => (
                        <div
                          key={idx}
                          className={`h-2.5 rounded-full ${
                            idx < (session?.answered_count || 0)
                              ? 'bg-emerald-500'
                              : 'bg-slate-200'
                          }`}
                        />
                      ))}
                    </div>
                  </div>
                )}
              </div>

              <div className="mt-8 pt-6 border-t border-slate-100 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                {isCompleted ? (
                  <button
                    type="button"
                    onClick={onViewResult}
                    className="btn-tactile w-full sm:w-auto min-h-[52px] px-7 py-3.5 rounded-2xl bg-sky-600 hover:bg-sky-500 border-b-4 border-sky-800 text-white font-display font-bold text-base inline-flex items-center justify-center gap-2.5 cursor-pointer"
                  >
                    <CheckCircle2 className="w-5 h-5" />
                    <span>Lihat Hasil & Pembahasan</span>
                  </button>
                ) : isLocked ? (
                  <div className="inline-flex items-center gap-2.5 px-4 py-3 rounded-2xl bg-slate-100 text-slate-700 text-sm font-semibold">
                    <Lock className="w-4 h-4 text-slate-500 shrink-0" />
                    <span>{periodData?.lock_reason || 'Kuis periode ini sedang terkunci.'}</span>
                  </div>
                ) : (
                  <button
                    type="button"
                    onClick={onStartQuiz}
                    disabled={startingQuiz}
                    className="btn-tactile w-full sm:w-auto min-h-[52px] px-8 py-3.5 rounded-2xl bg-emerald-600 hover:bg-emerald-500 border-b-4 border-emerald-800 text-white font-display font-bold text-base inline-flex items-center justify-center gap-2.5 disabled:opacity-60 cursor-pointer"
                  >
                    <Play className="w-5 h-5 fill-current" />
                    <span>
                      {startingQuiz
                        ? 'Menyiapkan 5 Soal...'
                        : isInProgress
                        ? `Lanjutkan Kuis (${session?.answered_count}/${totalCount})`
                        : 'Mulai Kuis 5 Soal'}
                    </span>
                  </button>
                )}

                <div className="flex items-center gap-2 text-xs text-slate-500">
                  <Clock className="w-4 h-4 text-slate-400 shrink-0" />
                  <span>1 percobaan resmi per periode · Tahan refresh</span>
                </div>
              </div>
            </>
          )}
        </div>

        {/* Side Guide Card (Clean Rules & Scoring Info) */}
        <div className="lg:col-span-4 bg-white border border-slate-200 rounded-3xl p-6 sm:p-7 flex flex-col justify-between">
          <div>
            <div className="flex items-center gap-2 text-sm font-bold text-slate-900">
              <BookOpen className="w-4 h-4 text-emerald-600" />
              <span>Aturan & Poin Kuis VM</span>
            </div>
            <ul className="mt-4 space-y-3.5 text-sm text-slate-600">
              <li className="flex items-start gap-2.5">
                <span className="font-mono-nums font-bold text-emerald-700">01.</span>
                <span>Setiap jawaban benar bernilai <strong className="text-slate-900">+10 poin</strong>.</span>
              </li>
              <li className="flex items-start gap-2.5">
                <span className="font-mono-nums font-bold text-emerald-700">02.</span>
                <span>Raih skor sempurna 5/5 untuk bonus tambahan <strong className="text-slate-900">+10 poin</strong>.</span>
              </li>
              <li className="flex items-start gap-2.5">
                <span className="font-mono-nums font-bold text-emerald-700">03.</span>
                <span>Setiap soal memuat rujukan langsung dari dokumen SOP VM resmi.</span>
              </li>
              <li className="flex items-start gap-2.5">
                <span className="font-mono-nums font-bold text-emerald-700">04.</span>
                <span>Target kelulusan tim toko adalah rata-rata skor <strong className="text-slate-900">≥ 75%</strong>.</span>
              </li>
            </ul>
          </div>

          <div className="mt-6 pt-5 border-t border-slate-100 text-xs text-slate-500">
            Pengerjaan dilakukan 1 soal per layar dan progres tersimpan otomatis setiap Anda menekan tombol Periksa.
          </div>
        </div>
      </div>
    </div>
  );
}
