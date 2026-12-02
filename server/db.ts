import fs from 'fs';
import path from 'path';
import type {
  AppConfig,
  BankSoalItem,
  JawabanRecord,
  LaporanSoal,
  MasterToko,
  MateriItem,
  Periode,
  SesiRecord,
  UserProfile,
} from '../src/types/vm.ts';

export interface DatabaseSchema {
  users: UserProfile[];
  master_toko: MasterToko[];
  config: AppConfig;
  materi_index: MateriItem[];
  periode: Periode[];
  bank_soal: BankSoalItem[];
  sesi: SesiRecord[];
  jawaban: JawabanRecord[];
  laporan_soal: LaporanSoal[];
}

const DATA_DIR = path.resolve(process.cwd(), 'data');
const DB_PATH = path.join(DATA_DIR, 'vm_quiz_db.json');

export function getAdminEmail(): string {
  return (process.env.ADMIN_EMAIL || 'sultaninformavm@gmail.com').toLowerCase().trim();
}

export function isAdminEmail(email: string): boolean {
  const adminEmail = getAdminEmail();
  if (!adminEmail) return false;
  return email.toLowerCase().trim() === adminEmail;
}

function createInitialDb(): DatabaseSchema {
  const now = new Date();
  const openDate = new Date(now.getTime() - 2 * 24 * 60 * 60 * 1000).toISOString().slice(0, 10);
  const closeDate = new Date(now.getTime() + 12 * 24 * 60 * 60 * 1000).toISOString().slice(0, 10);

  return {
    users: [
      {
        email: getAdminEmail() || 'sultaninformavm@gmail.com',
        nama: 'Sultan (VM Pusat)',
        toko: 'HQ-VM',
        tanggal_daftar: now.toISOString(),
        total_poin: 0,
        streak: 0,
      },
    ],
    master_toko: [
      { kode_toko: 'HQ-VM', nama_toko: 'Kantor Pusat VM', area: 'Head Office' },
      { kode_toko: 'INF-GI', nama_toko: 'Grand Indonesia', area: 'Jabodetabek' },
      { kode_toko: 'INF-PI', nama_toko: 'Pondok Indah Mall', area: 'Jabodetabek' },
      { kode_toko: 'INF-KK', nama_toko: 'Kota Kasablanka', area: 'Jabodetabek' },
      { kode_toko: 'INF-LW', nama_toko: 'Living World Alam Sutera', area: 'Jabodetabek' },
      { kode_toko: 'INF-CP', nama_toko: 'Central Park Jakarta', area: 'Jabodetabek' },
      { kode_toko: 'INF-PV', nama_toko: 'Paris Van Java Bandung', area: 'Jawa Barat' },
      { kode_toko: 'INF-TP', nama_toko: 'Tunjungan Plaza Surabaya', area: 'Jawa Timur' },
      { kode_toko: 'INF-CW', nama_toko: 'Centre Point Medan', area: 'Sumatera' },
    ],
    config: {
      folder_drive_id: '',
      jumlah_soal: 5,
      durasi_periode: 14,
      allowed_domains: '',
      show_individual_leaderboard: true,
      last_sync_at: now.toISOString(),
    },
    materi_index: [
      {
        file_id: 'VM-MAT-001',
        judul: 'SOP Display Zona Living Room & Sofa',
        topik: 'Display & Tata Letak',
        ringkasan:
          'Aturan jarak sirkulasi antar set sofa minimal 90 cm, penempatan coffee table 40-45 cm dari bibir dudukan, serta komposisi bantal aksen ganjil (3 atau 5 buah) menghadap jalur utama.',
        konten_teks:
          'Standar Display Ruang Tamu (Living Room): 1. Jarak jalur sirkulasi utama (main aisle) minimal 120 cm dan jalur sekunder antar set furnitur minimal 90 cm agar pengunjung leluasa berjalan. 2. Jarak antara bibir depan dudukan sofa dengan tepi coffee table adalah 40-45 cm (ergonomis untuk dijangkau tanpa mengganggu ruang kaki). 3. Karpet ruang tamu wajib berada minimal 20-30 cm di bawah kaki depan sofa untuk mengikat satu kesatuan visual (anchoring). 4. Bantal dekorasi (cushion) pada sofa 3-seater ditata berjumlah ganjil (3 atau 5 buah) dengan tinggi bergradasi dari sudut luar ke tengah, warna mengikuti palet 60-30-10.',
        sumber: 'internal',
        terakhir_diubah: now.toISOString(),
      },
      {
        file_id: 'VM-MAT-002',
        judul: 'Standar Pencahayaan & Focal Point Showroom',
        topik: 'Pencahayaan',
        ringkasan:
          'Penggunaan suhu warna Warm White (2700K-3000K) untuk zona hunian nyaman, rasio aksen spotlight 3:1 terhadap ambient light pada hero display, dan sudut tembak lampu track 30 derajat.',
        konten_teks:
          'Standar Pencahayaan Visual Merchandising: 1. Zona Living Room, Bedroom, dan Dining menggunakan lampu Warm White 2700K-3000K untuk menciptakan kesan hangat dan homey. 2. Zona Modern Office dan Kitchen Utensils menggunakan Neutral White 4000K agar detail material terlihat akurat. 3. Lampu sorot (track spotlight) diarahkan pada sudut 30 derajat terhadap objek focal point untuk menghindari silau langsung ke mata pelanggan dan meminimalkan bayangan keras. 4. Hero display di area entrance wajib memiliki rasio kontras pencahayaan minimal 3:1 dibanding pencahayaan umum (ambient). 5. Semua lampu dekoratif (table lamp & floor lamp) di display aktif wajib menyala selama jam operasional toko.',
        sumber: 'internal',
        terakhir_diubah: now.toISOString(),
      },
      {
        file_id: 'VM-MAT-003',
        judul: 'Pedoman Price Tag, Signage & POP Promo',
        topik: 'Signage & Price Tag',
        ringkasan:
          'Price tag tidak boleh menghalangi permukaan utama produk, tinggi mata signage promo 140-160 cm, dan wajib mencantumkan SKU, dimensi, material, serta harga promo yang berlaku.',
        konten_teks:
          'Standar Price Tag & Signage: 1. Price tag furnitur diletakkan di sudut kanan depan atau digantung rapi di lengan/sisi produk tanpa menutupi detail jahitan atau permukaan top table. 2. Untuk produk meja makan dan meja kerja, gunakan acrylic holder ukuran A6 di sudut kanan depan meja, bukan stiker tempel langsung pada permukaan kayu/marmer. 3. Label POP Promo berwarna merah/kuning hanya dipasang pada item yang aktif dalam periode promo berjalan dan wajib dilepas maksimal H+0 malam setelah promo berakhir. 4. Posisi informasi utama (eye level) berada di ketinggian 140-160 cm dari lantai. 5. Setiap price tag wajib memuat nama produk, kode SKU, dimensi (P x L x T), material utama, dan harga normal/promo.',
        sumber: 'internal',
        terakhir_diubah: now.toISOString(),
      },
      {
        file_id: 'VM-MAT-004',
        judul: 'Teknik Grouping Aksesoris & Color Blocking Home Décor',
        topik: 'Aksesoris & Styling',
        ringkasan:
          'Prinsip Rule of Three (pengelompokan ganjil 3 item beda tinggi/tekstur), teknik segitiga visual (pyramid grouping) di rak wall shelf, dan batas maksimal 3 warna dominan per vignette.',
        konten_teks:
          'Standar Styling Aksesoris & Home Décor: 1. Terapkan prinsip Rule of Three (pengelompokan berjumlah ganjil 3 atau 5 objek) dengan variasi ketinggian (tinggi, sedang, rendah) untuk menciptakan ritme mata yang dinamis. 2. Gunakan teknik Piramida/Segitiga Visual pada meja konsol atau rak pajang: objek tertinggi di tengah atau belakang sebagai jangkar, diikuti item berukuran sedang dan rendah di sisi depan. 3. Batasi palet warna dalam satu vignette display maksimal 3 warna utama (1 warna netral dominan, 1 warna pendukung, 1 warna aksen) agar display terlihat rapi dan terkurasi. 4. Kombinasikan minimal 2 tekstur kontras (misalnya keramik matte dengan aksen logam brushed brass atau kaca bening). 5. Jaga kebersihan harian: permukaan kaca, cermin, dan vas bebas debu serta sidik jari sebelum toko buka.',
        sumber: 'internal',
        terakhir_diubah: now.toISOString(),
      },
    ],
    periode: [
      {
        id_periode: 'P-2026-24',
        judul: 'Periode 24 · Standar Display & Signage Q4',
        tanggal_buka: openDate,
        tanggal_tutup: closeDate,
        status: 'aktif',
      },
    ],
    bank_soal: [
      {
        id_soal: 'S-24-01',
        id_periode: 'P-2026-24',
        tipe: 'pilihan_ganda',
        pertanyaan: 'Berapakah jarak ideal antara bibir depan dudukan sofa dengan tepi coffee table pada display ruang tamu?',
        opsi: ['40–45 cm', '15–20 cm', '80–95 cm', '100–120 cm'],
        kunci: '40–45 cm',
        pembahasan: 'Jarak 40–45 cm memberikan ruang gerak kaki yang nyaman sekaligus tetap mudah dijangkau dari posisi duduk.',
        topik: 'Display & Tata Letak',
        file_id: 'VM-MAT-001',
        aktif: true,
        dilaporkan_count: 0,
      },
      {
        id_soal: 'S-24-02',
        id_periode: 'P-2026-24',
        tipe: 'pilihan_ganda',
        pertanyaan: 'Berapa lebar minimal jalur sirkulasi utama (main aisle) pada tata letak showroom furnitur?',
        opsi: ['120 cm', '60 cm', '75 cm', '45 cm'],
        kunci: '120 cm',
        pembahasan: 'Jalur sirkulasi utama minimal 120 cm memastikan dua pengunjung dapat berpapasan dengan nyaman tanpa menyenggol display.',
        topik: 'Display & Tata Letak',
        file_id: 'VM-MAT-001',
        aktif: true,
        dilaporkan_count: 0,
      },
      {
        id_soal: 'S-24-03',
        id_periode: 'P-2026-24',
        tipe: 'benar_salah',
        pertanyaan: 'Karpet ruang tamu sebaiknya diletakkan sepenuhnya terpisah di depan sofa tanpa menyentuh bagian kaki depan sofa.',
        opsi: ['Benar', 'Salah'],
        kunci: 'Salah',
        pembahasan: 'Karpet wajib masuk minimal 20–30 cm di bawah kaki depan sofa agar seluruh set ruang tamu terikat sebagai satu kesatuan visual.',
        topik: 'Display & Tata Letak',
        file_id: 'VM-MAT-001',
        aktif: true,
        dilaporkan_count: 0,
      },
      {
        id_soal: 'S-24-04',
        id_periode: 'P-2026-24',
        tipe: 'pilihan_ganda',
        pertanyaan: 'Bagaimana aturan jumlah bantal dekorasi (cushion) yang disarankan pada display sofa 3-seater?',
        opsi: ['Berjumlah ganjil (3 atau 5 buah)', 'Selalu berjumlah 2 buah saja', 'Minimal 8 buah berjajar rata', 'Tidak perlu menggunakan bantal'],
        kunci: 'Berjumlah ganjil (3 atau 5 buah)',
        pembahasan: 'Jumlah ganjil (3 atau 5 buah) dengan tinggi bergradasi menghasilkan komposisi asimetris yang lebih hidup secara visual.',
        topik: 'Display & Tata Letak',
        file_id: 'VM-MAT-001',
        aktif: true,
        dilaporkan_count: 0,
      },
      {
        id_soal: 'S-24-05',
        id_periode: 'P-2026-24',
        tipe: 'pilihan_ganda',
        pertanyaan: 'Suhu warna lampu berapakah yang menjadi standar pada zona Living Room dan Bedroom untuk kesan hangat?',
        opsi: ['2700K–3000K (Warm White)', '6500K (Cool Daylight)', '4000K–4500K (Neutral White)', '5500K (Pure White)'],
        kunci: '2700K–3000K (Warm White)',
        pembahasan: 'Temperatur 2700K–3000K menghadirkan nuansa hangat dan homey yang sesuai untuk area istirahat serta ruang keluarga.',
        topik: 'Pencahayaan',
        file_id: 'VM-MAT-002',
        aktif: true,
        dilaporkan_count: 0,
      },
      {
        id_soal: 'S-24-06',
        id_periode: 'P-2026-24',
        tipe: 'pilihan_ganda',
        pertanyaan: 'Berapakah sudut tembak ideal lampu track spotlight ke arah objek hero display untuk meminimalkan silau?',
        opsi: ['30 derajat', '90 derajat tegak lurus', '5 derajat sejajar plafon', '75 derajat dari belakang'],
        kunci: '30 derajat',
        pembahasan: 'Sudut 30 derajat menonjolkan tekstur produk tanpa menyilaukan mata pengunjung maupun menciptakan bayangan keras.',
        topik: 'Pencahayaan',
        file_id: 'VM-MAT-002',
        aktif: true,
        dilaporkan_count: 0,
      },
      {
        id_soal: 'S-24-07',
        id_periode: 'P-2026-24',
        tipe: 'benar_salah',
        pertanyaan: 'Semua lampu dekoratif (table lamp dan floor lamp) pada vignette display aktif boleh dimatikan di siang hari demi hemat listrik.',
        opsi: ['Benar', 'Salah'],
        kunci: 'Salah',
        pembahasan: 'Seluruh lampu dekoratif di display aktif wajib menyala selama jam operasional toko untuk memperkuat atmosfer ruang.',
        topik: 'Pencahayaan',
        file_id: 'VM-MAT-002',
        aktif: true,
        dilaporkan_count: 0,
      },
      {
        id_soal: 'S-24-08',
        id_periode: 'P-2026-24',
        tipe: 'pilihan_ganda',
        pertanyaan: 'Apa wadah signage standar yang wajib digunakan pada meja makan atau meja kerja kayu/marmer?',
        opsi: ['Acrylic holder ukuran A6 di sudut kanan depan', 'Stiker kertas langsung di tengah permukaan meja', 'Lakban bening di kaki meja', 'Spidol papan tulis pada kaca meja'],
        kunci: 'Acrylic holder ukuran A6 di sudut kanan depan',
        pembahasan: 'Acrylic holder A6 menjaga estetika dan melindungi permukaan kayu maupun marmer dari bekas lem stiker.',
        topik: 'Signage & Price Tag',
        file_id: 'VM-MAT-003',
        aktif: true,
        dilaporkan_count: 0,
      },
      {
        id_soal: 'S-24-09',
        id_periode: 'P-2026-24',
        tipe: 'pilihan_ganda',
        pertanyaan: 'Berapakah zona ketinggian mata (eye level) standar untuk menempatkan informasi promo utama?',
        opsi: ['140–160 cm dari lantai', '60–80 cm dari lantai', '210–230 cm dari lantai', '30–50 cm dari lantai'],
        kunci: '140–160 cm dari lantai',
        pembahasan: 'Ketinggian 140–160 cm sejajar dengan jarak pandang rata-rata pengunjung dewasa sehingga pesan promo langsung terbaca.',
        topik: 'Signage & Price Tag',
        file_id: 'VM-MAT-003',
        aktif: true,
        dilaporkan_count: 0,
      },
      {
        id_soal: 'S-24-10',
        id_periode: 'P-2026-24',
        tipe: 'benar_salah',
        pertanyaan: 'Label POP Promo yang masa berlakunya sudah habis wajib dilepas maksimal H+0 malam setelah periode promo berakhir.',
        opsi: ['Benar', 'Salah'],
        kunci: 'Benar',
        pembahasan: 'Pelepasan POP promo tepat waktu di malam berakhirnya promo mencegah komplain harga pelanggan di hari berikutnya.',
        topik: 'Signage & Price Tag',
        file_id: 'VM-MAT-003',
        aktif: true,
        dilaporkan_count: 0,
      },
      {
        id_soal: 'S-24-11',
        id_periode: 'P-2026-24',
        tipe: 'pilihan_ganda',
        pertanyaan: 'Berapa jumlah warna dominan maksimal yang direkomendasikan dalam satu vignette display home décor?',
        opsi: ['Maksimal 3 warna utama', 'Minimal 6 warna pelangi', 'Hanya boleh 1 warna putih', 'Bebas tanpa batas warna'],
        kunci: 'Maksimal 3 warna utama',
        pembahasan: 'Membatasi palet maksimal 3 warna (netral, pendukung, aksen) menjaga tampilan vignette tetap harmonis dan terkurasi.',
        topik: 'Aksesoris & Styling',
        file_id: 'VM-MAT-004',
        aktif: true,
        dilaporkan_count: 0,
      },
      {
        id_soal: 'S-24-12',
        id_periode: 'P-2026-24',
        tipe: 'pilihan_ganda',
        pertanyaan: 'Apa prinsip utama dalam teknik "Rule of Three" saat menata vas dan patung dekoratif di meja konsol?',
        opsi: ['Mengelompokkan 3 item dengan variasi tinggi berbeda', 'Menjajarkan 3 item yang tinggi dan warnanya identik', 'Menumpuk 3 item secara vertikal ke atas', 'Memisahkan 3 item di tiga ruangan berbeda'],
        kunci: 'Mengelompokkan 3 item dengan variasi tinggi berbeda',
        pembahasan: 'Variasi tinggi (tinggi, sedang, rendah) dalam kelompok ganjil menciptakan alur pandang segitiga visual yang menarik.',
        topik: 'Aksesoris & Styling',
        file_id: 'VM-MAT-004',
        aktif: true,
        dilaporkan_count: 0,
      },
      {
        id_soal: 'S-24-13',
        id_periode: 'P-2026-24',
        tipe: 'urutkan',
        pertanyaan: 'Urutkan susunan ketinggian objek dalam teknik Piramida Visual dari posisi paling belakang/tengah hingga paling depan!',
        opsi: [
          'Objek tertinggi sebagai jangkar di belakang/tengah',
          'Objek berukuran sedang di sisi pengimbang',
          'Objek terendah di area depan vignette',
        ],
        kunci: 'Objek tertinggi sebagai jangkar di belakang/tengah|Objek berukuran sedang di sisi pengimbang|Objek terendah di area depan vignette',
        pembahasan: 'Susunan berjenjang dari tertinggi di belakang ke terendah di depan memastikan seluruh produk terlihat jelas tanpa saling menutupi.',
        topik: 'Aksesoris & Styling',
        file_id: 'VM-MAT-004',
        aktif: true,
        dilaporkan_count: 0,
      },
    ],
    sesi: [],
    jawaban: [],
    laporan_soal: [],
  };
}

function ensureDbFile(): void {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
  if (!fs.existsSync(DB_PATH)) {
    const initial = createInitialDb();
    fs.writeFileSync(DB_PATH, JSON.stringify(initial, null, 2), 'utf8');
  }
}

export function readDb(): DatabaseSchema {
  ensureDbFile();
  const raw = fs.readFileSync(DB_PATH, 'utf8');
  const parsed = JSON.parse(raw) as DatabaseSchema;
  // Ensure legacy role property is stripped from Users
  parsed.users = (parsed.users || []).map((u) => {
    const { email, nama, toko, nama_toko, tanggal_daftar, total_poin, streak } = u as UserProfile & {
      role?: unknown;
    };
    return { email, nama, toko, nama_toko, tanggal_daftar, total_poin, streak };
  });
  return parsed;
}

export function writeDb(data: DatabaseSchema): void {
  ensureDbFile();
  const tempPath = `${DB_PATH}.tmp.${process.pid}.${Date.now()}`;
  fs.writeFileSync(tempPath, JSON.stringify(data, null, 2), 'utf8');
  fs.renameSync(tempPath, DB_PATH);
}

// In-process mutex lock (equivalent to Apps Script LockService for concurrent writes)
let lockQueue: Promise<void> = Promise.resolve();

export async function withDbLock<T>(fn: (db: DatabaseSchema) => Promise<T> | T, save = true): Promise<T> {
  let release!: () => void;
  const previous = lockQueue;
  lockQueue = new Promise<void>((resolve) => {
    release = resolve;
  });

  await previous;
  try {
    const db = readDb();
    const result = await fn(db);
    if (save) {
      writeDb(db);
    }
    return result;
  } finally {
    release();
  }
}
