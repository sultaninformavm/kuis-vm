import { GoogleGenAI, Type } from '@google/genai';
import type { BankSoalItem, MateriItem, QuestionType } from '../src/types/vm.ts';

function getGeminiClient(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    throw new Error('GEMINI_API_KEY belum tersedia di lingkungan server.');
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

export interface ExtractedMaterialResult {
  judul: string;
  topik: string;
  ringkasan: string;
  konten_teks: string;
}

export async function extractMaterialWithGemini(params: {
  fileName: string;
  mimeType: string;
  base64Data?: string;
  textContent?: string;
}): Promise<ExtractedMaterialResult> {
  const ai = getGeminiClient();

  const parts: Array<{ text: string } | { inlineData: { mimeType: string; data: string } }> = [];
  if (params.base64Data && params.mimeType) {
    parts.push({
      inlineData: {
        mimeType: params.mimeType,
        data: params.base64Data,
      },
    });
  }

  const instruction = [
    `Analisis materi pelatihan Visual Merchandising (retail furniture & home décor) dari file "${params.fileName}".`,
    params.textContent ? `Isi teks dokumen:\n${params.textContent.slice(0, 28000)}` : '',
    'Keluarkan JSON dengan field:',
    '- judul: Judul materi yang ringkas dan jelas dalam Bahasa Indonesia',
    '- topik: Salah satu kategori seperti "Display & Tata Letak", "Pencahayaan", "Signage & Price Tag", "Aksesoris & Styling", atau kategori VM lain yang tepat',
    '- ringkasan: Ringkasan padat 1-2 kalimat poin utama standar VM',
    '- konten_teks: Ekstraksi lengkap aturan, ukuran, jarak, warna, dan standar teknis yang ada di materi (Bahasa Indonesia).',
  ]
    .filter(Boolean)
    .join('\n\n');

  parts.push({ text: instruction });

  const response = await ai.models.generateContent({
    model: 'gemini-4-hydrogen',
    contents: { parts },
    config: {
      responseMimeType: 'application/json',
      responseSchema: {
        type: Type.OBJECT,
        properties: {
          judul: { type: Type.STRING },
          topik: { type: Type.STRING },
          ringkasan: { type: Type.STRING },
          konten_teks: { type: Type.STRING },
        },
        required: ['judul', 'topik', 'ringkasan', 'konten_teks'],
      },
    },
  });

  const rawText = (response.text ?? '{}').trim();
  const parsed = JSON.parse(rawText) as ExtractedMaterialResult;
  return {
    judul: parsed.judul || params.fileName,
    topik: parsed.topik || 'Standar VM Umum',
    ringkasan: parsed.ringkasan || 'Ringkasan materi VM.',
    konten_teks: parsed.konten_teks || params.textContent || '',
  };
}

interface RawGeneratedQuestion {
  tipe: QuestionType;
  pertanyaan: string;
  opsi: string[];
  kunci: string;
  pembahasan: string;
  topik: string;
  file_id: string;
}

export async function generateQuestionsWithGemini(params: {
  materials: MateriItem[];
  periodId: string;
  count: number;
  excludedPrompts: string[];
}): Promise<BankSoalItem[]> {
  if (params.materials.length === 0) {
    throw new Error('Tidak ada materi di Materi_Index. Sync atau unggah materi VM terlebih dahulu.');
  }

  const ai = getGeminiClient();
  const validMaterialIds = new Set(params.materials.map((m) => m.file_id));
  const materialTopicsById = new Map(params.materials.map((m) => [m.file_id, m.topik]));

  const materialContext = params.materials
    .map(
      (m) =>
        `[FILE_ID: ${m.file_id}] | Judul: ${m.judul} | Topik: ${m.topik}\nIsi:\n${m.konten_teks.slice(0, 6000)}`
    )
    .join('\n\n---\n\n');

  const excludedSection =
    params.excludedPrompts.length > 0
      ? `\nHindari membuat pertanyaan yang sama atau mirip dengan soal dari 2 periode terakhir berikut:\n- ${params.excludedPrompts.slice(0, 40).join('\n- ')}`
      : '';

  const prompt = `Kamu adalah pembuat soal pelatihan Visual Merchandising untuk retail furniture & home décor.
Berdasarkan HANYA materi berikut, buat ${params.count} soal Bahasa Indonesia.
Variasikan tipe soal:
1. "pilihan_ganda": tepat 4 opsi jawaban unik, kunci adalah salah satu teks opsi yang tepat sama persis.
2. "benar_salah": opsi wajib ["Benar", "Salah"], kunci wajib "Benar" atau "Salah".
3. "urutkan": 3 atau 4 langkah/urutan dalam array opsi (dalam urutan acak atau langkah), dan kunci adalah gabungan langkah urutan yang BENAR dipisahkan tanda "|" (contoh: "Langkah 1|Langkah 2|Langkah 3").

Aturan wajib:
- Tingkat mudah-sedang, fokus pada penerapan nyata di toko (display, tata letak, standar jarak, pencahayaan, price tag, aksesoris).
- Jangan membuat soal atau angka di luar materi yang diberikan (anti-halusinasi).
- Setiap soal WAJIB menyertakan file_id rujukan yang persis cocok dengan salah satu FILE_ID dari materi di bawah.
- Pembahasan singkat 1-2 kalimat yang mengutip aturan dari materi.
- Keluarkan JSON array valid saja.${excludedSection}

MATERI VM RESMI:
${materialContext}`;

  let lastError: unknown = null;
  for (let attempt = 1; attempt <= 3; attempt++) {
    try {
      const response = await ai.models.generateContent({
        model: 'gemini-4-hydrogen',
        contents: prompt,
        config: {
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.ARRAY,
            items: {
              type: Type.OBJECT,
              properties: {
                tipe: { type: Type.STRING },
                pertanyaan: { type: Type.STRING },
                opsi: {
                  type: Type.ARRAY,
                  items: { type: Type.STRING },
                },
                kunci: { type: Type.STRING },
                pembahasan: { type: Type.STRING },
                topik: { type: Type.STRING },
                file_id: { type: Type.STRING },
              },
              required: ['tipe', 'pertanyaan', 'opsi', 'kunci', 'pembahasan', 'topik', 'file_id'],
            },
          },
        },
      });

      const rawText = (response.text ?? '[]').trim();
      const parsed = JSON.parse(rawText) as RawGeneratedQuestion[];
      if (!Array.isArray(parsed)) {
        throw new Error('Output Gemini bukan array JSON.');
      }

      const seenPrompts = new Set(params.excludedPrompts.map((p) => p.toLowerCase().trim()));
      const validated: BankSoalItem[] = [];

      parsed.forEach((item, idx) => {
        if (!item || typeof item.pertanyaan !== 'string' || !Array.isArray(item.opsi)) return;
        const promptNorm = item.pertanyaan.toLowerCase().trim();
        if (!promptNorm || seenPrompts.has(promptNorm)) return;
        if (!validMaterialIds.has(item.file_id)) return;

        const tipe: QuestionType =
          item.tipe === 'benar_salah' || item.tipe === 'urutkan' ? item.tipe : 'pilihan_ganda';

        let cleanOpsi = item.opsi.map((o) => String(o).trim()).filter(Boolean);
        let cleanKunci = String(item.kunci ?? '').trim();

        if (tipe === 'benar_salah') {
          cleanOpsi = ['Benar', 'Salah'];
          if (cleanKunci !== 'Benar' && cleanKunci !== 'Salah') {
            cleanKunci = cleanKunci.toLowerCase().includes('benar') ? 'Benar' : 'Salah';
          }
        } else if (tipe === 'pilihan_ganda') {
          cleanOpsi = Array.from(new Set(cleanOpsi));
          if (cleanOpsi.length < 4 || !cleanOpsi.includes(cleanKunci)) return;
          cleanOpsi = cleanOpsi.slice(0, 4);
          if (!cleanOpsi.includes(cleanKunci)) return;
        } else if (tipe === 'urutkan') {
          cleanOpsi = Array.from(new Set(cleanOpsi));
          const keyParts = cleanKunci.split('|').map((s) => s.trim()).filter(Boolean);
          if (cleanOpsi.length < 3 || keyParts.length !== cleanOpsi.length) return;
          const opsiSet = new Set(cleanOpsi);
          if (!keyParts.every((p) => opsiSet.has(p))) return;
        }

        seenPrompts.add(promptNorm);
        validated.push({
          id_soal: `S-${params.periodId}-${Date.now().toString(36)}-${idx + 1}`,
          id_periode: params.periodId,
          tipe,
          pertanyaan: item.pertanyaan.trim(),
          opsi: cleanOpsi,
          kunci: cleanKunci,
          pembahasan: item.pembahasan.trim(),
          topik: item.topik?.trim() || materialTopicsById.get(item.file_id) || 'Standar VM',
          file_id: item.file_id,
          aktif: true,
          dilaporkan_count: 0,
        });
      });

      if (validated.length === 0) {
        throw new Error('Tidak ada soal valid yang lolos validasi skema dan rujukan materi.');
      }

      return validated;
    } catch (err) {
      lastError = err;
    }
  }

  throw lastError instanceof Error
    ? lastError
    : new Error('Gagal menghasilkan soal valid setelah 3 kali percobaan.');
}
