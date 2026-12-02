import { useState, type ChangeEvent, type FormEvent } from 'react';
import {
  AlertCircle,
  BookOpen,
  Building2,
  Calendar,
  Check,
  Code2,
  Copy,
  Download,
  FileSpreadsheet,
  FolderSync,
  Plus,
  RefreshCw,
  Settings,
  Sparkles,
  Trash2,
  Upload,
  Users,
} from 'lucide-react';
import {
  deleteMaterial,
  deleteQuestion,
  downloadAppsScriptCode,
  exportCsvDownload,
  exportToGoogleSheets,
  generateBankSoal,
  savePeriod,
  saveStore,
  syncGoogleDrive,
  updateConfig,
  updateQuestion,
  updateUserAdmin,
  uploadMaterial,
} from '../lib/api';
import { authorizeWorkspaceAccess, getCachedWorkspaceAccessToken } from '../lib/firebaseAuth';
import type { AdminSummaryResponse, PeriodeStatus } from '../types/vm';

interface AdminViewProps {
  summary: AdminSummaryResponse | null;
  loading: boolean;
  selectedPeriodId: string;
  onSelectPeriod: (periodId: string) => void;
  onRefresh: (periodId?: string) => Promise<void>;
}

type AdminSection = 'rekap' | 'materi' | 'bank' | 'pengaturan';

export function AdminView({
  summary,
  loading,
  selectedPeriodId,
  onSelectPeriod,
  onRefresh,
}: AdminViewProps) {
  const [section, setSection] = useState<AdminSection>('rekap');
  const [bannerMsg, setBannerMsg] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);
  const [busyAction, setBusyAction] = useState<string | null>(null);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const [lastSheetUrl, setLastSheetUrl] = useState<string | null>(null);

  // Material & Drive form state
  const [driveFolderInput, setDriveFolderInput] = useState('');
  const [manualTitle, setManualTitle] = useState('');
  const [manualContent, setManualContent] = useState('');

  // Period form state
  const [periodJudul, setPeriodJudul] = useState('');
  const [periodOpen, setPeriodOpen] = useState(() => new Date().toISOString().slice(0, 10));
  const [periodClose, setPeriodClose] = useState(() =>
    new Date(Date.now() + 14 * 24 * 60 * 60 * 1000).toISOString().slice(0, 10)
  );
  const [periodStatus, setPeriodStatus] = useState<PeriodeStatus>('aktif');
  const [genCount, setGenCount] = useState(12);
  const [replaceExistingBank, setReplaceExistingBank] = useState(false);

  // Store form state
  const [storeKode, setStoreKode] = useState('');
  const [storeNama, setStoreNama] = useState('');
  const [storeArea, setStoreArea] = useState('');

  // Config form state
  const [cfgJumlahSoal, setCfgJumlahSoal] = useState<number | null>(null);
  const [cfgDomains, setCfgDomains] = useState<string | null>(null);
  const [cfgShowIndividual, setCfgShowIndividual] = useState<boolean | null>(null);

  const showNotice = (type: 'ok' | 'err', text: string) => {
    setBannerMsg({ type, text });
  };

  const copyText = async (key: string, text: string) => {
    await navigator.clipboard.writeText(text);
    setCopiedKey(key);
    setTimeout(() => setCopiedKey(null), 2000);
  };

  const ensureWorkspaceToken = async () => {
    const existing = getCachedWorkspaceAccessToken();
    if (existing) return existing;
    return authorizeWorkspaceAccess();
  };

  const handleDriveSync = async () => {
    const targetFolder = driveFolderInput.trim() || summary?.config.folder_drive_id || '';
    if (!targetFolder) {
      showNotice('err', 'Masukkan ID atau URL folder Google Drive terlebih dahulu.');
      return;
    }
    setBusyAction('drive-sync');
    setBannerMsg(null);
    try {
      await ensureWorkspaceToken();
      const res = await syncGoogleDrive(targetFolder);
      await onRefresh(selectedPeriodId);
      showNotice(
        'ok',
        `Sinkronisasi selesai: ${res.synced_count} file materi berhasil diekstrak dari Google Drive.`
      );
    } catch (err) {
      showNotice('err', err instanceof Error ? err.message : 'Gagal sinkronisasi Google Drive.');
    } finally {
      setBusyAction(null);
    }
  };

  const handleFileUpload = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 9 * 1024 * 1024) {
      showNotice('err', 'Ukuran file maksimal 9 MB.');
      return;
    }
    setBusyAction('upload');
    setBannerMsg(null);
    try {
      const base64 = await new Promise<string>((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => {
          const result = String(reader.result || '');
          const commaIdx = result.indexOf(',');
          resolve(commaIdx >= 0 ? result.slice(commaIdx + 1) : result);
        };
        reader.onerror = () => reject(new Error('Gagal membaca file.'));
        reader.readAsDataURL(file);
      });

      const res = await uploadMaterial({
        fileName: file.name,
        mimeType: file.type || 'application/pdf',
        base64Data: base64,
      });
      await onRefresh(selectedPeriodId);
      showNotice('ok', `Materi "${res.item.judul}" berhasil diindeks oleh Gemini AI.`);
    } catch (err) {
      showNotice('err', err instanceof Error ? err.message : 'Gagal memproses file materi.');
    } finally {
      setBusyAction(null);
      e.target.value = '';
    }
  };

  const handleManualMaterial = async (e: FormEvent) => {
    e.preventDefault();
    if (!manualContent.trim()) return;
    setBusyAction('manual-materi');
    setBannerMsg(null);
    try {
      const res = await uploadMaterial({
        fileName: manualTitle.trim() || 'Panduan VM Toko',
        mimeType: 'text/plain',
        textContent: manualContent.trim(),
      });
      setManualTitle('');
      setManualContent('');
      await onRefresh(selectedPeriodId);
      showNotice('ok', `Materi "${res.item.judul}" berhasil ditambahkan ke Materi_Index.`);
    } catch (err) {
      showNotice('err', err instanceof Error ? err.message : 'Gagal menambahkan materi.');
    } finally {
      setBusyAction(null);
    }
  };

  const handleDeleteMaterial = async (fileId: string) => {
    setBusyAction(`del-mat-${fileId}`);
    try {
      await deleteMaterial(fileId);
      await onRefresh(selectedPeriodId);
      showNotice('ok', 'Materi dihapus dari indeks.');
    } catch (err) {
      showNotice('err', err instanceof Error ? err.message : 'Gagal menghapus materi.');
    } finally {
      setBusyAction(null);
    }
  };

  const handleSavePeriod = async (e: FormEvent) => {
    e.preventDefault();
    if (!periodJudul.trim()) return;
    setBusyAction('save-period');
    setBannerMsg(null);
    try {
      const res = await savePeriod({
        judul: periodJudul.trim(),
        tanggal_buka: periodOpen,
        tanggal_tutup: periodClose,
        status: periodStatus,
      });
      setPeriodJudul('');
      await onRefresh(res.periode.id_periode);
      onSelectPeriod(res.periode.id_periode);
      showNotice('ok', `Periode "${res.periode.judul}" berhasil disimpan (${res.periode.status}).`);
    } catch (err) {
      showNotice('err', err instanceof Error ? err.message : 'Gagal menyimpan periode.');
    } finally {
      setBusyAction(null);
    }
  };

  const handleTogglePeriodStatus = async (pId: string, nextStatus: PeriodeStatus) => {
    const target = summary?.all_periodes.find((p) => p.id_periode === pId);
    if (!target) return;
    setBusyAction(`period-${pId}`);
    try {
      await savePeriod({ ...target, status: nextStatus });
      await onRefresh(pId);
      showNotice('ok', `Status periode ${target.id_periode} diubah ke "${nextStatus}".`);
    } catch (err) {
      showNotice('err', err instanceof Error ? err.message : 'Gagal mengubah status periode.');
    } finally {
      setBusyAction(null);
    }
  };

  const handleGenerateBank = async () => {
    const targetId = selectedPeriodId || summary?.periode_aktif?.id_periode;
    if (!targetId) {
      showNotice('err', 'Buat atau pilih periode terlebih dahulu.');
      return;
    }
    setBusyAction('gen-bank');
    setBannerMsg(null);
    try {
      const res = await generateBankSoal({
        id_periode: targetId,
        count: genCount,
        replace_existing: replaceExistingBank,
      });
      await onRefresh(targetId);
      showNotice(
        'ok',
        `${res.generated_count} soal baru berhasil dibuat otomatis oleh Gemini AI dengan rujukan materi resmi.`
      );
    } catch (err) {
      showNotice('err', err instanceof Error ? err.message : 'Gagal generate bank soal.');
    } finally {
      setBusyAction(null);
    }
  };

  const handleExportSheets = async () => {
    setBusyAction('export-sheets');
    setBannerMsg(null);
    try {
      await ensureWorkspaceToken();
      const res = await exportToGoogleSheets(selectedPeriodId || summary?.periode_aktif?.id_periode);
      setLastSheetUrl(res.spreadsheetUrl);
      showNotice('ok', 'Rekap berhasil diekspor ke spreadsheet Google Sheets baru.');
    } catch (err) {
      showNotice('err', err instanceof Error ? err.message : 'Gagal mengekspor ke Google Sheets.');
    } finally {
      setBusyAction(null);
    }
  };

  const handleSaveStore = async (e: FormEvent) => {
    e.preventDefault();
    setBusyAction('save-store');
    try {
      await saveStore({
        kode_toko: storeKode.trim().toUpperCase(),
        nama_toko: storeNama.trim(),
        area: storeArea.trim(),
      });
      setStoreKode('');
      setStoreNama('');
      setStoreArea('');
      await onRefresh(selectedPeriodId);
      showNotice('ok', 'Data toko disimpan ke Master_Toko.');
    } catch (err) {
      showNotice('err', err instanceof Error ? err.message : 'Gagal menyimpan toko.');
    } finally {
      setBusyAction(null);
    }
  };

  const handleSaveConfig = async (e: FormEvent) => {
    e.preventDefault();
    if (!summary) return;
    setBusyAction('save-config');
    try {
      await updateConfig({
        jumlah_soal: cfgJumlahSoal ?? summary.config.jumlah_soal,
        allowed_domains: cfgDomains ?? summary.config.allowed_domains,
        show_individual_leaderboard:
          cfgShowIndividual ?? summary.config.show_individual_leaderboard,
      });
      await onRefresh(selectedPeriodId);
      showNotice('ok', 'Pengaturan aplikasi berhasil diperbarui.');
    } catch (err) {
      showNotice('err', err instanceof Error ? err.message : 'Gagal menyimpan pengaturan.');
    } finally {
      setBusyAction(null);
    }
  };

  if (loading || !summary) {
    return (
      <div className="max-w-6xl mx-auto px-4 sm:px-6 py-8">
        <div className="bg-white border border-slate-200 rounded-3xl p-8 animate-pulse space-y-4">
          <div className="h-6 w-48 bg-slate-200 rounded" />
          <div className="h-32 bg-slate-100 rounded-2xl" />
        </div>
      </div>
    );
  }

  const activePeriod = summary.periode_aktif;
  const shareUrl = `${window.location.origin}/?periode=${encodeURIComponent(
    activePeriod?.id_periode || ''
  )}`;
  const pendingReminderText =
    summary.pending_users.length > 0
      ? `Pengingat Kuis VM (${activePeriod?.judul || 'Periode Aktif'}):\n` +
        summary.pending_users.map((u, i) => `${i + 1}. ${u.nama} (${u.nama_toko})`).join('\n')
      : '';

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 py-6 sm:py-9 space-y-6">
      {/* Header + Segmented Section Navigation */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div>
          <p className="text-xs font-semibold text-slate-500">Panel Admin VM Pusat</p>
          <h1 className="mt-1 font-display text-2xl sm:text-3xl font-extrabold text-slate-900">
            Kelola Materi, Bank Soal & Rekap
          </h1>
        </div>

        <div className="flex flex-wrap items-center gap-1 p-1 bg-slate-200/70 rounded-xl self-start">
          {(
            [
              { id: 'rekap', label: 'Rekap & Ekspor' },
              { id: 'materi', label: 'Materi & Drive' },
              { id: 'bank', label: 'Periode & Bank Soal' },
              { id: 'pengaturan', label: 'Toko & Pengguna' },
            ] as const
          ).map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setSection(tab.id)}
              className={`px-3.5 py-2 rounded-lg text-xs sm:text-sm font-semibold whitespace-nowrap cursor-pointer transition-colors ${
                section === tab.id
                  ? 'bg-white text-slate-900 shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </div>

      {bannerMsg && (
        <div
          role="status"
          className={`p-4 rounded-2xl border flex items-start justify-between gap-3 text-sm ${
            bannerMsg.type === 'ok'
              ? 'bg-emerald-50 border-emerald-200 text-emerald-900'
              : 'bg-rose-50 border-rose-200 text-rose-900'
          }`}
        >
          <div className="flex items-start gap-2.5">
            {bannerMsg.type === 'ok' ? (
              <Check className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
            ) : (
              <AlertCircle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
            )}
            <div>
              <p className="font-medium">{bannerMsg.text}</p>
              {lastSheetUrl && bannerMsg.type === 'ok' && (
                <a
                  href={lastSheetUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-block mt-1 font-bold underline text-emerald-800"
                >
                  Buka Spreadsheet di Google Sheets →
                </a>
              )}
            </div>
          </div>
          <button
            type="button"
            onClick={() => setBannerMsg(null)}
            className="text-xs font-semibold opacity-70 hover:opacity-100 cursor-pointer"
          >
            Tutup
          </button>
        </div>
      )}

      {/* SECTION 1: REKAP & EKSPOR */}
      {section === 'rekap' && (
        <div className="space-y-6">
          {/* Period Switcher + Share Link + Export Buttons */}
          <div className="bg-white border border-slate-200 rounded-3xl p-5 sm:p-6 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
            <div className="flex flex-col sm:flex-row sm:items-center gap-3">
              <label htmlFor="admin-period-select" className="text-xs font-semibold text-slate-500">
                Periode Rekap:
              </label>
              <select
                id="admin-period-select"
                value={activePeriod?.id_periode || ''}
                onChange={(e) => {
                  onSelectPeriod(e.target.value);
                  onRefresh(e.target.value);
                }}
                className="px-3.5 py-2 rounded-xl border border-slate-300 text-sm font-semibold text-slate-900 bg-white"
              >
                {summary.all_periodes.map((p) => (
                  <option key={p.id_periode} value={p.id_periode}>
                    {p.judul} ({p.status})
                  </option>
                ))}
              </select>

              {activePeriod && (
                <button
                  type="button"
                  onClick={() => copyText('share-link', shareUrl)}
                  className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-slate-200 hover:bg-slate-50 text-xs font-semibold text-slate-700 whitespace-nowrap cursor-pointer"
                >
                  {copiedKey === 'share-link' ? (
                    <Check className="w-3.5 h-3.5 text-emerald-600" />
                  ) : (
                    <Copy className="w-3.5 h-3.5 text-slate-500" />
                  )}
                  <span>{copiedKey === 'share-link' ? 'Link Disalin' : 'Salin Link Periode'}</span>
                </button>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-2.5">
              <button
                type="button"
                onClick={() => exportCsvDownload(activePeriod?.id_periode)}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-slate-300 bg-white hover:bg-slate-50 text-xs font-semibold text-slate-800 whitespace-nowrap cursor-pointer"
              >
                <Download className="w-4 h-4 text-slate-500" />
                <span>Unduh CSV</span>
              </button>

              <button
                type="button"
                onClick={handleExportSheets}
                disabled={busyAction === 'export-sheets'}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold whitespace-nowrap cursor-pointer disabled:opacity-60"
              >
                <FileSpreadsheet className="w-4 h-4" />
                <span>
                  {busyAction === 'export-sheets' ? 'Mengekspor...' : 'Ekspor ke Google Sheets'}
                </span>
              </button>

              <button
                type="button"
                onClick={() => downloadAppsScriptCode()}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-slate-300 bg-white hover:bg-slate-50 text-xs font-semibold text-slate-700 whitespace-nowrap cursor-pointer"
              >
                <Code2 className="w-4 h-4 text-slate-500" />
                <span>Code.gs</span>
              </button>
            </div>
          </div>

          {/* 4 KPI Cards */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="bg-white border border-slate-200 rounded-2xl p-5">
              <p className="text-xs font-semibold text-slate-500">Completion Rate</p>
              <p className="mt-1.5 font-mono-nums text-3xl font-bold text-slate-900">
                {summary.metrics.completion_rate}%
              </p>
              <p className="mt-0.5 text-xs text-slate-500">
                {summary.metrics.peserta_selesai} dari {summary.metrics.total_peserta} peserta
              </p>
            </div>
            <div className="bg-white border border-slate-200 rounded-2xl p-5">
              <p className="text-xs font-semibold text-slate-500">Rata-rata Skor</p>
              <p
                className={`mt-1.5 font-mono-nums text-3xl font-bold ${
                  summary.metrics.rata_rata_skor >= 75 ? 'text-emerald-700' : 'text-amber-700'
                }`}
              >
                {summary.metrics.rata_rata_skor}%
              </p>
              <p className="mt-0.5 text-xs text-slate-500">Target standar ≥ 75%</p>
            </div>
            <div className="bg-white border border-slate-200 rounded-2xl p-5">
              <p className="text-xs font-semibold text-slate-500">Materi Terindeks</p>
              <p className="mt-1.5 font-mono-nums text-3xl font-bold text-slate-900">
                {summary.metrics.total_materi}
              </p>
              <p className="mt-0.5 text-xs text-slate-500">Dokumen VM aktif</p>
            </div>
            <div className="bg-white border border-slate-200 rounded-2xl p-5">
              <p className="text-xs font-semibold text-slate-500">Bank Soal Periode</p>
              <p className="mt-1.5 font-mono-nums text-3xl font-bold text-slate-900">
                {summary.metrics.total_soal_aktif}
              </p>
              <p className="mt-0.5 text-xs text-slate-500">Soal aktif siap diacak</p>
            </div>
          </div>

          {/* Store Recap Table */}
          <div className="bg-white border border-slate-200 rounded-3xl overflow-hidden">
            <div className="px-6 py-4 border-b border-slate-100">
              <h2 className="font-display text-base font-bold text-slate-900">
                Rekap Partisipasi & Skor per Toko
              </h2>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-slate-200 bg-slate-50/70 text-xs font-semibold text-slate-500">
                    <th className="py-3 px-6">Toko</th>
                    <th className="py-3 px-4">Area</th>
                    <th className="py-3 px-4 text-right">Terdaftar</th>
                    <th className="py-3 px-4 text-right">Selesai</th>
                    <th className="py-3 px-4 text-right">Partisipasi</th>
                    <th className="py-3 px-6 text-right">Rata-rata Skor</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-sm">
                  {summary.store_recap.map((row) => (
                    <tr key={row.kode_toko} className="hover:bg-slate-50/70">
                      <td className="py-3 px-6 font-semibold text-slate-900">
                        {row.nama_toko}{' '}
                        <span className="font-mono-nums text-xs text-slate-400 font-normal">
                          {row.kode_toko}
                        </span>
                      </td>
                      <td className="py-3 px-4 text-slate-600">{row.area}</td>
                      <td className="py-3 px-4 text-right font-mono-nums">{row.peserta_terdaftar}</td>
                      <td className="py-3 px-4 text-right font-mono-nums">{row.peserta_selesai}</td>
                      <td className="py-3 px-4 text-right font-mono-nums">{row.completion_rate}%</td>
                      <td className="py-3 px-6 text-right font-mono-nums font-bold">
                        <span
                          className={
                            row.rata_rata_skor >= 75
                              ? 'text-emerald-700'
                              : row.rata_rata_skor > 0
                              ? 'text-amber-700'
                              : 'text-slate-400'
                          }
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

          {/* Pending Users + Most Missed Questions */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <div className="bg-white border border-slate-200 rounded-3xl p-6">
              <div className="flex items-center justify-between gap-3 mb-4">
                <h2 className="font-display text-base font-bold text-slate-900">
                  Belum Mengerjakan ({summary.pending_users.length})
                </h2>
                {pendingReminderText && (
                  <button
                    type="button"
                    onClick={() => copyText('pending-list', pendingReminderText)}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 hover:bg-slate-50 text-xs font-semibold text-slate-700 cursor-pointer"
                  >
                    {copiedKey === 'pending-list' ? (
                      <Check className="w-3.5 h-3.5 text-emerald-600" />
                    ) : (
                      <Copy className="w-3.5 h-3.5 text-slate-500" />
                    )}
                    <span>{copiedKey === 'pending-list' ? 'Disalin' : 'Salin Pengingat'}</span>
                  </button>
                )}
              </div>

              {summary.pending_users.length === 0 ? (
                <p className="text-sm text-emerald-700 font-medium">
                  Seluruh peserta terdaftar telah menyelesaikan periode ini.
                </p>
              ) : (
                <div className="divide-y divide-slate-100 max-h-72 overflow-y-auto">
                  {summary.pending_users.map((u) => (
                    <div key={u.email} className="py-2.5 flex items-center justify-between gap-2 text-sm">
                      <div className="min-w-0">
                        <p className="font-semibold text-slate-900 truncate">{u.nama}</p>
                        <p className="text-xs text-slate-500 truncate">
                          {u.nama_toko} · {u.email}
                        </p>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div className="bg-white border border-slate-200 rounded-3xl p-6">
              <h2 className="font-display text-base font-bold text-slate-900 mb-4">
                Soal Paling Sering Salah / Dilaporkan
              </h2>
              {summary.missed_questions.length === 0 ? (
                <p className="text-sm text-slate-500">
                  Belum ada soal yang banyak dijawab salah atau dilaporkan pada periode ini.
                </p>
              ) : (
                <div className="divide-y divide-slate-100 max-h-72 overflow-y-auto">
                  {summary.missed_questions.map((q) => (
                    <div key={q.id_soal} className="py-3 first:pt-0 space-y-1">
                      <div className="flex items-center justify-between gap-2 text-xs text-slate-500">
                        <span>
                          {q.topik} · {q.rujukan_judul}
                        </span>
                        <span className="font-mono-nums font-bold text-rose-700">
                          {q.persen_salah}% salah ({q.total_salah}/{q.total_dijawab})
                          {q.dilaporkan_count > 0 && ` · ${q.dilaporkan_count} laporan`}
                        </span>
                      </div>
                      <p className="text-sm font-medium text-slate-800">{q.pertanyaan}</p>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* SECTION 2: MATERI & GOOGLE DRIVE */}
      {section === 'materi' && (
        <div className="space-y-6">
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            {/* Google Drive Folder Sync */}
            <div className="bg-white border border-slate-200 rounded-3xl p-6 space-y-4">
              <div className="flex items-center gap-2.5">
                <FolderSync className="w-5 h-5 text-emerald-600" />
                <h2 className="font-display text-lg font-bold text-slate-900">
                  Sinkronisasi Folder Google Drive
                </h2>
              </div>
              <p className="text-sm text-slate-600">
                Masukkan ID atau URL folder Google Drive berisi materi VM (PDF, Docs, Slides, atau gambar). Gemini AI akan mengekstrak ringkasan dan aturan teknis ke <span className="font-mono text-xs">Materi_Index</span>.
              </p>
              <div className="space-y-3">
                <input
                  type="text"
                  value={driveFolderInput || summary.config.folder_drive_id}
                  onChange={(e) => setDriveFolderInput(e.target.value)}
                  placeholder="Contoh: 1AbCdeFgHiJkLmNoPqRsTuVwXyZ atau URL folder Drive"
                  className="w-full px-4 py-2.5 rounded-xl border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-600"
                />
                <button
                  type="button"
                  onClick={handleDriveSync}
                  disabled={busyAction === 'drive-sync'}
                  className="btn-tactile w-full min-h-[46px] rounded-2xl bg-emerald-600 hover:bg-emerald-500 border-b-4 border-emerald-800 text-white font-display font-bold text-sm inline-flex items-center justify-center gap-2 disabled:opacity-60 cursor-pointer"
                >
                  <RefreshCw className={`w-4 h-4 ${busyAction === 'drive-sync' ? 'animate-spin' : ''}`} />
                  <span>
                    {busyAction === 'drive-sync' ? 'Menyinkronkan Drive...' : 'Sync Google Drive Sekarang'}
                  </span>
                </button>
              </div>
              {summary.config.last_sync_at && (
                <p className="text-xs text-slate-500">
                  Terakhir disinkronkan: {new Date(summary.config.last_sync_at).toLocaleString('id-ID')}
                </p>
              )}
            </div>

            {/* Direct Upload PDF / Image / Text */}
            <div className="bg-white border border-slate-200 rounded-3xl p-6 space-y-4">
              <div className="flex items-center gap-2.5">
                <Upload className="w-5 h-5 text-sky-600" />
                <h2 className="font-display text-lg font-bold text-slate-900">
                  Unggah PDF / Foto Display / Teks SOP
                </h2>
              </div>

              <label className="block border-2 border-dashed border-slate-300 hover:border-sky-500 rounded-2xl p-4 text-center cursor-pointer transition-colors">
                <input
                  type="file"
                  accept=".pdf,.txt,.md,image/*"
                  onChange={handleFileUpload}
                  disabled={busyAction === 'upload'}
                  className="sr-only"
                />
                <span className="text-sm font-semibold text-sky-700">
                  {busyAction === 'upload'
                    ? 'Mengekstrak materi via Gemini AI...'
                    : 'Pilih file PDF, Foto Display, atau TXT (maks 9 MB)'}
                </span>
              </label>

              <form onSubmit={handleManualMaterial} className="space-y-2.5 pt-2 border-t border-slate-100">
                <input
                  type="text"
                  value={manualTitle}
                  onChange={(e) => setManualTitle(e.target.value)}
                  placeholder="Judul materi (mis. SOP Window Display Natal 2026)"
                  className="w-full px-3.5 py-2 rounded-xl border border-slate-300 text-sm"
                />
                <textarea
                  rows={3}
                  value={manualContent}
                  onChange={(e) => setManualContent(e.target.value)}
                  placeholder="Tempel isi panduan VM di sini..."
                  className="w-full px-3.5 py-2 rounded-xl border border-slate-300 text-sm"
                />
                <button
                  type="submit"
                  disabled={busyAction === 'manual-materi' || !manualContent.trim()}
                  className="px-4 py-2.5 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold disabled:opacity-50 cursor-pointer"
                >
                  {busyAction === 'manual-materi' ? 'Memproses Gemini...' : 'Indeks Materi Teks'}
                </button>
              </form>
            </div>
          </div>

          {/* Materi_Index List */}
          <div className="bg-white border border-slate-200 rounded-3xl overflow-hidden">
            <div className="px-6 py-4 border-b border-slate-100 flex items-center justify-between">
              <h2 className="font-display text-base font-bold text-slate-900">
                Indeks Materi VM ({summary.materi.length})
              </h2>
            </div>
            <div className="divide-y divide-slate-100">
              {summary.materi.map((m) => (
                <div key={m.file_id} className="p-5 sm:px-6 flex items-start justify-between gap-4">
                  <div className="min-w-0 space-y-1">
                    <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500">
                      <span className="font-semibold text-sky-700">{m.topik}</span>
                      <span aria-hidden="true">·</span>
                      <span className="font-mono-nums">{m.file_id}</span>
                      <span aria-hidden="true">·</span>
                      <span>Sumber: {m.sumber}</span>
                    </div>
                    <h3 className="font-display font-bold text-slate-900">{m.judul}</h3>
                    <p className="text-sm text-slate-600 leading-relaxed">{m.ringkasan}</p>
                  </div>

                  <button
                    type="button"
                    onClick={() => handleDeleteMaterial(m.file_id)}
                    disabled={busyAction === `del-mat-${m.file_id}`}
                    aria-label={`Hapus materi ${m.judul}`}
                    className="p-2 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 cursor-pointer shrink-0"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* SECTION 3: PERIODE & BANK SOAL */}
      {section === 'bank' && (
        <div className="space-y-6">
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            {/* Create Period */}
            <form
              onSubmit={handleSavePeriod}
              className="bg-white border border-slate-200 rounded-3xl p-6 space-y-4"
            >
              <div className="flex items-center gap-2">
                <Calendar className="w-5 h-5 text-emerald-600" />
                <h2 className="font-display text-lg font-bold text-slate-900">
                  Buat Periode Kuis Baru (2 Mingguan)
                </h2>
              </div>
              <input
                type="text"
                value={periodJudul}
                onChange={(e) => setPeriodJudul(e.target.value)}
                placeholder="Judul periode (mis. Periode 25 · Display Dining & Lighting)"
                className="w-full px-4 py-2.5 rounded-xl border border-slate-300 text-sm"
                required
              />
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-500 mb-1">Tanggal Buka</label>
                  <input
                    type="date"
                    value={periodOpen}
                    onChange={(e) => setPeriodOpen(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm font-mono-nums"
                    required
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-500 mb-1">Tanggal Tutup</label>
                  <input
                    type="date"
                    value={periodClose}
                    onChange={(e) => setPeriodClose(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm font-mono-nums"
                    required
                  />
                </div>
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-500 mb-1">Status Awal</label>
                <select
                  value={periodStatus}
                  onChange={(e) => setPeriodStatus(e.target.value as PeriodeStatus)}
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm bg-white"
                >
                  <option value="aktif">Aktif (Langsung Dibuka)</option>
                  <option value="draft">Draft (Review Soal Dulu)</option>
                  <option value="tutup">Tutup</option>
                </select>
              </div>
              <button
                type="submit"
                disabled={busyAction === 'save-period'}
                className="btn-tactile w-full min-h-[46px] rounded-2xl bg-slate-900 hover:bg-slate-800 text-white font-display font-bold text-sm inline-flex items-center justify-center gap-2 cursor-pointer"
              >
                <Plus className="w-4 h-4" />
                <span>{busyAction === 'save-period' ? 'Menyimpan...' : 'Simpan Periode'}</span>
              </button>
            </form>

            {/* AI Bank Generator */}
            <div className="bg-white border border-slate-200 rounded-3xl p-6 space-y-4 flex flex-col justify-between">
              <div className="space-y-3">
                <div className="flex items-center gap-2">
                  <Sparkles className="w-5 h-5 text-sky-600" />
                  <h2 className="font-display text-lg font-bold text-slate-900">
                    Generate Bank Soal Otomatis (Gemini AI)
                  </h2>
                </div>
                <p className="text-sm text-slate-600">
                  Menghasilkan soal baru bersumber ketat dari <span className="font-mono text-xs">{summary.materi.length}</span> dokumen di <span className="font-mono text-xs">Materi_Index</span> (anti-halusinasi dengan rujukan file wajib & bebas duplikat 2 periode terakhir).
                </p>

                <div className="grid grid-cols-2 gap-3 pt-1">
                  <div>
                    <label className="block text-xs font-semibold text-slate-500 mb-1">
                      Periode Target
                    </label>
                    <select
                      value={selectedPeriodId || activePeriod?.id_periode || ''}
                      onChange={(e) => {
                        onSelectPeriod(e.target.value);
                        onRefresh(e.target.value);
                      }}
                      className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm bg-white"
                    >
                      {summary.all_periodes.map((p) => (
                        <option key={p.id_periode} value={p.id_periode}>
                          {p.id_periode} ({p.status})
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-500 mb-1">
                      Jumlah Soal Dibuat
                    </label>
                    <select
                      value={genCount}
                      onChange={(e) => setGenCount(Number(e.target.value))}
                      className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm bg-white font-mono-nums"
                    >
                      <option value={8}>8 soal</option>
                      <option value={12}>12 soal</option>
                      <option value={20}>20 soal</option>
                      <option value={30}>30 soal</option>
                    </select>
                  </div>
                </div>

                <label className="flex items-center gap-2 text-xs font-medium text-slate-700 pt-1 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={replaceExistingBank}
                    onChange={(e) => setReplaceExistingBank(e.target.checked)}
                    className="rounded border-slate-300 text-emerald-600"
                  />
                  <span>Ganti seluruh soal lama di periode ini</span>
                </label>
              </div>

              <button
                type="button"
                onClick={handleGenerateBank}
                disabled={busyAction === 'gen-bank'}
                className="btn-tactile w-full min-h-[48px] rounded-2xl bg-emerald-600 hover:bg-emerald-500 border-b-4 border-emerald-800 text-white font-display font-bold text-sm inline-flex items-center justify-center gap-2 disabled:opacity-60 cursor-pointer"
              >
                <Sparkles className="w-4 h-4" />
                <span>
                  {busyAction === 'gen-bank'
                    ? 'Gemini Sedang Menyusun Soal...'
                    : `Generate ${genCount} Soal dari Materi`}
                </span>
              </button>
            </div>
          </div>

          {/* All Periods Control */}
          <div className="bg-white border border-slate-200 rounded-3xl overflow-hidden">
            <div className="px-6 py-4 border-b border-slate-100">
              <h2 className="font-display text-base font-bold text-slate-900">Daftar Periode</h2>
            </div>
            <div className="divide-y divide-slate-100">
              {summary.all_periodes.map((p) => (
                <div
                  key={p.id_periode}
                  className="px-6 py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                >
                  <div>
                    <p className="text-xs font-mono-nums text-slate-500">
                      {p.id_periode} · {p.tanggal_buka} s.d. {p.tanggal_tutup} · Status:{' '}
                      <strong className="text-slate-900">{p.status}</strong>
                    </p>
                    <p className="font-semibold text-slate-900">{p.judul}</p>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    {p.status !== 'aktif' && (
                      <button
                        type="button"
                        onClick={() => handleTogglePeriodStatus(p.id_periode, 'aktif')}
                        disabled={busyAction === `period-${p.id_periode}`}
                        className="px-3 py-1.5 rounded-lg bg-emerald-600 text-white text-xs font-semibold cursor-pointer"
                      >
                        Aktifkan
                      </button>
                    )}
                    {p.status === 'aktif' && (
                      <button
                        type="button"
                        onClick={() => handleTogglePeriodStatus(p.id_periode, 'tutup')}
                        disabled={busyAction === `period-${p.id_periode}`}
                        className="px-3 py-1.5 rounded-lg border border-slate-300 text-slate-700 text-xs font-semibold cursor-pointer"
                      >
                        Tutup Periode
                      </button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Bank Soal Review List (FR-12) */}
          <div className="bg-white border border-slate-200 rounded-3xl overflow-hidden">
            <div className="px-6 py-4 border-b border-slate-100 flex items-center justify-between">
              <h2 className="font-display text-base font-bold text-slate-900">
                Review Bank Soal ({summary.bank_soal.length} Soal)
              </h2>
            </div>
            <div className="divide-y divide-slate-100">
              {summary.bank_soal.map((q) => (
                <div
                  key={q.id_soal}
                  className={`p-5 sm:px-6 flex flex-col sm:flex-row sm:items-start justify-between gap-4 ${
                    !q.aktif ? 'bg-slate-50/70 opacity-70' : ''
                  }`}
                >
                  <div className="space-y-1.5 min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500">
                      <span className="font-semibold text-sky-700">{q.topik}</span>
                      <span aria-hidden="true">·</span>
                      <span>{q.tipe}</span>
                      <span aria-hidden="true">·</span>
                      <span className="inline-flex items-center gap-1">
                        <BookOpen className="w-3 h-3" /> {q.file_id}
                      </span>
                      {(q.dilaporkan_count || 0) > 0 && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span className="font-semibold text-rose-700">
                            {q.dilaporkan_count} laporan
                          </span>
                        </>
                      )}
                    </div>
                    <p className="font-semibold text-slate-900">{q.pertanyaan}</p>
                    <p className="text-xs text-emerald-700 font-semibold">
                      Kunci: {q.kunci.replace(/\|/g, ' → ')}
                    </p>
                    <p className="text-xs text-slate-600">{q.pembahasan}</p>
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={async () => {
                        await updateQuestion(q.id_soal, { aktif: !q.aktif });
                        await onRefresh(selectedPeriodId);
                      }}
                      className={`px-3 py-1.5 rounded-lg text-xs font-semibold border cursor-pointer ${
                        q.aktif
                          ? 'border-emerald-300 bg-emerald-50 text-emerald-800'
                          : 'border-slate-300 bg-white text-slate-600'
                      }`}
                    >
                      {q.aktif ? 'Aktif' : 'Nonaktif'}
                    </button>
                    <button
                      type="button"
                      onClick={async () => {
                        await deleteQuestion(q.id_soal);
                        await onRefresh(selectedPeriodId);
                      }}
                      aria-label="Hapus soal"
                      className="p-2 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 cursor-pointer"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* SECTION 4: MASTER TOKO, PENGGUNA & PENGATURAN */}
      {section === 'pengaturan' && (
        <div className="space-y-6">
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            {/* App Config */}
            <form
              onSubmit={handleSaveConfig}
              className="bg-white border border-slate-200 rounded-3xl p-6 space-y-4"
            >
              <div className="flex items-center gap-2">
                <Settings className="w-5 h-5 text-slate-700" />
                <h2 className="font-display text-lg font-bold text-slate-900">
                  Konfigurasi Kuis & Leaderboard
                </h2>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-500 mb-1">
                  Jumlah Soal per Peserta
                </label>
                <input
                  type="number"
                  min={1}
                  max={20}
                  value={cfgJumlahSoal ?? summary.config.jumlah_soal}
                  onChange={(e) => setCfgJumlahSoal(Number(e.target.value))}
                  className="w-full px-3.5 py-2 rounded-xl border border-slate-300 text-sm font-mono-nums"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-500 mb-1">
                  Batasi Domain Email (opsional, pisahkan koma)
                </label>
                <input
                  type="text"
                  value={cfgDomains ?? summary.config.allowed_domains}
                  onChange={(e) => setCfgDomains(e.target.value)}
                  placeholder="Contoh: informa.co.id, kawanlama.com (kosong = semua akun Google)"
                  className="w-full px-3.5 py-2 rounded-xl border border-slate-300 text-sm"
                />
              </div>

              <label className="flex items-center gap-2.5 text-sm font-medium text-slate-800 cursor-pointer">
                <input
                  type="checkbox"
                  checked={cfgShowIndividual ?? summary.config.show_individual_leaderboard}
                  onChange={(e) => setCfgShowIndividual(e.target.checked)}
                  className="rounded border-slate-300 text-emerald-600"
                />
                <span>Tampilkan Leaderboard Individu ke peserta</span>
              </label>

              <button
                type="submit"
                disabled={busyAction === 'save-config'}
                className="btn-tactile px-5 py-2.5 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold cursor-pointer"
              >
                {busyAction === 'save-config' ? 'Menyimpan...' : 'Simpan Pengaturan'}
              </button>
            </form>

            {/* Add Store */}
            <form
              onSubmit={handleSaveStore}
              className="bg-white border border-slate-200 rounded-3xl p-6 space-y-4"
            >
              <div className="flex items-center gap-2">
                <Building2 className="w-5 h-5 text-emerald-600" />
                <h2 className="font-display text-lg font-bold text-slate-900">
                  Tambah / Perbarui Master Toko
                </h2>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <input
                  type="text"
                  value={storeKode}
                  onChange={(e) => setStoreKode(e.target.value)}
                  placeholder="Kode (mis. INF-SB)"
                  className="px-3.5 py-2 rounded-xl border border-slate-300 text-sm font-mono uppercase"
                  required
                />
                <input
                  type="text"
                  value={storeArea}
                  onChange={(e) => setStoreArea(e.target.value)}
                  placeholder="Area (mis. Jabodetabek)"
                  className="px-3.5 py-2 rounded-xl border border-slate-300 text-sm"
                  required
                />
              </div>
              <input
                type="text"
                value={storeNama}
                onChange={(e) => setStoreNama(e.target.value)}
                placeholder="Nama Toko (mis. Summarecon Bekasi)"
                className="w-full px-3.5 py-2 rounded-xl border border-slate-300 text-sm"
                required
              />
              <button
                type="submit"
                disabled={busyAction === 'save-store'}
                className="btn-tactile px-5 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold cursor-pointer"
              >
                {busyAction === 'save-store' ? 'Menyimpan...' : 'Simpan Toko'}
              </button>
            </form>
          </div>

          {/* User Management (FR-3 edit toko) */}
          <div className="bg-white border border-slate-200 rounded-3xl overflow-hidden">
            <div className="px-6 py-4 border-b border-slate-100 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Users className="w-5 h-5 text-sky-600" />
                <h2 className="font-display text-base font-bold text-slate-900">
                  Kelola Pengguna & Pindah Toko ({summary.users.length})
                </h2>
              </div>
              <p className="text-xs text-slate-500">
                Akses Admin dikunci ke satu akun di konfigurasi server (<span className="font-mono">ADMIN_EMAIL</span>).
              </p>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-slate-200 bg-slate-50/70 text-xs font-semibold text-slate-500">
                    <th className="py-3 px-6">Nama & Email</th>
                    <th className="py-3 px-4">Asal Toko</th>
                    <th className="py-3 px-6 text-right">Poin / Streak</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-sm">
                  {summary.users.map((u) => (
                    <tr key={u.email}>
                      <td className="py-3 px-6">
                        <p className="font-semibold text-slate-900">{u.nama}</p>
                        <p className="text-xs text-slate-500">{u.email}</p>
                      </td>
                      <td className="py-3 px-4">
                        <select
                          value={u.toko}
                          onChange={async (e) => {
                            try {
                              await updateUserAdmin(u.email, { toko: e.target.value });
                              await onRefresh(selectedPeriodId);
                              showNotice('ok', `Toko ${u.nama} berhasil diperbarui.`);
                            } catch (err) {
                              showNotice(
                                'err',
                                err instanceof Error ? err.message : 'Gagal memperbarui toko.'
                              );
                            }
                          }}
                          className="px-2.5 py-1.5 rounded-lg border border-slate-200 text-xs bg-white"
                        >
                          {summary.stores.map((s) => (
                            <option key={s.kode_toko} value={s.kode_toko}>
                              {s.nama_toko}
                            </option>
                          ))}
                        </select>
                      </td>
                      <td className="py-3 px-6 text-right font-mono-nums text-xs text-slate-700">
                        {u.total_poin} poin · {u.streak} streak
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
