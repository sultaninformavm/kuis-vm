import { useState, type FormEvent } from 'react';
import { AlertCircle, Building2, Lock, User } from 'lucide-react';
import type { MasterToko } from '../types/vm';

interface OnboardingViewProps {
  defaultName: string;
  email: string;
  stores: MasterToko[];
  onSave: (nama: string, toko: string) => Promise<void>;
  onSignOut: () => void;
}

export function OnboardingView({
  defaultName,
  email,
  stores,
  onSave,
  onSignOut,
}: OnboardingViewProps) {
  const [nama, setNama] = useState(defaultName);
  const [toko, setToko] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!nama.trim()) {
      setError('Masukkan nama lengkap Anda.');
      return;
    }
    if (!toko) {
      setError('Pilih asal toko Anda dari daftar resmi.');
      return;
    }
    setSubmitting(true);
    setError(null);
    try {
      await onSave(nama.trim(), toko);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal menyimpan profil.');
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-slate-50 flex flex-col justify-center py-10 px-4">
      <div className="max-w-lg w-full mx-auto bg-white border border-slate-200 rounded-3xl p-7 sm:p-9">
        <div className="flex items-center justify-between gap-4 pb-5 border-b border-slate-100">
          <div>
            <p className="text-xs font-semibold text-emerald-700">Langkah 1 dari 1 · Profil Peserta</p>
            <h1 className="mt-1 font-display text-2xl font-bold text-slate-900">
              Lengkapi Identitas Toko
            </h1>
          </div>
          <button
            type="button"
            onClick={onSignOut}
            className="text-xs font-semibold text-slate-500 hover:text-slate-800 whitespace-nowrap cursor-pointer"
          >
            Ganti Akun
          </button>
        </div>

        <p className="mt-4 text-sm text-slate-600 leading-relaxed">
          Data ini akan dikunci ke akun <span className="font-semibold text-slate-800">{email}</span> untuk rekap skor toko setiap periode.
        </p>

        {error && (
          <div
            role="alert"
            className="mt-4 p-3.5 rounded-xl bg-rose-50 border border-rose-200 flex items-start gap-2.5 text-sm text-rose-800"
          >
            <AlertCircle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
            <span>{error}</span>
          </div>
        )}

        <form onSubmit={handleSubmit} className="mt-6 space-y-5">
          <div>
            <label htmlFor="onboarding-nama" className="block text-sm font-semibold text-slate-800 mb-1.5">
              Nama Lengkap
            </label>
            <div className="relative">
              <User className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                id="onboarding-nama"
                type="text"
                value={nama}
                onChange={(e) => setNama(e.target.value)}
                placeholder="Contoh: Rina Wijaya"
                className="w-full pl-10 pr-4 py-3 rounded-xl border border-slate-300 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-emerald-600 focus:border-emerald-600"
                required
              />
            </div>
          </div>

          <div>
            <label htmlFor="onboarding-toko" className="block text-sm font-semibold text-slate-800 mb-1.5">
              Asal Toko
            </label>
            <div className="relative">
              <Building2 className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              <select
                id="onboarding-toko"
                value={toko}
                onChange={(e) => setToko(e.target.value)}
                className="w-full pl-10 pr-4 py-3 rounded-xl border border-slate-300 text-sm text-slate-900 bg-white focus:outline-none focus:ring-2 focus:ring-emerald-600 focus:border-emerald-600"
                required
              >
                <option value="">-- Pilih Toko Anda --</option>
                {stores.map((s) => (
                  <option key={s.kode_toko} value={s.kode_toko}>
                    {s.nama_toko} ({s.area})
                  </option>
                ))}
              </select>
            </div>
            <p className="mt-2 flex items-center gap-1.5 text-xs text-slate-500">
              <Lock className="w-3.5 h-3.5 text-slate-400 shrink-0" />
              <span>Toko tidak tercantum di daftar? Hubungi Admin VM Pusat untuk penambahan cabang.</span>
            </p>
          </div>

          <button
            type="submit"
            disabled={submitting}
            className="btn-tactile w-full min-h-[52px] rounded-2xl bg-emerald-600 hover:bg-emerald-500 border-b-4 border-emerald-800 text-white font-display font-bold text-base tracking-wide disabled:opacity-60 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-600 focus-visible:ring-offset-2"
          >
            {submitting ? 'Menyimpan Profil...' : 'Simpan & Lanjut ke Beranda'}
          </button>
        </form>
      </div>
    </div>
  );
}
