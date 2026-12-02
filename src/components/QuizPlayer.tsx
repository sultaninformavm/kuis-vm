import { useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowDown,
  ArrowRight,
  ArrowUp,
  BookOpen,
  CheckCircle2,
  Flag,
  X,
  XCircle,
} from 'lucide-react';
import { reportQuestion, submitAnswer } from '../lib/api';
import type { StartSessionResponse, SubmitAnswerResponse } from '../types/vm';

interface QuizPlayerProps {
  sessionData: StartSessionResponse;
  onExit: () => void;
  onComplete: (resultMeta: { streak?: number; totalPoin?: number }) => void;
}

interface FeedbackState {
  id_soal: string;
  jawaban: string;
  benar: boolean;
  kunci_benar: string;
  pembahasan: string;
  rujukan_judul: string;
  is_completed: boolean;
  streak_baru?: number;
  total_poin_baru?: number;
}

export function QuizPlayer({ sessionData, onExit, onComplete }: QuizPlayerProps) {
  const { sesi, periode, questions, saved_answers } = sessionData;

  const [answersMap, setAnswersMap] = useState<Record<string, FeedbackState>>(() => {
    const initial: Record<string, FeedbackState> = {};
    for (const ans of saved_answers) {
      initial[ans.id_soal] = {
        id_soal: ans.id_soal,
        jawaban: ans.jawaban,
        benar: ans.benar,
        kunci_benar: ans.kunci_benar,
        pembahasan: ans.pembahasan,
        rujukan_judul: ans.rujukan_judul,
        is_completed: saved_answers.length >= questions.length,
      };
    }
    return initial;
  });

  const initialIndex = useMemo(() => {
    const firstUnanswered = questions.findIndex(
      (q) => !saved_answers.some((a) => a.id_soal === q.id_soal)
    );
    return firstUnanswered >= 0 ? firstUnanswered : Math.max(0, questions.length - 1);
  }, [questions, saved_answers]);

  const [currentIndex, setCurrentIndex] = useState<number>(initialIndex);
  const currentQuestion = questions[currentIndex];
  const currentFeedback = currentQuestion ? answersMap[currentQuestion.id_soal] : undefined;

  const [selectedChoice, setSelectedChoice] = useState<string>('');
  const [orderItems, setOrderItems] = useState<string[]>(() =>
    currentQuestion?.tipe === 'urutkan' ? [...currentQuestion.opsi] : []
  );
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);

  const [reporting, setReporting] = useState(false);
  const [reportedIds, setReportedIds] = useState<Record<string, boolean>>({});
  const [reportReason, setReportReason] = useState('');
  const [showReportBox, setShowReportBox] = useState(false);

  const syncQuestionState = (nextIdx: number) => {
    const nextQ = questions[nextIdx];
    setCurrentIndex(nextIdx);
    setSelectedChoice('');
    setOrderItems(nextQ?.tipe === 'urutkan' ? [...nextQ.opsi] : []);
    setSubmitError(null);
    setShowReportBox(false);
    setReportReason('');
  };

  const moveOrderItem = (idx: number, delta: -1 | 1) => {
    if (currentFeedback) return;
    const target = idx + delta;
    if (target < 0 || target >= orderItems.length) return;
    const copy = [...orderItems];
    [copy[idx], copy[target]] = [copy[target], copy[idx]];
    setOrderItems(copy);
  };

  const handleCheck = async () => {
    if (!currentQuestion || currentFeedback) return;
    const answerValue =
      currentQuestion.tipe === 'urutkan' ? orderItems.join('|') : selectedChoice;

    if (!answerValue) return;
    setSubmitting(true);
    setSubmitError(null);
    try {
      const res: SubmitAnswerResponse = await submitAnswer(
        sesi.id_sesi,
        currentQuestion.id_soal,
        answerValue
      );
      setAnswersMap((prev) => ({
        ...prev,
        [currentQuestion.id_soal]: {
          id_soal: res.id_soal,
          jawaban: answerValue,
          benar: res.benar,
          kunci_benar: res.kunci_benar,
          pembahasan: res.pembahasan,
          rujukan_judul: res.rujukan_judul,
          is_completed: res.is_completed,
          streak_baru: res.streak_baru,
          total_poin_baru: res.total_poin_baru,
        },
      }));
    } catch (err) {
      setSubmitError(err instanceof Error ? err.message : 'Gagal memeriksa jawaban.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleNext = () => {
    if (!currentFeedback) return;
    if (currentIndex + 1 < questions.length) {
      syncQuestionState(currentIndex + 1);
    } else {
      onComplete({
        streak: currentFeedback.streak_baru,
        totalPoin: currentFeedback.total_poin_baru,
      });
    }
  };

  const handleReportSubmit = async () => {
    if (!currentQuestion || reportedIds[currentQuestion.id_soal]) return;
    setReporting(true);
    try {
      await reportQuestion(
        currentQuestion.id_soal,
        reportReason.trim() || 'Soal/kunci perlu ditinjau kesesuaiannya dengan materi VM'
      );
      setReportedIds((prev) => ({ ...prev, [currentQuestion.id_soal]: true }));
      setShowReportBox(false);
    } catch {
      // Keep UI responsive
    } finally {
      setReporting(false);
    }
  };

  if (!currentQuestion) {
    return null;
  }

  const questionTypeLabel =
    currentQuestion.tipe === 'benar_salah'
      ? 'Benar / Salah'
      : currentQuestion.tipe === 'urutkan'
      ? 'Urutkan Langkah'
      : 'Pilihan Ganda';

  const canCheck =
    currentQuestion.tipe === 'urutkan'
      ? orderItems.length > 0
      : Boolean(selectedChoice);

  const optionLetters = ['A', 'B', 'C', 'D'];

  return (
    <div className="min-h-screen bg-slate-50 flex flex-col">
      {/* Compact Quiz Top Progress Header */}
      <header className="sticky top-0 z-20 bg-white border-b border-slate-200">
        <div className="max-w-3xl mx-auto px-4 sm:px-6 h-14 flex items-center gap-4">
          <button
            type="button"
            onClick={onExit}
            aria-label="Kembali ke Beranda"
            className="min-w-[40px] min-h-[40px] rounded-xl flex items-center justify-center text-slate-500 hover:text-slate-900 hover:bg-slate-100 transition-colors cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>

          {/* 5-Segment Progress Bar (FR-17) */}
          <div className="flex-1 grid gap-2" style={{ gridTemplateColumns: `repeat(${questions.length}, minmax(0, 1fr))` }}>
            {questions.map((q, idx) => {
              const fb = answersMap[q.id_soal];
              let barColor = 'bg-slate-200';
              if (fb) {
                barColor = fb.benar ? 'bg-emerald-500' : 'bg-rose-500';
              } else if (idx === currentIndex) {
                barColor = 'bg-sky-500';
              }
              return (
                <div
                  key={q.id_soal}
                  className={`h-3 rounded-full transition-colors duration-200 ${barColor}`}
                  aria-label={`Soal ${idx + 1}`}
                />
              );
            })}
          </div>

          <span className="font-mono-nums text-sm font-bold text-slate-700 whitespace-nowrap shrink-0">
            {currentIndex + 1} / {questions.length}
          </span>
        </div>
      </header>

      {/* Main Focused Question Stage */}
      <main className="flex-1 flex flex-col justify-between max-w-2xl w-full mx-auto px-4 sm:px-6 py-6 sm:py-10">
        <div>
          {/* Clean Unboxed Metadata */}
          <div className="flex flex-wrap items-center gap-2 text-xs font-semibold text-slate-500">
            <span className="text-sky-700">{currentQuestion.topik}</span>
            <span aria-hidden="true">·</span>
            <span>{questionTypeLabel}</span>
            <span aria-hidden="true">·</span>
            <span className="truncate max-w-[220px]">{periode.judul}</span>
          </div>

          <h1 className="mt-3 font-display text-xl sm:text-2xl font-extrabold text-slate-900 leading-snug">
            {currentQuestion.pertanyaan}
          </h1>

          {/* Options Stage */}
          <div className="mt-7 space-y-3">
            {currentQuestion.tipe === 'urutkan' ? (
              <div className="space-y-3">
                <p className="text-xs font-medium text-slate-500">
                  Susun urutan dari atas (pertama) ke bawah (terakhir) menggunakan tombol panah:
                </p>
                {orderItems.map((item, idx) => (
                  <div
                    key={item}
                    className={`flex items-center justify-between gap-3 p-4 rounded-2xl border-2 bg-white transition-colors ${
                      currentFeedback
                        ? currentFeedback.benar
                          ? 'border-emerald-500 bg-emerald-50/40'
                          : 'border-rose-400 bg-rose-50/40'
                        : 'border-slate-200'
                    }`}
                  >
                    <div className="flex items-center gap-3.5 min-w-0">
                      <span className="font-mono-nums w-7 h-7 rounded-lg bg-slate-100 text-slate-700 font-bold text-sm flex items-center justify-center shrink-0">
                        {idx + 1}
                      </span>
                      <span className="text-sm sm:text-base font-semibold text-slate-800">
                        {item}
                      </span>
                    </div>
                    {!currentFeedback && (
                      <div className="flex items-center gap-1 shrink-0">
                        <button
                          type="button"
                          onClick={() => moveOrderItem(idx, -1)}
                          disabled={idx === 0}
                          aria-label="Pindah ke atas"
                          className="min-w-[40px] min-h-[40px] rounded-xl border border-slate-200 flex items-center justify-center text-slate-600 hover:bg-slate-100 disabled:opacity-30 cursor-pointer"
                        >
                          <ArrowUp className="w-4 h-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => moveOrderItem(idx, 1)}
                          disabled={idx === orderItems.length - 1}
                          aria-label="Pindah ke bawah"
                          className="min-w-[40px] min-h-[40px] rounded-xl border border-slate-200 flex items-center justify-center text-slate-600 hover:bg-slate-100 disabled:opacity-30 cursor-pointer"
                        >
                          <ArrowDown className="w-4 h-4" />
                        </button>
                      </div>
                    )}
                  </div>
                ))}
              </div>
            ) : (
              currentQuestion.opsi.map((opt, idx) => {
                const isSelected = currentFeedback
                  ? currentFeedback.jawaban === opt
                  : selectedChoice === opt;
                const isCorrectOption = currentFeedback && currentFeedback.kunci_benar === opt;
                const isWrongSelected =
                  currentFeedback && isSelected && !currentFeedback.benar;

                let cardStyle =
                  'bg-white border-slate-200 border-b-4 hover:border-slate-300 hover:bg-slate-50 text-slate-800';
                let badgeStyle = 'bg-slate-100 text-slate-600 border-slate-200';

                if (currentFeedback) {
                  if (isCorrectOption) {
                    cardStyle =
                      'bg-emerald-50 border-emerald-500 border-b-4 text-emerald-950';
                    badgeStyle = 'bg-emerald-600 text-white border-emerald-600';
                  } else if (isWrongSelected) {
                    cardStyle = 'bg-rose-50 border-rose-500 border-b-4 text-rose-950';
                    badgeStyle = 'bg-rose-600 text-white border-rose-600';
                  } else {
                    cardStyle = 'bg-white border-slate-200 text-slate-400 opacity-75';
                    badgeStyle = 'bg-slate-100 text-slate-400 border-slate-200';
                  }
                } else if (isSelected) {
                  cardStyle = 'bg-sky-50 border-sky-500 border-b-4 text-sky-950';
                  badgeStyle = 'bg-sky-600 text-white border-sky-600';
                }

                return (
                  <button
                    key={opt}
                    type="button"
                    disabled={Boolean(currentFeedback)}
                    onClick={() => setSelectedChoice(opt)}
                    className={`btn-tactile w-full min-h-[58px] px-4 py-3.5 rounded-2xl border-2 text-left flex items-center gap-3.5 transition-colors cursor-pointer disabled:cursor-default focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-600 ${cardStyle}`}
                  >
                    <span
                      className={`w-8 h-8 rounded-xl border text-xs font-mono-nums font-bold flex items-center justify-center shrink-0 ${badgeStyle}`}
                    >
                      {currentQuestion.tipe === 'benar_salah'
                        ? opt[0]
                        : optionLetters[idx] || idx + 1}
                    </span>
                    <span className="text-sm sm:text-base font-semibold leading-snug flex-1">
                      {opt}
                    </span>
                  </button>
                );
              })
            )}
          </div>

          {submitError && (
            <div
              role="alert"
              className="mt-4 p-3.5 rounded-xl bg-rose-50 border border-rose-200 text-sm text-rose-800 flex items-center gap-2"
            >
              <AlertTriangle className="w-4 h-4 text-rose-600 shrink-0" />
              <span>{submitError}</span>
            </div>
          )}
        </div>

        {/* Bottom Check / Instant Feedback Deck */}
        <div className="mt-8 pt-4">
          {!currentFeedback ? (
            <button
              type="button"
              onClick={handleCheck}
              disabled={!canCheck || submitting}
              className="btn-tactile w-full min-h-[54px] rounded-2xl bg-emerald-600 hover:bg-emerald-500 border-b-4 border-emerald-800 text-white font-display font-bold text-base tracking-wide disabled:bg-slate-200 disabled:border-slate-300 disabled:text-slate-400 cursor-pointer disabled:cursor-not-allowed"
            >
              {submitting ? 'Memeriksa...' : 'Periksa'}
            </button>
          ) : (
            <div
              className={`rounded-3xl border-2 p-5 sm:p-6 ${
                currentFeedback.benar
                  ? 'bg-emerald-50 border-emerald-300'
                  : 'bg-rose-50 border-rose-300'
              }`}
            >
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-start gap-3">
                  {currentFeedback.benar ? (
                    <CheckCircle2 className="w-6 h-6 text-emerald-600 shrink-0 mt-0.5" />
                  ) : (
                    <XCircle className="w-6 h-6 text-rose-600 shrink-0 mt-0.5" />
                  )}
                  <div>
                    <p
                      className={`font-display text-lg font-extrabold ${
                        currentFeedback.benar ? 'text-emerald-900' : 'text-rose-900'
                      }`}
                    >
                      {currentFeedback.benar
                        ? 'Jawaban Benar · +10 Poin'
                        : 'Kurang Tepat'}
                    </p>
                    {!currentFeedback.benar && (
                      <p className="mt-1 text-sm font-semibold text-rose-900">
                        Jawaban benar:{' '}
                        <span className="underline decoration-rose-400">
                          {currentQuestion.tipe === 'urutkan'
                            ? currentFeedback.kunci_benar.split('|').join(' → ')
                            : currentFeedback.kunci_benar}
                        </span>
                      </p>
                    )}
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => setShowReportBox((v) => !v)}
                  disabled={Boolean(reportedIds[currentQuestion.id_soal])}
                  className="text-xs font-semibold text-slate-600 hover:text-slate-900 inline-flex items-center gap-1 shrink-0 cursor-pointer disabled:opacity-50"
                >
                  <Flag className="w-3.5 h-3.5" />
                  <span>
                    {reportedIds[currentQuestion.id_soal] ? 'Dilaporkan' : 'Laporkan soal'}
                  </span>
                </button>
              </div>

              <p className="mt-3 text-sm text-slate-800 leading-relaxed">
                {currentFeedback.pembahasan}
              </p>

              <div className="mt-3 flex items-center gap-2 text-xs font-semibold text-slate-600">
                <BookOpen className="w-3.5 h-3.5 text-slate-500 shrink-0" />
                <span>
                  Rujukan materi: {currentFeedback.rujukan_judul} ({currentQuestion.file_id})
                </span>
              </div>

              {showReportBox && !reportedIds[currentQuestion.id_soal] && (
                <div className="mt-3 p-3 bg-white rounded-xl border border-slate-200 flex flex-col sm:flex-row gap-2">
                  <input
                    type="text"
                    value={reportReason}
                    onChange={(e) => setReportReason(e.target.value)}
                    placeholder="Alasan singkat (mis. standar sudah berubah)..."
                    className="flex-1 px-3 py-2 text-xs border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-slate-400"
                  />
                  <button
                    type="button"
                    onClick={handleReportSubmit}
                    disabled={reporting}
                    className="px-3.5 py-2 rounded-lg bg-slate-800 text-white text-xs font-semibold whitespace-nowrap cursor-pointer"
                  >
                    {reporting ? 'Mengirim...' : 'Kirim Laporan'}
                  </button>
                </div>
              )}

              <button
                type="button"
                onClick={handleNext}
                className={`btn-tactile mt-5 w-full min-h-[52px] rounded-2xl border-b-4 text-white font-display font-bold text-base inline-flex items-center justify-center gap-2 cursor-pointer ${
                  currentFeedback.benar
                    ? 'bg-emerald-600 hover:bg-emerald-500 border-emerald-800'
                    : 'bg-rose-600 hover:bg-rose-500 border-rose-800'
                }`}
              >
                <span>
                  {currentIndex + 1 < questions.length
                    ? 'Lanjut ke Soal Berikutnya'
                    : 'Lihat Hasil Akhir'}
                </span>
                <ArrowRight className="w-5 h-5" />
              </button>
            </div>
          )}
        </div>
      </main>
    </div>
  );
}
