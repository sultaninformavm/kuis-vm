# PRD – Aplikasi Kuis VM (Duolingo-style)

Versi 1.0 | Pemilik: Sultan (VM) | Platform: Web App (Google AI Studio → Google Apps Script)

## 1. Ringkasan

Aplikasi web kuis untuk menguji dan menjaga pemahaman tim toko terhadap materi Visual Merchandising (VM). Setiap 2 minggu, tim menerima link berisi **5 soal** yang digenerate otomatis oleh AI dari materi VM di Google Drive. Soal diacak per orang, progres tersimpan per akun Google, dengan tampilan bergaya Duolingo (satu soal per layar, feedback instan, streak, poin).

## 2. Tujuan & Metrik Sukses

| Tujuan | Metrik |
| --- | --- |
| Menjaga pemahaman standar VM di semua toko | Rata-rata skor ≥ 75% |
| Partisipasi tinggi | Completion rate ≥ 90% per periode |
| Mengurangi kerja manual pembuatan soal | 0 soal dibuat manual |
| Visibilitas performa per toko | Dashboard rekap per toko tersedia otomatis |

## 3. Pengguna

- **Peserta**: staf/koordinator toko (semua lokasi).
- **Admin (VM Pusat)**: mengelola materi, jadwal, melihat rekap & ranking.

## 4. Ruang Lingkup

**Termasuk (MVP):** login Google, profil nama + asal toko, generate 5 soal otomatis, soal acak per orang, kuis 1 soal per layar, skor & pembahasan, riwayat, dashboard admin, rekap ke Google Sheets.

**Tidak termasuk (v1):** pembayaran, chat, konten video, aplikasi native.

## 5. Alur Pengguna

1. Peserta buka link periode kuis (dikirim tiap 2 minggu via WhatsApp/Lark).
2. Login dengan akun Google.
3. Pertama kali: isi **Nama** dan pilih **Asal Toko** (dropdown dari daftar toko). Data terkunci ke akun Google; login berikutnya langsung masuk.
4. Layar awal: periode aktif, status (belum/selesai), streak, poin.
5. Kerjakan 5 soal, satu per layar. Jawab → feedback benar/salah + pembahasan singkat → lanjut.
6. Layar hasil: skor, poin, streak, soal yang salah + rujukan materi.
7. Peserta dapat melihat riwayat periode sebelumnya.

## 6. Kebutuhan Fungsional

### 6.1 Autentikasi & Profil

- FR-1: Login Google (Apps Script `Session.getActiveUser()` / Google Sign-In).
- FR-2: Onboarding sekali: nama (teks) + asal toko (dropdown dari sheet `Master_Toko`).
- FR-3: Profil dapat diedit hanya oleh admin (cegah pindah toko sembarangan).
- FR-4: Satu akun Google = satu profil. Batasi domain email perusahaan bila memungkinkan.

### 6.2 Sumber Materi (Google Drive)

- FR-5: Admin menaruh semua materi VM (PDF, Docs, Slides) di satu folder Drive; ID folder disimpan di sheet `Config`.
- FR-6: Sistem membaca isi file (DriveApp + ekstraksi teks; PDF/gambar via Gemini) dan membuat **indeks materi** (sheet `Materi_Index`: ID file, judul, topik, ringkasan teks, tanggal diubah).
- FR-7: Sinkronisasi indeks otomatis harian (time-driven trigger) dan tombol "Sync Sekarang" untuk admin.

### 6.3 Generate Soal Otomatis

- FR-8: Pada awal periode (trigger tiap 2 minggu), sistem membuat **bank soal periode** (mis. 30–50 soal) dari materi via Gemini API, lalu menyimpannya di sheet `Bank_Soal`.
- FR-9: Format soal: pilihan ganda (4 opsi, 1 benar), benar/salah, dan opsional urutkan/cocokkan. Tiap soal memuat: pertanyaan, opsi, kunci, pembahasan, topik, rujukan file Drive.
- FR-10: Output Gemini wajib JSON terstruktur; validasi skema, buang soal tidak valid atau duplikat.
- FR-11: Soal harus bersumber **hanya** dari materi (anti-halusinasi); setiap soal wajib punya rujukan file.
- FR-12: Admin dapat meninjau/menonaktifkan soal sebelum periode dibuka (mode review opsional).
- FR-13: Tidak mengulang soal yang sama dari 2 periode terakhir.

### 6.4 Pengacakan per Orang

- FR-14: Saat peserta memulai, sistem mengambil **5 soal acak** dari bank periode (seed = ID periode + email), sehingga set soal berbeda antar orang tetapi **konsisten** bila peserta keluar dan masuk lagi.
- FR-15: Urutan soal dan urutan opsi jawaban diacak.
- FR-16: Distribusi topik seimbang (maks 2 soal dari topik sama).

### 6.5 Pengerjaan Kuis (UX ala Duolingo)

- FR-17: Satu soal per layar, progress bar 5 segmen, tombol "Periksa".
- FR-18: Feedback instan benar/salah + pembahasan + rujukan materi.
- FR-19: Poin: 10 per jawaban benar, bonus +10 bila perfect 5/5.
- FR-20: Streak: jumlah periode berturut-turut yang diselesaikan.
- FR-21: Satu percobaan resmi per periode; jawaban tersimpan per soal (tahan refresh/putus koneksi).
- FR-22: Periode punya tanggal buka & tutup; setelah tutup, kuis terkunci.

### 6.6 Hasil & Riwayat

- FR-23: Layar hasil: skor, poin, streak, daftar soal salah + materi rujukan.
- FR-24: Riwayat skor per periode dan grafik tren sederhana.
- FR-25: Leaderboard per toko (rata-rata skor + partisipasi), opsional leaderboard individu (dapat dimatikan admin).

### 6.7 Admin

- FR-26: Dashboard: partisipasi per toko, rata-rata skor, soal paling sering salah, daftar yang belum mengerjakan.
- FR-27: Kelola periode (tanggal buka/tutup, jumlah soal, generate ulang bank soal).
- FR-28: Kelola master toko dan role admin.
- FR-29: Export rekap ke Google Sheets / CSV.
- FR-30: Generate link periode untuk dibagikan; daftar belum-mengerjakan untuk pengingat manual.

### 6.8 Notifikasi (opsional, v1.1)

- Email pengingat via `MailApp` saat periode dibuka dan H-1 sebelum tutup.

## 7. Kebutuhan Non-Fungsional

- **Performa:** soal termuat < 2 detik (soal dibaca dari bank yang sudah digenerate, bukan generate saat peserta membuka).
- **Kapasitas:** ≥ 300 peserta bersamaan membuka link; gunakan `LockService` untuk penulisan jawaban.
- **Keamanan:** kunci jawaban tidak dikirim ke browser sebelum soal dijawab; akses admin berdasar daftar email; API key Gemini disimpan di `PropertiesService`.
- **Mobile-first:** mayoritas peserta memakai HP; layout responsif.
- **Bahasa:** Bahasa Indonesia.
- **Ketersediaan:** bergantung pada Google Apps Script; ada backup rekap di Sheets.

## 8. Arsitektur Teknis

- **Frontend:** dibuat di Google AI Studio (HTML/CSS/JS), disajikan lewat `HtmlService` Apps Script.
- **Backend:** Google Apps Script (`doGet`, fungsi server dipanggil via `google.script.run`).
- **Database:** Google Sheets.
- **AI:** Gemini API via `UrlFetchApp` (generate soal, ekstraksi teks PDF/gambar).
- **Penyimpanan materi:** Google Drive.
- **Trigger:** sync materi harian; generate bank soal tiap 2 minggu; buka/tutup periode.
- **Deploy:** Web App, *Execute as: User accessing the web app*, akses: pengguna dalam organisasi / siapa pun dengan akun Google.

## 9. Model Data (Google Sheets)

| Sheet | Kolom utama |
| --- | --- |
| `Users` | email, nama, toko, role, tanggal\_daftar, total\_poin, streak |
| `Master_Toko` | kode\_toko, nama\_toko, area |
| `Config` | folder\_drive\_id, jumlah\_soal, durasi\_periode, api\_key\_ref |
| `Materi_Index` | file\_id, judul, topik, ringkasan, terakhir\_diubah |
| `Periode` | id\_periode, tanggal\_buka, tanggal\_tutup, status |
| `Bank_Soal` | id\_soal, id\_periode, tipe, pertanyaan, opsi, kunci, pembahasan, topik, file\_id, aktif |
| `Sesi` | id\_sesi, email, id\_periode, daftar\_id\_soal, mulai, selesai, skor |
| `Jawaban` | id\_sesi, id\_soal, jawaban, benar, waktu |

## 10. Prompt Generator Soal (acuan)

> Kamu adalah pembuat soal pelatihan Visual Merchandising untuk retail furniture & home décor. Berdasarkan HANYA materi berikut, buat {N} soal Bahasa Indonesia. Variasikan tipe (pilihan ganda 4 opsi, benar/salah), tingkat mudah–sedang, fokus pada penerapan di toko (display, tata letak, standar, pencahayaan, price tag, dll). Tiap soal: pertanyaan, opsi, kunci, pembahasan 1–2 kalimat, topik, file\_id rujukan. Jangan membuat soal di luar materi. Keluarkan JSON array valid saja.

## 11. Edge Case

- Peserta belum login Google / akun salah → arahkan login ulang.
- Toko tidak ada di dropdown → hubungi admin (tidak bisa isi bebas).
- Putus koneksi saat kuis → lanjut dari soal terakhir.
- Materi berubah setelah bank soal dibuat → soal lama tetap, bank periode berikutnya memakai materi terbaru.
- Gemini gagal/JSON rusak → coba ulang 3x, lalu notifikasi admin.
- Batas kuota Apps Script/Gemini → generate bertahap (batch), bukan sekaligus.

## 12. Rencana Rilis

| Fase | Isi | Estimasi |
| --- | --- | --- |
| MVP | Login, profil, sync materi, generate bank soal, kuis 5 soal, skor, rekap Sheets | 2–3 minggu |
| v1.1 | Dashboard admin, leaderboard, streak, email pengingat | +2 minggu |
| v1.2 | Tipe soal baru (cocokkan gambar display), badge, soal berbasis foto | +2–3 minggu |

## 13. Risiko & Mitigasi

| Risiko | Mitigasi |
| --- | --- |
| Soal AI salah/halusinasi | Wajib rujukan file, mode review admin, tombol "laporkan soal" |
| Peserta berbagi jawaban | Soal & opsi diacak per orang, satu percobaan |
| Batas eksekusi Apps Script | Pre-generate bank soal, bukan real-time |
| Materi PDF berupa gambar | Ekstraksi teks via Gemini multimodal |

## 14. Prompt untuk Google AI Studio

> Buatkan web app responsif berbahasa Indonesia bergaya Duolingo untuk kuis materi VM: layar login Google, onboarding nama + dropdown toko, beranda (periode aktif, streak, poin), kuis 1 soal per layar dengan progress bar 5 segmen, feedback benar/salah dengan pembahasan, layar hasil, riwayat, dan halaman admin (rekap per toko, kelola periode). Semua data diambil lewat fungsi `google.script.run` dengan nama: `getProfile`, `saveProfile`, `getActivePeriod`, `startSession`, `submitAnswer`, `getResult`, `getHistory`, `getAdminSummary`. Gunakan warna cerah, tombol besar, mobile-first.
