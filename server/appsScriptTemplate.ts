export function generateAppsScriptTemplate(): string {
  return `/**
 * Kuis VM — Google Apps Script Backend Bridge (Code.gs)
 *
 * KONFIGURASI WAJIB:
 * 1. Buka Project Settings > Script Properties, tambahkan key:
 *    - ADMIN_EMAIL = email Google admin tunggal (misal: nama@perusahaan.com)
 *    - GEMINI_API_KEY = API key Gemini Anda
 * 2. Deploy > New deployment > Web app:
 *    - Execute as: User accessing the web app (wajib agar Session.getActiveUser() terbaca)
 *    - Who has access: Anyone with Google account / Anyone within organization
 *
 * Sheet & Kolom:
 * - Users: email, nama, toko, tanggal_daftar, total_poin, streak (TANPA kolom role)
 * - Master_Toko: kode_toko, nama_toko, area
 * - Config: folder_drive_id, jumlah_soal, durasi_periode, allowed_domains
 * - Materi_Index: file_id, judul, topik, ringkasan, terakhir_diubah
 * - Periode: id_periode, judul, tanggal_buka, tanggal_tutup, status
 * - Bank_Soal: id_soal, id_periode, tipe, pertanyaan, opsi, kunci, pembahasan, topik, file_id, aktif
 * - Sesi: id_sesi, email, id_periode, daftar_id_soal, mulai, selesai, skor
 * - Jawaban: id_sesi, id_soal, jawaban, benar, waktu
 */

function doGet(e) {
  return HtmlService.createHtmlOutputFromFile('Index')
    .setTitle('Kuis VM — Standar Visual Merchandising')
    .addMetaTag('viewport', 'width=device-width, initial-scale=1');
}

function getSs_() {
  return SpreadsheetApp.getActiveSpreadsheet();
}

function getActiveEmail_() {
  return (Session.getActiveUser().getEmail() || '').toLowerCase().trim();
}

function isAdmin_() {
  var adminEmail = (PropertiesService.getScriptProperties().getProperty('ADMIN_EMAIL') || '')
    .toLowerCase()
    .trim();
  if (!adminEmail) return false;
  var activeEmail = getActiveEmail_();
  return Boolean(activeEmail) && activeEmail === adminEmail;
}

function getProfile() {
  var email = getActiveEmail_();
  var adminStatus = isAdmin_();
  var sheet = getSs_().getSheetByName('Users');
  var rows = sheet.getDataRange().getValues();
  for (var i = 1; i < rows.length; i++) {
    if (String(rows[i][0]).toLowerCase().trim() === email) {
      return {
        user: {
          email: rows[i][0],
          nama: rows[i][1],
          toko: rows[i][2],
          tanggal_daftar: rows[i][3],
          total_poin: Number(rows[i][4] || 0),
          streak: Number(rows[i][5] || 0)
        },
        isAdmin: adminStatus
      };
    }
  }
  return { user: null, isAdmin: adminStatus };
}

function saveProfile(nama, toko) {
  var lock = LockService.getScriptLock();
  lock.waitLock(10000);
  try {
    var email = getActiveEmail_();
    var sheet = getSs_().getSheetByName('Users');
    var existing = getProfile();
    if (existing.user) throw new Error('Profil sudah terdaftar. Hubungi Admin untuk ubah toko.');
    var now = new Date().toISOString();
    sheet.appendRow([email, nama, toko, now, 0, 0]);
    return getProfile();
  } finally {
    lock.releaseLock();
  }
}

function getActivePeriod() {
  var sheet = getSs_().getSheetByName('Periode');
  var rows = sheet.getDataRange().getValues();
  for (var i = 1; i < rows.length; i++) {
    if (rows[i][4] === 'aktif') {
      return {
        id_periode: rows[i][0],
        judul: rows[i][1],
        tanggal_buka: rows[i][2],
        tanggal_tutup: rows[i][3],
        status: rows[i][4]
      };
    }
  }
  return null;
}

function startSession(periodId) {
  var lock = LockService.getScriptLock();
  lock.waitLock(10000);
  try {
    var email = getActiveEmail_();
    return { ok: true, periodId: periodId, email: email };
  } finally {
    lock.releaseLock();
  }
}

function submitAnswer(idSesi, idSoal, jawaban) {
  var lock = LockService.getScriptLock();
  lock.waitLock(10000);
  try {
    return { ok: true, idSesi: idSesi, idSoal: idSoal };
  } finally {
    lock.releaseLock();
  }
}

function getResult(idPeriode) {
  return { email: getActiveEmail_(), idPeriode: idPeriode };
}

function getHistory() {
  return [];
}

// ============== FUNGSI KHUSUS ADMIN (WAJIB CEK isAdmin_() DI BARIS PERTAMA) ==============

function getAdminSummary(periodId) {
  if (!isAdmin_()) throw new Error('Akses ditolak');
  return { generatedAt: new Date().toISOString(), periodId: periodId || '' };
}

function kelolaPeriode(payload) {
  if (!isAdmin_()) throw new Error('Akses ditolak');
  return { ok: true, payload: payload };
}

function kelolaMasterToko(kodeToko, namaToko, area) {
  if (!isAdmin_()) throw new Error('Akses ditolak');
  return { ok: true, kodeToko: kodeToko, namaToko: namaToko, area: area };
}

function generateUlangBankSoal(periodId, count) {
  if (!isAdmin_()) throw new Error('Akses ditolak');
  return { ok: true, periodId: periodId, count: count };
}

function exportRekap(periodId) {
  if (!isAdmin_()) throw new Error('Akses ditolak');
  return { ok: true, periodId: periodId };
}

function syncMateri(folderDriveId) {
  if (!isAdmin_()) throw new Error('Akses ditolak');
  return { ok: true, folderDriveId: folderDriveId };
}

function toggleSoalAktif(idSoal, aktif) {
  if (!isAdmin_()) throw new Error('Akses ditolak');
  return { ok: true, idSoal: idSoal, aktif: Boolean(aktif) };
}
`;
}
