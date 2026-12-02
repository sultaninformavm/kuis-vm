import type {
  BankSoalItem,
  ClientSoalItem,
  MateriItem,
  Periode,
  SesiRecord,
} from '../src/types/vm.ts';

function hashStringFNV1a(str: string): number {
  let hash = 2166136261;
  for (let i = 0; i < str.length; i++) {
    hash ^= str.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return hash >>> 0;
}

function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function seededShuffle<T>(arr: T[], rand: () => number): T[] {
  const copy = [...arr];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

export function selectSessionQuestions(params: {
  periodId: string;
  email: string;
  bankSoal: BankSoalItem[];
  count: number;
  excludedQuestionIds: Set<string>;
  excludedPrompts: Set<string>;
}): { daftar_id_soal: string[]; opsi_teracak: Record<string, string[]> } {
  const seed = hashStringFNV1a(`${params.periodId}:${params.email.toLowerCase().trim()}`);
  const rand = mulberry32(seed);

  let eligible = params.bankSoal.filter(
    (q) =>
      q.id_periode === params.periodId &&
      q.aktif &&
      !params.excludedQuestionIds.has(q.id_soal) &&
      !params.excludedPrompts.has(q.pertanyaan.toLowerCase().trim())
  );

  // Fallback if period bank only has questions matching exclusions
  if (eligible.length < params.count) {
    eligible = params.bankSoal.filter((q) => q.id_periode === params.periodId && q.aktif);
  }

  const shuffledPool = seededShuffle(eligible, rand);
  const selected: BankSoalItem[] = [];
  const topicCounts: Record<string, number> = {};

  // Pass 1: enforce max 2 questions per topic (FR-16)
  for (const q of shuffledPool) {
    if (selected.length >= params.count) break;
    const tCount = topicCounts[q.topik] || 0;
    if (tCount < 2) {
      selected.push(q);
      topicCounts[q.topik] = tCount + 1;
    }
  }

  // Pass 2: fill remainder if total pool topics are limited
  if (selected.length < params.count) {
    const chosenIds = new Set(selected.map((s) => s.id_soal));
    for (const q of shuffledPool) {
      if (selected.length >= params.count) break;
      if (!chosenIds.has(q.id_soal)) {
        selected.push(q);
      }
    }
  }

  const finalOrder = seededShuffle(selected, rand);
  const opsi_teracak: Record<string, string[]> = {};

  for (const q of finalOrder) {
    if (q.tipe === 'benar_salah') {
      opsi_teracak[q.id_soal] = ['Benar', 'Salah'];
    } else {
      opsi_teracak[q.id_soal] = seededShuffle(q.opsi, rand);
    }
  }

  return {
    daftar_id_soal: finalOrder.map((q) => q.id_soal),
    opsi_teracak,
  };
}

export function toClientQuestions(
  sesi: SesiRecord,
  bankSoal: BankSoalItem[],
  materiIndex: MateriItem[]
): ClientSoalItem[] {
  const soalMap = new Map(bankSoal.map((s) => [s.id_soal, s]));
  const materiMap = new Map(materiIndex.map((m) => [m.file_id, m]));
  const result: ClientSoalItem[] = [];

  for (const id of sesi.daftar_id_soal) {
    const soal = soalMap.get(id);
    if (!soal) continue;
    const mat = materiMap.get(soal.file_id);
    result.push({
      id_soal: soal.id_soal,
      tipe: soal.tipe,
      pertanyaan: soal.pertanyaan,
      opsi: sesi.opsi_teracak[soal.id_soal] || soal.opsi,
      topik: soal.topik,
      file_id: soal.file_id,
      rujukan_judul: mat?.judul || soal.file_id,
      rujukan_ringkasan: mat?.ringkasan,
    });
  }
  return result;
}

export function isPeriodLocked(periode: Periode | null): { locked: boolean; reason?: string } {
  if (!periode) {
    return { locked: true, reason: 'Belum ada periode kuis yang dibuka saat ini.' };
  }
  if (periode.status === 'tutup') {
    return { locked: true, reason: 'Periode kuis ini sudah ditutup oleh admin.' };
  }
  if (periode.status === 'draft') {
    return { locked: true, reason: 'Periode kuis masih dalam tahap persiapan admin.' };
  }
  const todayStr = new Date().toISOString().slice(0, 10);
  if (todayStr < periode.tanggal_buka) {
    return { locked: true, reason: `Periode dibuka mulai ${periode.tanggal_buka}.` };
  }
  if (todayStr > periode.tanggal_tutup) {
    return { locked: true, reason: `Periode telah berakhir pada ${periode.tanggal_tutup}.` };
  }
  return { locked: false };
}
