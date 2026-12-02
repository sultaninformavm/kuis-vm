import dotenv from 'dotenv';
dotenv.config();

import express, { type NextFunction, type Request, type Response } from 'express';
import fs from 'fs';
import path from 'path';
import { createServer as createViteServer } from 'vite';
import { generateAppsScriptTemplate } from './server/appsScriptTemplate.ts';
import { verifyFirebaseIdToken, type VerifiedGoogleUser } from './server/auth.ts';
import { isAdminEmail, readDb, withDbLock, type DatabaseSchema } from './server/db.ts';
import { extractMaterialWithGemini, generateQuestionsWithGemini } from './server/gemini.ts';
import { isPeriodLocked, selectSessionQuestions, toClientQuestions } from './server/quizEngine.ts';
import type {
  AdminSummaryResponse,
  BankSoalItem,
  HistoryItem,
  IndividualLeaderboardItem,
  MateriItem,
  Periode,
  ResultDetailItem,
  StoreLeaderboardItem,
  UserProfile,
} from './src/types/vm.ts';

interface AuthenticatedRequest extends Request {
  authUser?: VerifiedGoogleUser;
  dbUser?: UserProfile;
}

function extractDriveFolderId(raw: string): string {
  const trimmed = raw.trim();
  const folderMatch = trimmed.match(/\/folders\/([a-zA-Z0-9_-]+)/);
  if (folderMatch) return folderMatch[1];
  const idMatch = trimmed.match(/[?&]id=([a-zA-Z0-9_-]+)/);
  if (idMatch) return idMatch[1];
  return trimmed;
}

function getStoreNameMap(db: DatabaseSchema): Map<string, string> {
  return new Map(db.master_toko.map((s) => [s.kode_toko, s.nama_toko]));
}

function enrichUser(user: UserProfile, storeMap: Map<string, string>): UserProfile {
  return {
    ...user,
    nama_toko: storeMap.get(user.toko) || user.toko,
  };
}

function checkDomainAllowed(email: string, allowedDomains: string): boolean {
  const list = allowedDomains
    .split(',')
    .map((d) => d.trim().toLowerCase().replace(/^@/, ''))
    .filter(Boolean);
  if (list.length === 0) return true;
  const domain = email.split('@')[1]?.toLowerCase() || '';
  return list.includes(domain) || isAdminEmail(email);
}

async function requireAuth(req: AuthenticatedRequest, res: Response, next: NextFunction) {
  try {
    const authHeader = req.headers.authorization || '';
    const token = authHeader.startsWith('Bearer ') ? authHeader.slice(7).trim() : '';
    if (!token) {
      res.status(401).json({ error: 'Silakan masuk menggunakan akun Google terlebih dahulu.' });
      return;
    }

    const verified = await verifyFirebaseIdToken(token);
    const db = readDb();

    if (!checkDomainAllowed(verified.email, db.config.allowed_domains)) {
      res.status(403).json({
        error: `Domain email Anda tidak termasuk daftar domain perusahaan yang diizinkan (${db.config.allowed_domains}).`,
      });
      return;
    }

    req.authUser = verified;
    const dbUser = db.users.find((u) => u.email.toLowerCase() === verified.email);
    if (dbUser) {
      req.dbUser = enrichUser(dbUser, getStoreNameMap(db));
    }
    next();
  } catch (err) {
    res.status(401).json({
      error: err instanceof Error ? err.message : 'Sesi Google tidak valid.',
    });
  }
}

function requireAdmin(req: AuthenticatedRequest, res: Response, next: NextFunction) {
  if (!isAdminEmail(req.authUser?.email || '')) {
    res.status(403).json({ error: 'Akses ditolak' });
    return;
  }
  next();
}

function getPreviousPeriodExcludedData(db: DatabaseSchema, currentPeriodId: string) {
  const sortedPeriods = [...db.periode].sort((a, b) =>
    b.tanggal_buka.localeCompare(a.tanggal_buka)
  );
  const currentIndex = sortedPeriods.findIndex((p) => p.id_periode === currentPeriodId);
  const previousTwo =
    currentIndex >= 0
      ? sortedPeriods.slice(currentIndex + 1, currentIndex + 3)
      : sortedPeriods.slice(0, 2);

  const prevIds = new Set(previousTwo.map((p) => p.id_periode));
  const excludedQuestionIds = new Set<string>();
  const excludedPrompts = new Set<string>();

  for (const q of db.bank_soal) {
    if (prevIds.has(q.id_periode)) {
      excludedQuestionIds.add(q.id_soal);
      excludedPrompts.add(q.pertanyaan.toLowerCase().trim());
    }
  }
  return { excludedQuestionIds, excludedPrompts };
}

function computeStreakForUser(db: DatabaseSchema, email: string): number {
  const orderedPeriods = [...db.periode]
    .filter((p) => p.status !== 'draft')
    .sort((a, b) => b.tanggal_buka.localeCompare(a.tanggal_buka));

  const completedPeriodIds = new Set(
    db.sesi
      .filter((s) => s.email.toLowerCase() === email.toLowerCase() && Boolean(s.selesai))
      .map((s) => s.id_periode)
  );

  let streak = 0;
  for (let i = 0; i < orderedPeriods.length; i++) {
    const p = orderedPeriods[i];
    if (completedPeriodIds.has(p.id_periode)) {
      streak++;
    } else if (i === 0 && p.status === 'aktif') {
      // Current active period not completed yet doesn't break prior streak until closed
      continue;
    } else {
      break;
    }
  }
  return streak;
}

function buildAdminSummary(db: DatabaseSchema, requestedPeriodId?: string): AdminSummaryResponse {
  const storeMap = getStoreNameMap(db);
  const activePeriod =
    (requestedPeriodId && db.periode.find((p) => p.id_periode === requestedPeriodId)) ||
    db.periode.find((p) => p.status === 'aktif') ||
    db.periode[0] ||
    null;

  const targetPeriodId = activePeriod?.id_periode || '';
  const periodSessions = db.sesi.filter((s) => s.id_periode === targetPeriodId);
  const completedSessions = periodSessions.filter((s) => Boolean(s.selesai));

  const pesertaList = db.users;
  const completedEmails = new Set(completedSessions.map((s) => s.email.toLowerCase()));

  const totalPeserta = pesertaList.length;
  const pesertaSelesai = completedSessions.length;
  const completionRate = totalPeserta > 0 ? Math.round((pesertaSelesai / totalPeserta) * 100) : 0;
  const rataRataSkor =
    completedSessions.length > 0
      ? Math.round(
          completedSessions.reduce((sum, s) => sum + s.skor, 0) / completedSessions.length
        )
      : 0;

  const storeRecap: StoreLeaderboardItem[] = db.master_toko.map((store) => {
    const storeUsers = pesertaList.filter((u) => u.toko === store.kode_toko);
    const storeUserEmails = new Set(storeUsers.map((u) => u.email.toLowerCase()));
    const storeCompleted = completedSessions.filter((s) =>
      storeUserEmails.has(s.email.toLowerCase())
    );
    const avg =
      storeCompleted.length > 0
        ? Math.round(storeCompleted.reduce((acc, s) => acc + s.skor, 0) / storeCompleted.length)
        : 0;
    const rate =
      storeUsers.length > 0 ? Math.round((storeCompleted.length / storeUsers.length) * 100) : 0;

    return {
      kode_toko: store.kode_toko,
      nama_toko: store.nama_toko,
      area: store.area,
      peserta_terdaftar: storeUsers.length,
      peserta_selesai: storeCompleted.length,
      completion_rate: rate,
      rata_rata_skor: avg,
    };
  });

  const materiMap = new Map(db.materi_index.map((m) => [m.file_id, m]));
  const periodSessionIds = new Set(periodSessions.map((s) => s.id_sesi));
  const periodAnswers = db.jawaban.filter((j) => periodSessionIds.has(j.id_sesi));

  const missedStats = new Map<string, { total: number; wrong: number }>();
  for (const ans of periodAnswers) {
    const entry = missedStats.get(ans.id_soal) || { total: 0, wrong: 0 };
    entry.total += 1;
    if (!ans.benar) entry.wrong += 1;
    missedStats.set(ans.id_soal, entry);
  }

  const missedQuestions = db.bank_soal
    .filter((q) => !targetPeriodId || q.id_periode === targetPeriodId)
    .map((q) => {
      const stat = missedStats.get(q.id_soal) || { total: 0, wrong: 0 };
      const persenSalah = stat.total > 0 ? Math.round((stat.wrong / stat.total) * 100) : 0;
      return {
        id_soal: q.id_soal,
        pertanyaan: q.pertanyaan,
        topik: q.topik,
        file_id: q.file_id,
        rujukan_judul: materiMap.get(q.file_id)?.judul || q.file_id,
        total_dijawab: stat.total,
        total_salah: stat.wrong,
        persen_salah: persenSalah,
        dilaporkan_count: q.dilaporkan_count || 0,
      };
    })
    .filter((item) => item.total_salah > 0 || item.dilaporkan_count > 0)
    .sort((a, b) => b.persen_salah - a.persen_salah || b.dilaporkan_count - a.dilaporkan_count);

  const pendingUsers = pesertaList
    .filter((u) => !completedEmails.has(u.email.toLowerCase()))
    .map((u) => ({
      email: u.email,
      nama: u.nama,
      kode_toko: u.toko,
      nama_toko: storeMap.get(u.toko) || u.toko,
    }));

  const soalMap = new Map(db.bank_soal.map((q) => [q.id_soal, q]));
  const reportedQuestions = [...db.laporan_soal]
    .sort((a, b) => b.waktu.localeCompare(a.waktu))
    .slice(0, 30)
    .map((rep) => {
      const soal = soalMap.get(rep.id_soal);
      return {
        ...rep,
        pertanyaan: soal?.pertanyaan || '(Soal dihapus)',
        topik: soal?.topik || '-',
      };
    });

  return {
    periode_aktif: activePeriod,
    all_periodes: [...db.periode].sort((a, b) => b.tanggal_buka.localeCompare(a.tanggal_buka)),
    metrics: {
      total_peserta: totalPeserta,
      peserta_selesai: pesertaSelesai,
      completion_rate: completionRate,
      rata_rata_skor: rataRataSkor,
      total_materi: db.materi_index.length,
      total_soal_aktif: db.bank_soal.filter(
        (q) => (!targetPeriodId || q.id_periode === targetPeriodId) && q.aktif
      ).length,
    },
    store_recap: storeRecap,
    missed_questions: missedQuestions,
    pending_users: pendingUsers,
    reported_questions: reportedQuestions,
    config: db.config,
    stores: db.master_toko,
    users: db.users.map((u) => enrichUser(u, storeMap)),
    materi: db.materi_index,
    bank_soal: db.bank_soal.filter((q) => !targetPeriodId || q.id_periode === targetPeriodId),
  };
}

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '15mb' }));

  // Public stores endpoint for onboarding dropdown
  app.get('/api/stores', (_req, res) => {
    const db = readDb();
    res.json({ stores: db.master_toko });
  });

  // getProfile
  app.get('/api/profile', requireAuth, (req: AuthenticatedRequest, res) => {
    const db = readDb();
    const authUser = req.authUser!;
    const storeMap = getStoreNameMap(db);
    const existing = db.users.find((u) => u.email.toLowerCase() === authUser.email);

    res.json({
      user: existing ? enrichUser(existing, storeMap) : null,
      isAdmin: isAdminEmail(authUser.email),
      auth: {
        email: authUser.email,
        name: authUser.name || authUser.email.split('@')[0],
        picture: authUser.picture || '',
      },
      stores: db.master_toko,
    });
  });

  // saveProfile (Onboarding once; FR-2 & FR-3)
  app.post('/api/profile', requireAuth, async (req: AuthenticatedRequest, res) => {
    try {
      const authUser = req.authUser!;
      const nama = String(req.body?.nama || '').trim();
      const toko = String(req.body?.toko || '').trim();

      if (!nama || nama.length < 2 || nama.length > 80) {
        res.status(400).json({ error: 'Nama lengkap minimal 2 karakter.' });
        return;
      }

      const saved = await withDbLock((db) => {
        const validStore = db.master_toko.find((s) => s.kode_toko === toko);
        if (!validStore) {
          throw new Error('Toko tidak valid. Pilih dari daftar toko resmi.');
        }

        const existing = db.users.find((u) => u.email.toLowerCase() === authUser.email);
        if (existing) {
          throw new Error(
            'Profil toko sudah terkunci ke akun Google Anda. Hubungi Admin VM Pusat jika perlu pindah toko.'
          );
        }

        const newUser: UserProfile = {
          email: authUser.email,
          nama,
          toko,
          tanggal_daftar: new Date().toISOString(),
          total_poin: 0,
          streak: 0,
        };
        db.users.push(newUser);
        return enrichUser(newUser, getStoreNameMap(db));
      });

      res.json({ user: saved });
    } catch (err) {
      res.status(400).json({ error: err instanceof Error ? err.message : 'Gagal menyimpan profil.' });
    }
  });

  // getActivePeriod
  app.get('/api/active-period', requireAuth, (req: AuthenticatedRequest, res) => {
    const db = readDb();
    const authUser = req.authUser!;
    const requestedId = typeof req.query.periode === 'string' ? req.query.periode : '';

    const periode =
      (requestedId && db.periode.find((p) => p.id_periode === requestedId)) ||
      db.periode.find((p) => p.status === 'aktif') ||
      db.periode[0] ||
      null;

    const lock = isPeriodLocked(periode);
    let sessionSummary = null;

    if (periode) {
      const sesi = db.sesi.find(
        (s) => s.email.toLowerCase() === authUser.email && s.id_periode === periode.id_periode
      );
      if (sesi) {
        const answeredCount = db.jawaban.filter((j) => j.id_sesi === sesi.id_sesi).length;
        sessionSummary = {
          id_sesi: sesi.id_sesi,
          mulai: sesi.mulai,
          selesai: sesi.selesai,
          skor: sesi.skor,
          poin_didapat: sesi.poin_didapat,
          answered_count: answeredCount,
          total_count: sesi.daftar_id_soal.length,
        };
      }
    }

    res.json({
      periode,
      config: {
        jumlah_soal: db.config.jumlah_soal,
        show_individual_leaderboard: db.config.show_individual_leaderboard,
      },
      session: sessionSummary,
      is_locked: lock.locked,
      lock_reason: lock.reason,
    });
  });

  // startSession
  app.post('/api/session/start', requireAuth, async (req: AuthenticatedRequest, res) => {
    try {
      const authUser = req.authUser!;
      const requestedId = String(req.body?.id_periode || '').trim();

      const payload = await withDbLock((db) => {
        const dbUser = db.users.find((u) => u.email.toLowerCase() === authUser.email);
        if (!dbUser) {
          throw new Error('Lengkapi nama dan asal toko Anda terlebih dahulu.');
        }

        const periode =
          (requestedId && db.periode.find((p) => p.id_periode === requestedId)) ||
          db.periode.find((p) => p.status === 'aktif') ||
          null;

        const lock = isPeriodLocked(periode);
        if (!periode || lock.locked) {
          throw new Error(lock.reason || 'Periode kuis sedang terkunci.');
        }

        let sesi = db.sesi.find(
          (s) => s.email.toLowerCase() === authUser.email && s.id_periode === periode.id_periode
        );

        if (!sesi) {
          const activeBank = db.bank_soal.filter(
            (q) => q.id_periode === periode.id_periode && q.aktif
          );
          if (activeBank.length === 0) {
            throw new Error(
              'Bank soal untuk periode ini belum tersedia. Hubungi Admin VM Pusat.'
            );
          }

          const { excludedQuestionIds, excludedPrompts } = getPreviousPeriodExcludedData(
            db,
            periode.id_periode
          );
          const count = Math.min(db.config.jumlah_soal || 5, activeBank.length);
          const { daftar_id_soal, opsi_teracak } = selectSessionQuestions({
            periodId: periode.id_periode,
            email: authUser.email,
            bankSoal: db.bank_soal,
            count,
            excludedQuestionIds,
            excludedPrompts,
          });

          sesi = {
            id_sesi: `SES-${periode.id_periode}-${Date.now().toString(36)}-${Math.random()
              .toString(36)
              .slice(2, 6)}`,
            email: authUser.email,
            id_periode: periode.id_periode,
            daftar_id_soal,
            opsi_teracak,
            mulai: new Date().toISOString(),
            selesai: null,
            skor: 0,
            poin_didapat: 0,
          };
          db.sesi.push(sesi);
        }

        const questions = toClientQuestions(sesi, db.bank_soal, db.materi_index);
        const soalMap = new Map(db.bank_soal.map((q) => [q.id_soal, q]));
        const materiMap = new Map(db.materi_index.map((m) => [m.file_id, m]));

        const savedAnswers = db.jawaban
          .filter((j) => j.id_sesi === sesi!.id_sesi)
          .map((j) => {
            const q = soalMap.get(j.id_soal);
            const mat = q ? materiMap.get(q.file_id) : undefined;
            return {
              id_soal: j.id_soal,
              jawaban: j.jawaban,
              benar: j.benar,
              kunci_benar: q?.kunci || '',
              pembahasan: q?.pembahasan || '',
              rujukan_judul: mat?.judul || q?.file_id || '',
            };
          });

        return {
          sesi,
          periode,
          questions,
          saved_answers: savedAnswers,
        };
      });

      res.json(payload);
    } catch (err) {
      res.status(400).json({
        error: err instanceof Error ? err.message : 'Gagal memulai sesi kuis.',
      });
    }
  });

  // submitAnswer (server-side grading under LockService mutex)
  app.post('/api/session/answer', requireAuth, async (req: AuthenticatedRequest, res) => {
    try {
      const authUser = req.authUser!;
      const id_sesi = String(req.body?.id_sesi || '').trim();
      const id_soal = String(req.body?.id_soal || '').trim();
      const jawaban = String(req.body?.jawaban || '').trim();

      if (!id_sesi || !id_soal || !jawaban) {
        res.status(400).json({ error: 'Data jawaban tidak lengkap.' });
        return;
      }

      const result = await withDbLock((db) => {
        const sesi = db.sesi.find(
          (s) => s.id_sesi === id_sesi && s.email.toLowerCase() === authUser.email
        );
        if (!sesi) {
          throw new Error('Sesi kuis tidak ditemukan.');
        }

        const periode = db.periode.find((p) => p.id_periode === sesi.id_periode) || null;
        const lock = isPeriodLocked(periode);
        if (lock.locked && !sesi.selesai) {
          throw new Error(lock.reason || 'Periode kuis sudah ditutup.');
        }

        if (!sesi.daftar_id_soal.includes(id_soal)) {
          throw new Error('Soal tidak termasuk dalam sesi Anda.');
        }

        const soal = db.bank_soal.find((q) => q.id_soal === id_soal);
        if (!soal) {
          throw new Error('Referensi soal tidak ditemukan.');
        }
        const materi = db.materi_index.find((m) => m.file_id === soal.file_id);

        let existingAns = db.jawaban.find(
          (j) => j.id_sesi === id_sesi && j.id_soal === id_soal
        );

        // One official attempt per question (FR-21)
        if (!existingAns) {
          const isCorrect =
            soal.tipe === 'urutkan'
              ? jawaban.trim() === soal.kunci.trim()
              : jawaban.toLowerCase().trim() === soal.kunci.toLowerCase().trim();

          existingAns = {
            id_sesi,
            id_soal,
            jawaban,
            benar: isCorrect,
            waktu: new Date().toISOString(),
          };
          db.jawaban.push(existingAns);
        }

        const sessionAnswers = db.jawaban.filter((j) => j.id_sesi === id_sesi);
        const totalQuestions = sesi.daftar_id_soal.length;
        const isCompleted = sessionAnswers.length >= totalQuestions;

        let bonusPerfect = 0;
        let streakBaru: number | undefined;
        let totalPoinBaru: number | undefined;

        if (isCompleted && !sesi.selesai) {
          const benarCount = sessionAnswers.filter((j) => j.benar).length;
          const skorAkhir =
            totalQuestions > 0 ? Math.round((benarCount / totalQuestions) * 100) : 0;
          bonusPerfect = benarCount === totalQuestions && totalQuestions > 0 ? 10 : 0;
          const poinDidapat = benarCount * 10 + bonusPerfect;

          sesi.selesai = new Date().toISOString();
          sesi.skor = skorAkhir;
          sesi.poin_didapat = poinDidapat;

          const dbUser = db.users.find((u) => u.email.toLowerCase() === authUser.email);
          if (dbUser) {
            dbUser.total_poin = (dbUser.total_poin || 0) + poinDidapat;
            dbUser.streak = computeStreakForUser(db, authUser.email);
            streakBaru = dbUser.streak;
            totalPoinBaru = dbUser.total_poin;
          }
        } else if (sesi.selesai) {
          const benarCount = sessionAnswers.filter((j) => j.benar).length;
          bonusPerfect = benarCount === totalQuestions && totalQuestions > 0 ? 10 : 0;
          const dbUser = db.users.find((u) => u.email.toLowerCase() === authUser.email);
          streakBaru = dbUser?.streak;
          totalPoinBaru = dbUser?.total_poin;
        }

        return {
          id_soal,
          benar: existingAns.benar,
          kunci_benar: soal.kunci,
          pembahasan: soal.pembahasan,
          rujukan_judul: materi?.judul || soal.file_id,
          rujukan_ringkasan: materi?.ringkasan || '',
          is_completed: isCompleted,
          skor_akhir: sesi.selesai ? sesi.skor : undefined,
          poin_didapat: sesi.selesai ? sesi.poin_didapat : undefined,
          bonus_perfect: sesi.selesai ? bonusPerfect : undefined,
          streak_baru: streakBaru,
          total_poin_baru: totalPoinBaru,
        };
      });

      res.json(result);
    } catch (err) {
      res.status(400).json({
        error: err instanceof Error ? err.message : 'Gagal menyimpan jawaban.',
      });
    }
  });

  // Report a question (PRD §13)
  app.post('/api/question/report', requireAuth, async (req: AuthenticatedRequest, res) => {
    try {
      const authUser = req.authUser!;
      const id_soal = String(req.body?.id_soal || '').trim();
      const alasan = String(req.body?.alasan || 'Perlu tinjauan kesesuaian materi').trim();
      if (!id_soal) {
        res.status(400).json({ error: 'ID soal wajib diisi.' });
        return;
      }

      await withDbLock((db) => {
        const soal = db.bank_soal.find((q) => q.id_soal === id_soal);
        if (!soal) throw new Error('Soal tidak ditemukan.');
        soal.dilaporkan_count = (soal.dilaporkan_count || 0) + 1;
        db.laporan_soal.push({
          id_laporan: `LAP-${Date.now().toString(36)}`,
          id_soal,
          email: authUser.email,
          alasan,
          waktu: new Date().toISOString(),
        });
      });

      res.json({ ok: true });
    } catch (err) {
      res.status(400).json({
        error: err instanceof Error ? err.message : 'Gagal melaporkan soal.',
      });
    }
  });

  // getResult
  app.get('/api/result', requireAuth, (req: AuthenticatedRequest, res) => {
    const db = readDb();
    const authUser = req.authUser!;
    const storeMap = getStoreNameMap(db);
    const idPeriode = typeof req.query.id_periode === 'string' ? req.query.id_periode : '';

    const userSessions = db.sesi
      .filter((s) => s.email.toLowerCase() === authUser.email && Boolean(s.selesai))
      .sort((a, b) => (b.selesai || '').localeCompare(a.selesai || ''));

    const sesi = idPeriode
      ? userSessions.find((s) => s.id_periode === idPeriode)
      : userSessions[0];

    if (!sesi) {
      res.status(404).json({ error: 'Hasil kuis untuk periode tersebut belum ditemukan.' });
      return;
    }

    const periode = db.periode.find((p) => p.id_periode === sesi.id_periode);
    const dbUser = db.users.find((u) => u.email.toLowerCase() === authUser.email);
    if (!periode || !dbUser) {
      res.status(404).json({ error: 'Data periode atau profil tidak ditemukan.' });
      return;
    }

    const soalMap = new Map(db.bank_soal.map((q) => [q.id_soal, q]));
    const materiMap = new Map(db.materi_index.map((m) => [m.file_id, m]));
    const ansMap = new Map(
      db.jawaban.filter((j) => j.id_sesi === sesi.id_sesi).map((j) => [j.id_soal, j])
    );

    const details: ResultDetailItem[] = sesi.daftar_id_soal
      .map((id) => {
        const soal = soalMap.get(id);
        const ans = ansMap.get(id);
        if (!soal) return null;
        const mat = materiMap.get(soal.file_id);
        return {
          id_soal: soal.id_soal,
          tipe: soal.tipe,
          pertanyaan: soal.pertanyaan,
          topik: soal.topik,
          jawaban_user: ans?.jawaban || '-',
          kunci_benar: soal.kunci,
          benar: Boolean(ans?.benar),
          pembahasan: soal.pembahasan,
          file_id: soal.file_id,
          rujukan_judul: mat?.judul || soal.file_id,
          rujukan_ringkasan: mat?.ringkasan || '',
        };
      })
      .filter((item): item is ResultDetailItem => item !== null);

    const benarCount = details.filter((d) => d.benar).length;
    const totalCount = details.length;
    const bonusPerfect = benarCount === totalCount && totalCount > 0 ? 10 : 0;

    res.json({
      sesi,
      periode,
      user: enrichUser(dbUser, storeMap),
      benar_count: benarCount,
      total_count: totalCount,
      bonus_perfect: bonusPerfect,
      details,
    });
  });

  // getHistory
  app.get('/api/history', requireAuth, (req: AuthenticatedRequest, res) => {
    const db = readDb();
    const authUser = req.authUser!;
    const periodMap = new Map(db.periode.map((p) => [p.id_periode, p]));

    const history: HistoryItem[] = db.sesi
      .filter((s) => s.email.toLowerCase() === authUser.email && Boolean(s.selesai))
      .sort((a, b) => (b.selesai || '').localeCompare(a.selesai || ''))
      .map((s) => {
        const p = periodMap.get(s.id_periode);
        const ans = db.jawaban.filter((j) => j.id_sesi === s.id_sesi);
        return {
          id_sesi: s.id_sesi,
          id_periode: s.id_periode,
          judul_periode: p?.judul || s.id_periode,
          tanggal_buka: p?.tanggal_buka || '',
          tanggal_tutup: p?.tanggal_tutup || '',
          selesai: s.selesai,
          skor: s.skor,
          poin_didapat: s.poin_didapat,
          benar_count: ans.filter((a) => a.benar).length,
          total_count: s.daftar_id_soal.length,
        };
      });

    res.json({ history });
  });

  // Leaderboard (FR-25)
  app.get('/api/leaderboard', requireAuth, (req: AuthenticatedRequest, res) => {
    const db = readDb();
    const storeMap = getStoreNameMap(db);
    const activePeriod = db.periode.find((p) => p.status === 'aktif') || db.periode[0] || null;
    const targetPeriodId = activePeriod?.id_periode || '';
    const completedPeriodSessions = db.sesi.filter(
      (s) => s.id_periode === targetPeriodId && Boolean(s.selesai)
    );

    const storeLeaderboard: StoreLeaderboardItem[] = db.master_toko
      .filter((s) => s.kode_toko !== 'HQ-VM')
      .map((store) => {
        const users = db.users.filter((u) => u.toko === store.kode_toko);
        const emails = new Set(users.map((u) => u.email.toLowerCase()));
        const done = completedPeriodSessions.filter((s) => emails.has(s.email.toLowerCase()));
        const avg =
          done.length > 0
            ? Math.round(done.reduce((sum, s) => sum + s.skor, 0) / done.length)
            : 0;
        const rate = users.length > 0 ? Math.round((done.length / users.length) * 100) : 0;

        return {
          kode_toko: store.kode_toko,
          nama_toko: store.nama_toko,
          area: store.area,
          peserta_terdaftar: users.length,
          peserta_selesai: done.length,
          completion_rate: rate,
          rata_rata_skor: avg,
        };
      })
      .sort(
        (a, b) =>
          b.rata_rata_skor - a.rata_rata_skor ||
          b.completion_rate - a.completion_rate ||
          a.nama_toko.localeCompare(b.nama_toko)
      );

    const isAdmin = isAdminEmail(req.authUser!.email);
    let individualLeaderboard: IndividualLeaderboardItem[] = [];

    if (db.config.show_individual_leaderboard || isAdmin) {
      individualLeaderboard = db.users
        .map((u) => {
          const userDone = db.sesi.filter(
            (s) => s.email.toLowerCase() === u.email.toLowerCase() && Boolean(s.selesai)
          );
          const avg =
            userDone.length > 0
              ? Math.round(userDone.reduce((acc, s) => acc + s.skor, 0) / userDone.length)
              : 0;
          return {
            email: u.email,
            nama: u.nama,
            nama_toko: storeMap.get(u.toko) || u.toko,
            total_poin: u.total_poin || 0,
            streak: u.streak || 0,
            rata_rata_skor: avg,
          };
        })
        .sort((a, b) => b.total_poin - a.total_poin || b.streak - a.streak);
    }

    res.json({
      periode: activePeriod,
      show_individual: db.config.show_individual_leaderboard,
      store_leaderboard: storeLeaderboard,
      individual_leaderboard: individualLeaderboard,
    });
  });

  // ============== ADMIN ENDPOINTS ==============

  app.get('/api/admin/summary', requireAuth, requireAdmin, (req, res) => {
    const db = readDb();
    const periodId = typeof req.query.periode === 'string' ? req.query.periode : undefined;
    res.json(buildAdminSummary(db, periodId));
  });

  app.post('/api/admin/config', requireAuth, requireAdmin, async (req, res) => {
    try {
      const updated = await withDbLock((db) => {
        if (typeof req.body?.folder_drive_id === 'string') {
          db.config.folder_drive_id = extractDriveFolderId(req.body.folder_drive_id);
        }
        if (typeof req.body?.jumlah_soal === 'number' && req.body.jumlah_soal >= 1) {
          db.config.jumlah_soal = Math.min(20, Math.round(req.body.jumlah_soal));
        }
        if (typeof req.body?.durasi_periode === 'number' && req.body.durasi_periode >= 1) {
          db.config.durasi_periode = Math.round(req.body.durasi_periode);
        }
        if (typeof req.body?.allowed_domains === 'string') {
          db.config.allowed_domains = req.body.allowed_domains.trim();
        }
        if (typeof req.body?.show_individual_leaderboard === 'boolean') {
          db.config.show_individual_leaderboard = req.body.show_individual_leaderboard;
        }
        return db.config;
      });
      res.json({ config: updated });
    } catch (err) {
      res.status(400).json({ error: err instanceof Error ? err.message : 'Gagal menyimpan konfigurasi.' });
    }
  });

  app.post('/api/admin/stores', requireAuth, requireAdmin, async (req, res) => {
    try {
      const kode_toko = String(req.body?.kode_toko || '').trim().toUpperCase();
      const nama_toko = String(req.body?.nama_toko || '').trim();
      const area = String(req.body?.area || '').trim();
      if (!kode_toko || !nama_toko || !area) {
        res.status(400).json({ error: 'Kode toko, nama toko, dan area wajib diisi.' });
        return;
      }

      const stores = await withDbLock((db) => {
        const existing = db.master_toko.find((s) => s.kode_toko === kode_toko);
        if (existing) {
          existing.nama_toko = nama_toko;
          existing.area = area;
        } else {
          db.master_toko.push({ kode_toko, nama_toko, area });
        }
        return db.master_toko;
      });
      res.json({ stores });
    } catch (err) {
      res.status(400).json({ error: err instanceof Error ? err.message : 'Gagal menyimpan toko.' });
    }
  });

  app.put('/api/admin/users/:email', requireAuth, requireAdmin, async (req, res) => {
    try {
      const targetEmail = decodeURIComponent(req.params.email).toLowerCase().trim();
      const updatedUser = await withDbLock((db) => {
        const user = db.users.find((u) => u.email.toLowerCase() === targetEmail);
        if (!user) throw new Error('Pengguna tidak ditemukan.');

        if (typeof req.body?.nama === 'string' && req.body.nama.trim()) {
          user.nama = req.body.nama.trim();
        }
        if (typeof req.body?.toko === 'string' && req.body.toko.trim()) {
          const valid = db.master_toko.find((s) => s.kode_toko === req.body.toko.trim());
          if (!valid) throw new Error('Kode toko tidak ditemukan di Master Toko.');
          user.toko = valid.kode_toko;
        }
        return enrichUser(user, getStoreNameMap(db));
      });
      res.json({ user: updatedUser });
    } catch (err) {
      res.status(400).json({ error: err instanceof Error ? err.message : 'Gagal memperbarui user.' });
    }
  });

  app.post('/api/admin/periods', requireAuth, requireAdmin, async (req, res) => {
    try {
      const id_periode = String(req.body?.id_periode || '').trim();
      const judul = String(req.body?.judul || '').trim();
      const tanggal_buka = String(req.body?.tanggal_buka || '').trim();
      const tanggal_tutup = String(req.body?.tanggal_tutup || '').trim();
      const status = (req.body?.status as Periode['status']) || 'draft';

      if (!judul || !tanggal_buka || !tanggal_tutup) {
        res.status(400).json({ error: 'Judul, tanggal buka, dan tanggal tutup periode wajib diisi.' });
        return;
      }

      const period = await withDbLock((db) => {
        const finalId =
          id_periode || `P-${tanggal_buka.slice(0, 7).replace('-', '')}-${Date.now().toString(36).slice(-3).toUpperCase()}`;

        if (status === 'aktif') {
          for (const p of db.periode) {
            if (p.id_periode !== finalId && p.status === 'aktif') {
              p.status = 'tutup';
            }
          }
        }

        const existing = db.periode.find((p) => p.id_periode === finalId);
        if (existing) {
          existing.judul = judul;
          existing.tanggal_buka = tanggal_buka;
          existing.tanggal_tutup = tanggal_tutup;
          existing.status = status;
          return existing;
        } else {
          const created: Periode = {
            id_periode: finalId,
            judul,
            tanggal_buka,
            tanggal_tutup,
            status,
          };
          db.periode.unshift(created);
          return created;
        }
      });

      res.json({ periode: period });
    } catch (err) {
      res.status(400).json({ error: err instanceof Error ? err.message : 'Gagal menyimpan periode.' });
    }
  });

  // Sync materials from Google Drive folder using OAuth access token + Gemini multimodal extraction
  app.post('/api/admin/drive-sync', requireAuth, requireAdmin, async (req, res) => {
    try {
      const accessToken = String(req.headers['x-google-access-token'] || '').trim();
      if (!accessToken) {
        res.status(401).json({
          error:
            'Token akses Google Drive tidak tersedia. Klik "Hubungkan Google Drive" atau login ulang dengan Google.',
        });
        return;
      }

      const dbBefore = readDb();
      const rawFolder = String(req.body?.folder_drive_id || dbBefore.config.folder_drive_id || '').trim();
      const folderId = extractDriveFolderId(rawFolder);
      if (!folderId) {
        res.status(400).json({ error: 'Masukkan ID atau URL folder Google Drive terlebih dahulu.' });
        return;
      }

      const q = encodeURIComponent(`'${folderId}' in parents and trashed = false`);
      const listUrl = `https://www.googleapis.com/drive/v3/files?q=${q}&fields=files(id,name,mimeType,modifiedTime)&pageSize=30`;
      const listRes = await fetch(listUrl, {
        headers: { Authorization: `Bearer ${accessToken}` },
      });

      if (!listRes.ok) {
        const errBody = await listRes.text();
        res.status(listRes.status).json({
          error: `Gagal membaca folder Google Drive (${listRes.status}). Pastikan folder dapat diakses akun Google Anda. Detail: ${errBody.slice(0, 180)}`,
        });
        return;
      }

      const listData = (await listRes.json()) as {
        files?: Array<{ id: string; name: string; mimeType: string; modifiedTime?: string }>;
      };
      const files = (listData.files || []).filter(
        (f) => f.mimeType !== 'application/vnd.google-apps.folder'
      );

      if (files.length === 0) {
        res.status(400).json({
          error: 'Folder Google Drive tersebut kosong atau tidak berisi file materi yang didukung.',
        });
        return;
      }

      const syncedItems: MateriItem[] = [];
      for (const file of files.slice(0, 15)) {
        try {
          let extracted;
          if (
            file.mimeType === 'application/vnd.google-apps.document' ||
            file.mimeType === 'application/vnd.google-apps.presentation'
          ) {
            const exportRes = await fetch(
              `https://www.googleapis.com/drive/v3/files/${file.id}/export?mimeType=text/plain`,
              { headers: { Authorization: `Bearer ${accessToken}` } }
            );
            const textContent = exportRes.ok ? await exportRes.text() : '';
            if (!textContent.trim()) continue;
            extracted = await extractMaterialWithGemini({
              fileName: file.name,
              mimeType: 'text/plain',
              textContent,
            });
          } else if (
            file.mimeType === 'application/pdf' ||
            file.mimeType.startsWith('image/') ||
            file.mimeType.startsWith('text/')
          ) {
            const mediaRes = await fetch(
              `https://www.googleapis.com/drive/v3/files/${file.id}?alt=media`,
              { headers: { Authorization: `Bearer ${accessToken}` } }
            );
            if (!mediaRes.ok) continue;
            const buf = Buffer.from(await mediaRes.arrayBuffer());
            if (buf.byteLength > 8 * 1024 * 1024) continue;

            if (file.mimeType.startsWith('text/')) {
              extracted = await extractMaterialWithGemini({
                fileName: file.name,
                mimeType: file.mimeType,
                textContent: buf.toString('utf8'),
              });
            } else {
              extracted = await extractMaterialWithGemini({
                fileName: file.name,
                mimeType: file.mimeType,
                base64Data: buf.toString('base64'),
              });
            }
          } else {
            continue;
          }

          syncedItems.push({
            file_id: file.id,
            judul: extracted.judul,
            topik: extracted.topik,
            ringkasan: extracted.ringkasan,
            konten_teks: extracted.konten_teks,
            sumber: 'drive' as const,
            terakhir_diubah: file.modifiedTime || new Date().toISOString(),
            mime_type: file.mimeType,
          });
        } catch (fileErr) {
          console.error(`Gagal mengekstrak file Drive ${file.name}:`, fileErr);
        }
      }

      const updatedMateri = await withDbLock((db) => {
        db.config.folder_drive_id = folderId;
        db.config.last_sync_at = new Date().toISOString();

        for (const item of syncedItems) {
          const idx = db.materi_index.findIndex((m) => m.file_id === item.file_id);
          if (idx >= 0) {
            db.materi_index[idx] = item;
          } else {
            db.materi_index.unshift(item);
          }
        }
        return db.materi_index;
      });

      res.json({
        synced_count: syncedItems.length,
        materi: updatedMateri,
        last_sync_at: new Date().toISOString(),
      });
    } catch (err) {
      res.status(500).json({
        error: err instanceof Error ? err.message : 'Gagal melakukan sinkronisasi Google Drive.',
      });
    }
  });

  // Upload local PDF/Image/Text or add manual VM material & extract with Gemini
  app.post('/api/admin/materials/upload', requireAuth, requireAdmin, async (req, res) => {
    try {
      const fileName = String(req.body?.fileName || 'Materi_VM').trim();
      const mimeType = String(req.body?.mimeType || 'text/plain').trim();
      const base64Data = typeof req.body?.base64Data === 'string' ? req.body.base64Data : undefined;
      const textContent = typeof req.body?.textContent === 'string' ? req.body.textContent : undefined;

      if (!base64Data && (!textContent || !textContent.trim())) {
        res.status(400).json({ error: 'Unggah file (PDF/gambar/teks) atau isi konten materi terlebih dahulu.' });
        return;
      }

      const extracted = await extractMaterialWithGemini({
        fileName,
        mimeType,
        base64Data,
        textContent,
      });

      const newItem = {
        file_id: `VM-UP-${Date.now().toString(36).toUpperCase()}`,
        judul: extracted.judul,
        topik: extracted.topik,
        ringkasan: extracted.ringkasan,
        konten_teks: extracted.konten_teks,
        sumber: 'upload' as const,
        terakhir_diubah: new Date().toISOString(),
        mime_type: mimeType,
      };

      const materi = await withDbLock((db) => {
        db.materi_index.unshift(newItem);
        db.config.last_sync_at = new Date().toISOString();
        return db.materi_index;
      });

      res.json({ item: newItem, materi });
    } catch (err) {
      res.status(500).json({
        error: err instanceof Error ? err.message : 'Gagal memproses materi menggunakan Gemini AI.',
      });
    }
  });

  app.delete('/api/admin/materials/:fileId', requireAuth, requireAdmin, async (req, res) => {
    const fileId = req.params.fileId;
    const materi = await withDbLock((db) => {
      db.materi_index = db.materi_index.filter((m) => m.file_id !== fileId);
      return db.materi_index;
    });
    res.json({ materi });
  });

  // Generate Bank_Soal with Gemini AI (FR-8..FR-13)
  app.post('/api/admin/generate-bank', requireAuth, requireAdmin, async (req, res) => {
    try {
      const idPeriode = String(req.body?.id_periode || '').trim();
      const count = Math.min(40, Math.max(5, Number(req.body?.count || 15)));
      const replaceExisting = Boolean(req.body?.replace_existing);

      const dbSnapshot = readDb();
      const periode =
        (idPeriode && dbSnapshot.periode.find((p) => p.id_periode === idPeriode)) ||
        dbSnapshot.periode.find((p) => p.status === 'aktif');
      if (!periode) {
        res.status(400).json({ error: 'Periode target tidak ditemukan.' });
        return;
      }

      const { excludedPrompts } = getPreviousPeriodExcludedData(dbSnapshot, periode.id_periode);
      const generated = await generateQuestionsWithGemini({
        materials: dbSnapshot.materi_index,
        periodId: periode.id_periode,
        count,
        excludedPrompts: Array.from(excludedPrompts),
      });

      const updatedBank = await withDbLock((db) => {
        if (replaceExisting) {
          db.bank_soal = db.bank_soal.filter((q) => q.id_periode !== periode.id_periode);
        }
        db.bank_soal.unshift(...generated);
        return db.bank_soal.filter((q) => q.id_periode === periode.id_periode);
      });

      res.json({
        generated_count: generated.length,
        bank_soal: updatedBank,
      });
    } catch (err) {
      res.status(500).json({
        error: err instanceof Error ? err.message : 'Gagal generate bank soal via Gemini AI.',
      });
    }
  });

  app.patch('/api/admin/questions/:idSoal', requireAuth, requireAdmin, async (req, res) => {
    try {
      const idSoal = req.params.idSoal;
      const updated = await withDbLock((db) => {
        const soal = db.bank_soal.find((q) => q.id_soal === idSoal);
        if (!soal) throw new Error('Soal tidak ditemukan.');
        if (typeof req.body?.aktif === 'boolean') {
          soal.aktif = req.body.aktif;
        }
        if (typeof req.body?.pertanyaan === 'string' && req.body.pertanyaan.trim()) {
          soal.pertanyaan = req.body.pertanyaan.trim();
        }
        if (typeof req.body?.pembahasan === 'string' && req.body.pembahasan.trim()) {
          soal.pembahasan = req.body.pembahasan.trim();
        }
        return soal;
      });
      res.json({ question: updated });
    } catch (err) {
      res.status(400).json({ error: err instanceof Error ? err.message : 'Gagal memperbarui soal.' });
    }
  });

  app.delete('/api/admin/questions/:idSoal', requireAuth, requireAdmin, async (req, res) => {
    const idSoal = req.params.idSoal;
    await withDbLock((db) => {
      db.bank_soal = db.bank_soal.filter((q) => q.id_soal !== idSoal);
    });
    res.json({ ok: true });
  });

  // Export CSV (FR-29)
  app.get('/api/admin/export-csv', requireAuth, requireAdmin, (req, res) => {
    const db = readDb();
    const periodId = typeof req.query.periode === 'string' ? req.query.periode : undefined;
    const summary = buildAdminSummary(db, periodId);

    const lines: string[] = [];
    lines.push('REKAP PER TOKO');
    lines.push('Kode Toko,Nama Toko,Area,Peserta Terdaftar,Peserta Selesai,Completion Rate (%),Rata-rata Skor');
    for (const row of summary.store_recap) {
      lines.push(
        `"${row.kode_toko}","${row.nama_toko}","${row.area}",${row.peserta_terdaftar},${row.peserta_selesai},${row.completion_rate},${row.rata_rata_skor}`
      );
    }

    lines.push('');
    lines.push('REKAP PESERTA');
    lines.push('Email,Nama,Toko,Total Poin,Streak,Status Periode');
    const pendingSet = new Set(summary.pending_users.map((p) => p.email.toLowerCase()));
    for (const u of summary.users) {
      const status = pendingSet.has(u.email.toLowerCase()) ? 'Belum Selesai' : 'Selesai';
      lines.push(
        `"${u.email}","${u.nama}","${u.nama_toko || u.toko}",${u.total_poin},${u.streak},"${status}"`
      );
    }

    res.setHeader('Content-Type', 'text/csv; charset=utf-8');
    res.setHeader(
      'Content-Disposition',
      `attachment; filename="rekap-kuis-vm-${summary.periode_aktif?.id_periode || 'all'}.csv"`
    );
    res.send('\uFEFF' + lines.join('\n'));
  });

  // Export directly to a real Google Sheets spreadsheet via Google Sheets API (FR-29)
  app.post('/api/admin/export-sheets', requireAuth, requireAdmin, async (req, res) => {
    try {
      const accessToken = String(req.headers['x-google-access-token'] || '').trim();
      if (!accessToken) {
        res.status(401).json({
          error:
            'Token akses Google Sheets belum aktif. Klik "Hubungkan Google Sheets" atau masuk ulang dengan Google.',
        });
        return;
      }

      const db = readDb();
      const periodId = typeof req.body?.id_periode === 'string' ? req.body.id_periode : undefined;
      const summary = buildAdminSummary(db, periodId);
      const title = `Rekap Kuis VM - ${summary.periode_aktif?.judul || 'Semua Periode'}`;

      const createRes = await fetch('https://sheets.googleapis.com/v4/spreadsheets', {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${accessToken}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          properties: { title },
          sheets: [
            { properties: { title: 'Rekap_Toko' } },
            { properties: { title: 'Rekap_Peserta' } },
            { properties: { title: 'Belum_Mengerjakan' } },
          ],
        }),
      });

      if (!createRes.ok) {
        const txt = await createRes.text();
        res.status(createRes.status).json({
          error: `Gagal membuat spreadsheet di Google Sheets (${createRes.status}). Detail: ${txt.slice(0, 180)}`,
        });
        return;
      }

      const created = (await createRes.json()) as {
        spreadsheetId: string;
        spreadsheetUrl: string;
      };

      const pendingSet = new Set(summary.pending_users.map((p) => p.email.toLowerCase()));
      const tokoValues = [
        ['Kode Toko', 'Nama Toko', 'Area', 'Terdaftar', 'Selesai', 'Completion (%)', 'Rata-rata Skor'],
        ...summary.store_recap.map((r) => [
          r.kode_toko,
          r.nama_toko,
          r.area,
          r.peserta_terdaftar,
          r.peserta_selesai,
          r.completion_rate,
          r.rata_rata_skor,
        ]),
      ];

      const pesertaValues = [
        ['Email', 'Nama', 'Toko', 'Total Poin', 'Streak', 'Status Periode'],
        ...summary.users.map((u) => [
          u.email,
          u.nama,
          u.nama_toko || u.toko,
          u.total_poin,
          u.streak,
          pendingSet.has(u.email.toLowerCase()) ? 'Belum Selesai' : 'Selesai',
        ]),
      ];

      const pendingValues = [
        ['Email', 'Nama', 'Kode Toko', 'Nama Toko'],
        ...summary.pending_users.map((p) => [p.email, p.nama, p.kode_toko, p.nama_toko]),
      ];

      const batchRes = await fetch(
        `https://sheets.googleapis.com/v4/spreadsheets/${created.spreadsheetId}/values:batchUpdate`,
        {
          method: 'POST',
          headers: {
            Authorization: `Bearer ${accessToken}`,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            valueInputOption: 'USER_ENTERED',
            data: [
              { range: 'Rekap_Toko!A1', values: tokoValues },
              { range: 'Rekap_Peserta!A1', values: pesertaValues },
              { range: 'Belum_Mengerjakan!A1', values: pendingValues },
            ],
          }),
        }
      );

      if (!batchRes.ok) {
        const txt = await batchRes.text();
        res.status(batchRes.status).json({
          error: `Spreadsheet dibuat tetapi gagal mengisi baris data: ${txt.slice(0, 180)}`,
        });
        return;
      }

      res.json({
        spreadsheetId: created.spreadsheetId,
        spreadsheetUrl: created.spreadsheetUrl,
      });
    } catch (err) {
      res.status(500).json({
        error: err instanceof Error ? err.message : 'Gagal mengekspor ke Google Sheets.',
      });
    }
  });

  app.get('/api/admin/apps-script', requireAuth, requireAdmin, (_req, res) => {
    res.setHeader('Content-Type', 'text/plain; charset=utf-8');
    res.setHeader('Content-Disposition', 'attachment; filename="Code.gs"');
    res.send(generateAppsScriptTemplate());
  });

  const isProd = process.env.NODE_ENV === 'production' && fs.existsSync(path.resolve(process.cwd(), 'dist/index.html'));
  if (isProd) {
    const distPath = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distPath));
    app.get('/{*splat}', (_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  } else {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  }

  const PORT = Number(process.env.PORT || 3000);
  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Kuis VM server running on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
