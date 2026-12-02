import { AlertCircle, CheckCircle2, Flame, Layers, Sparkles } from 'lucide-react';

interface LoginViewProps {
  onSignIn: () => void;
  loading: boolean;
  error: string | null;
}

export function LoginView({ onSignIn, loading, error }: LoginViewProps) {
  return (
    <div className="min-h-screen bg-slate-50 flex flex-col justify-center py-10 px-4 sm:px-8">
      <div className="max-w-5xl w-full mx-auto grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-stretch">
        {/* Left Story & Visual Showcase */}
        <div className="lg:col-span-7 flex flex-col justify-between bg-white border border-slate-200 rounded-3xl p-7 sm:p-10">
          <div>
            <p className="text-xs font-semibold tracking-wide text-emerald-700">
              Visual Merchandising Academy · Edisi Tim Toko
            </p>
            <h1 className="mt-3 font-display text-3xl sm:text-4xl font-extrabold text-slate-900 leading-tight">
              Jaga standar display toko tetap tajam dalam 3 menit.
            </h1>
            <p className="mt-4 text-base text-slate-600 leading-relaxed max-w-xl">
              Setiap 2 minggu, kerjakan 5 soal praktis yang disusun langsung dari buku panduan VM resmi di Google Drive—lengkap dengan pembahasan instan dan rujukan materi.
            </p>
          </div>

          {/* Custom Inline SVG Showroom Illustration */}
          <div className="my-8 bg-slate-50 border border-slate-200 rounded-2xl p-5 flex items-center justify-center">
            <svg
              viewBox="0 0 480 180"
              className="w-full max-w-md h-auto"
              role="img"
              aria-label="Ilustrasi tata letak showroom furnitur dan pencahayaan Visual Merchandising"
            >
              <rect x="16" y="138" width="448" height="10" rx="5" fill="#CBD5E1" />
              {/* Spotlight track */}
              <line x1="70" y1="20" x2="410" y2="20" stroke="#334155" strokeWidth="4" strokeLinecap="round" />
              <polygon points="150,24 115,118 185,118" fill="#FEF3C7" opacity="0.6" />
              <polygon points="330,24 295,118 365,118" fill="#FEF3C7" opacity="0.6" />
              <rect x="142" y="16" width="16" height="12" rx="3" fill="#0F172A" />
              <rect x="322" y="16" width="16" height="12" rx="3" fill="#0F172A" />
              {/* Rug anchoring sofa */}
              <rect x="95" y="128" width="210" height="12" rx="4" fill="#10B981" opacity="0.25" />
              {/* Sofa */}
              <rect x="108" y="84" width="184" height="44" rx="10" fill="#0F766E" />
              <rect x="102" y="96" width="20" height="34" rx="6" fill="#115E59" />
              <rect x="278" y="96" width="20" height="34" rx="6" fill="#115E59" />
              {/* 3 Cushions (Rule of odd numbers) */}
              <rect x="132" y="74" width="26" height="22" rx="5" fill="#F59E0B" />
              <rect x="187" y="70" width="28" height="26" rx="5" fill="#F8FAFC" />
              <rect x="242" y="76" width="24" height="20" rx="5" fill="#38BDF8" />
              {/* Coffee Table & Rule of Three Accessories */}
              <rect x="155" y="120" width="90" height="8" rx="3" fill="#78350F" />
              <rect x="168" y="128" width="6" height="10" fill="#451A03" />
              <rect x="226" y="128" width="6" height="10" fill="#451A03" />
              <rect x="176" y="100" width="10" height="20" rx="4" fill="#0284C7" />
              <rect x="192" y="106" width="8" height="14" rx="3" fill="#F59E0B" />
              <circle cx="210" cy="114" r="6" fill="#E2E8F0" />
              {/* Floor Lamp */}
              <line x1="356" y1="62" x2="356" y2="138" stroke="#475569" strokeWidth="4" />
              <polygon points="338,64 374,64 366,42 346,42" fill="#FBBF24" />
              <rect x="344" y="134" width="24" height="6" rx="3" fill="#334155" />
            </svg>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 pt-4 border-t border-slate-100">
            <div className="flex items-start gap-2.5">
              <Layers className="w-5 h-5 text-emerald-600 shrink-0 mt-0.5" />
              <div>
                <p className="text-sm font-bold text-slate-900">5 Soal Terkurasi</p>
                <p className="text-xs text-slate-500 mt-0.5">Acak unik per peserta</p>
              </div>
            </div>
            <div className="flex items-start gap-2.5">
              <CheckCircle2 className="w-5 h-5 text-sky-600 shrink-0 mt-0.5" />
              <div>
                <p className="text-sm font-bold text-slate-900">Pembahasan Instan</p>
                <p className="text-xs text-slate-500 mt-0.5">Langsung dengan rujukan SOP</p>
              </div>
            </div>
            <div className="flex items-start gap-2.5">
              <Flame className="w-5 h-5 text-amber-500 shrink-0 mt-0.5" />
              <div>
                <p className="text-sm font-bold text-slate-900">Poin & Streak Toko</p>
                <p className="text-xs text-slate-500 mt-0.5">Pantau peringkat cabang</p>
              </div>
            </div>
          </div>
        </div>

        {/* Right Sign-In Card */}
        <div className="lg:col-span-5 flex flex-col justify-center bg-white border border-slate-200 rounded-3xl p-7 sm:p-10">
          <div className="w-12 h-12 rounded-2xl bg-emerald-50 border border-emerald-200 flex items-center justify-center mb-6">
            <Sparkles className="w-6 h-6 text-emerald-600" />
          </div>

          <h2 className="font-display text-2xl font-bold text-slate-900">Masuk ke Kuis VM</h2>
          <p className="mt-2 text-sm text-slate-600 leading-relaxed">
            Gunakan akun Google kerja Anda agar progres kuis, poin, dan streak periode tersimpan otomatis.
          </p>

          {error && (
            <div
              role="alert"
              className="mt-5 p-3.5 rounded-xl bg-rose-50 border border-rose-200 flex items-start gap-2.5 text-sm text-rose-800"
            >
              <AlertCircle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
              <span>{error}</span>
            </div>
          )}

          <div className="mt-7">
            <button
              type="button"
              onClick={onSignIn}
              disabled={loading}
              className="btn-tactile w-full min-h-[52px] px-5 py-3.5 rounded-2xl bg-white border-2 border-slate-300 border-b-4 hover:bg-slate-50 hover:border-slate-400 text-slate-800 font-semibold text-base flex items-center justify-center gap-3 disabled:opacity-60 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-600"
            >
              <svg className="w-5 h-5 shrink-0" viewBox="0 0 48 48" aria-hidden="true">
                <path
                  fill="#EA4335"
                  d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z"
                />
                <path
                  fill="#4285F4"
                  d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z"
                />
                <path
                  fill="#FBBC05"
                  d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z"
                />
                <path
                  fill="#34A853"
                  d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z"
                />
              </svg>
              <span>{loading ? 'Menghubungkan akun...' : 'Masuk dengan Google'}</span>
            </button>
          </div>

          <div className="mt-8 pt-6 border-t border-slate-100 text-xs text-slate-500 space-y-2">
            <p>Baru pertama kali masuk? Anda akan diminta melengkapi nama dan memilih asal toko sekali saja.</p>
            <p>Untuk Admin VM Pusat, akses Google Drive dan Google Sheets terhubung langsung melalui akun Google Anda.</p>
          </div>
        </div>
      </div>
    </div>
  );
}
