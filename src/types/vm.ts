export interface UserProfile {
  email: string;
  nama: string;
  toko: string; // kode_toko
  nama_toko?: string;
  tanggal_daftar: string;
  total_poin: number;
  streak: number;
}

export interface MasterToko {
  kode_toko: string;
  nama_toko: string;
  area: string;
}

export interface AppConfig {
  folder_drive_id: string;
  jumlah_soal: number;
  durasi_periode: number;
  allowed_domains: string;
  show_individual_leaderboard: boolean;
  last_sync_at: string | null;
}

export interface MateriItem {
  file_id: string;
  judul: string;
  topik: string;
  ringkasan: string;
  konten_teks: string;
  sumber: 'drive' | 'upload' | 'internal';
  terakhir_diubah: string;
  mime_type?: string;
}

export type PeriodeStatus = 'draft' | 'aktif' | 'tutup';

export interface Periode {
  id_periode: string;
  judul: string;
  tanggal_buka: string;
  tanggal_tutup: string;
  status: PeriodeStatus;
}

export type QuestionType = 'pilihan_ganda' | 'benar_salah' | 'urutkan';

export interface BankSoalItem {
  id_soal: string;
  id_periode: string;
  tipe: QuestionType;
  pertanyaan: string;
  opsi: string[];
  kunci: string; // for 'urutkan', pipe-separated exact order "A|B|C|D" or exact JSON string
  pembahasan: string;
  topik: string;
  file_id: string;
  aktif: boolean;
  dilaporkan_count?: number;
}

export interface ClientSoalItem {
  id_soal: string;
  tipe: QuestionType;
  pertanyaan: string;
  opsi: string[];
  topik: string;
  file_id: string;
  rujukan_judul: string;
  rujukan_ringkasan?: string;
}

export interface JawabanRecord {
  id_sesi: string;
  id_soal: string;
  jawaban: string;
  benar: boolean;
  waktu: string;
}

export interface SesiRecord {
  id_sesi: string;
  email: string;
  id_periode: string;
  daftar_id_soal: string[];
  opsi_teracak: Record<string, string[]>;
  mulai: string;
  selesai: string | null;
  skor: number;
  poin_didapat: number;
}

export interface LaporanSoal {
  id_laporan: string;
  id_soal: string;
  email: string;
  alasan: string;
  waktu: string;
}

export interface ActivePeriodResponse {
  periode: Periode | null;
  config: Pick<AppConfig, 'jumlah_soal' | 'show_individual_leaderboard'>;
  session: {
    id_sesi: string;
    mulai: string;
    selesai: string | null;
    skor: number;
    poin_didapat: number;
    answered_count: number;
    total_count: number;
  } | null;
  is_locked: boolean;
  lock_reason?: string;
}

export interface StartSessionResponse {
  sesi: SesiRecord;
  periode: Periode;
  questions: ClientSoalItem[];
  saved_answers: Array<{
    id_soal: string;
    jawaban: string;
    benar: boolean;
    kunci_benar: string;
    pembahasan: string;
    rujukan_judul: string;
  }>;
}

export interface SubmitAnswerResponse {
  id_soal: string;
  benar: boolean;
  kunci_benar: string;
  pembahasan: string;
  rujukan_judul: string;
  rujukan_ringkasan: string;
  is_completed: boolean;
  skor_akhir?: number;
  poin_didapat?: number;
  bonus_perfect?: number;
  streak_baru?: number;
  total_poin_baru?: number;
}

export interface ResultDetailItem {
  id_soal: string;
  tipe: QuestionType;
  pertanyaan: string;
  topik: string;
  jawaban_user: string;
  kunci_benar: string;
  benar: boolean;
  pembahasan: string;
  file_id: string;
  rujukan_judul: string;
  rujukan_ringkasan: string;
}

export interface ResultResponse {
  sesi: SesiRecord;
  periode: Periode;
  user: UserProfile;
  benar_count: number;
  total_count: number;
  bonus_perfect: number;
  details: ResultDetailItem[];
}

export interface HistoryItem {
  id_sesi: string;
  id_periode: string;
  judul_periode: string;
  tanggal_buka: string;
  tanggal_tutup: string;
  selesai: string | null;
  skor: number;
  poin_didapat: number;
  benar_count: number;
  total_count: number;
}

export interface StoreLeaderboardItem {
  kode_toko: string;
  nama_toko: string;
  area: string;
  peserta_terdaftar: number;
  peserta_selesai: number;
  completion_rate: number;
  rata_rata_skor: number;
}

export interface IndividualLeaderboardItem {
  email: string;
  nama: string;
  nama_toko: string;
  total_poin: number;
  streak: number;
  rata_rata_skor: number;
}

export interface AdminSummaryResponse {
  periode_aktif: Periode | null;
  all_periodes: Periode[];
  metrics: {
    total_peserta: number;
    peserta_selesai: number;
    completion_rate: number;
    rata_rata_skor: number;
    total_materi: number;
    total_soal_aktif: number;
  };
  store_recap: StoreLeaderboardItem[];
  missed_questions: Array<{
    id_soal: string;
    pertanyaan: string;
    topik: string;
    file_id: string;
    rujukan_judul: string;
    total_dijawab: number;
    total_salah: number;
    persen_salah: number;
    dilaporkan_count: number;
  }>;
  pending_users: Array<{
    email: string;
    nama: string;
    kode_toko: string;
    nama_toko: string;
  }>;
  reported_questions: Array<LaporanSoal & { pertanyaan: string; topik: string }>;
  config: AppConfig;
  stores: MasterToko[];
  users: UserProfile[];
  materi: MateriItem[];
  bank_soal: BankSoalItem[];
}
