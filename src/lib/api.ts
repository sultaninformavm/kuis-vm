import type {
  ActivePeriodResponse,
  AdminSummaryResponse,
  AppConfig,
  BankSoalItem,
  HistoryItem,
  IndividualLeaderboardItem,
  MasterToko,
  MateriItem,
  Periode,
  ResultResponse,
  StartSessionResponse,
  StoreLeaderboardItem,
  SubmitAnswerResponse,
  UserProfile,
} from '../types/vm';
import { getCachedWorkspaceAccessToken, getFreshIdToken } from './firebaseAuth';

declare global {
  interface Window {
    google?: {
      script?: {
        run?: {
          withSuccessHandler: (cb: (res: unknown) => void) => {
            withFailureHandler: (errCb: (err: Error) => void) => Record<string, (...args: unknown[]) => void>;
          };
        };
      };
    };
  }
}

async function apiFetch<T>(
  path: string,
  options: RequestInit = {},
  includeWorkspaceToken = false
): Promise<T> {
  const idToken = await getFreshIdToken();
  if (!idToken) {
    throw new Error('Sesi Google belum aktif. Silakan masuk terlebih dahulu.');
  }

  const headers = new Headers(options.headers || {});
  headers.set('Authorization', `Bearer ${idToken}`);
  if (options.body && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json');
  }
  if (includeWorkspaceToken) {
    const accessToken = getCachedWorkspaceAccessToken();
    if (accessToken) {
      headers.set('X-Google-Access-Token', accessToken);
    }
  }

  const res = await fetch(path, {
    ...options,
    headers,
  });

  const contentType = res.headers.get('content-type') || '';
  if (contentType.includes('application/json')) {
    const data = await res.json();
    if (!res.ok) {
      throw new Error((data as { error?: string }).error || `Permintaan gagal (${res.status}).`);
    }
    return data as T;
  }

  if (!res.ok) {
    throw new Error(`Permintaan gagal (${res.status}).`);
  }
  return (await res.text()) as unknown as T;
}

export interface ProfilePayload {
  user: UserProfile | null;
  isAdmin: boolean;
  auth: {
    email: string;
    name: string;
    picture: string;
  };
  stores: MasterToko[];
}

export async function getProfile(): Promise<ProfilePayload> {
  return apiFetch<ProfilePayload>('/api/profile');
}

export async function saveProfile(nama: string, toko: string): Promise<{ user: UserProfile }> {
  return apiFetch<{ user: UserProfile }>('/api/profile', {
    method: 'POST',
    body: JSON.stringify({ nama, toko }),
  });
}

export async function getActivePeriod(periodeId?: string): Promise<ActivePeriodResponse> {
  const qs = periodeId ? `?periode=${encodeURIComponent(periodeId)}` : '';
  return apiFetch<ActivePeriodResponse>(`/api/active-period${qs}`);
}

export async function startSession(idPeriode?: string): Promise<StartSessionResponse> {
  return apiFetch<StartSessionResponse>('/api/session/start', {
    method: 'POST',
    body: JSON.stringify({ id_periode: idPeriode || '' }),
  });
}

export async function submitAnswer(
  idSesi: string,
  idSoal: string,
  jawaban: string
): Promise<SubmitAnswerResponse> {
  return apiFetch<SubmitAnswerResponse>('/api/session/answer', {
    method: 'POST',
    body: JSON.stringify({ id_sesi: idSesi, id_soal: idSoal, jawaban }),
  });
}

export async function reportQuestion(idSoal: string, alasan: string): Promise<{ ok: boolean }> {
  return apiFetch<{ ok: boolean }>('/api/question/report', {
    method: 'POST',
    body: JSON.stringify({ id_soal: idSoal, alasan }),
  });
}

export async function getResult(idPeriode?: string): Promise<ResultResponse> {
  const qs = idPeriode ? `?id_periode=${encodeURIComponent(idPeriode)}` : '';
  return apiFetch<ResultResponse>(`/api/result${qs}`);
}

export async function getHistory(): Promise<{ history: HistoryItem[] }> {
  return apiFetch<{ history: HistoryItem[] }>('/api/history');
}

export interface LeaderboardResponse {
  periode: Periode | null;
  show_individual: boolean;
  store_leaderboard: StoreLeaderboardItem[];
  individual_leaderboard: IndividualLeaderboardItem[];
}

export async function getLeaderboard(): Promise<LeaderboardResponse> {
  return apiFetch<LeaderboardResponse>('/api/leaderboard');
}

export async function getAdminSummary(periodeId?: string): Promise<AdminSummaryResponse> {
  const qs = periodeId ? `?periode=${encodeURIComponent(periodeId)}` : '';
  return apiFetch<AdminSummaryResponse>(`/api/admin/summary${qs}`);
}

export async function updateConfig(config: Partial<AppConfig>): Promise<{ config: AppConfig }> {
  return apiFetch<{ config: AppConfig }>('/api/admin/config', {
    method: 'POST',
    body: JSON.stringify(config),
  });
}

export async function saveStore(store: MasterToko): Promise<{ stores: MasterToko[] }> {
  return apiFetch<{ stores: MasterToko[] }>('/api/admin/stores', {
    method: 'POST',
    body: JSON.stringify(store),
  });
}

export async function updateUserAdmin(
  email: string,
  patch: Partial<Pick<UserProfile, 'nama' | 'toko'>>
): Promise<{ user: UserProfile }> {
  return apiFetch<{ user: UserProfile }>(`/api/admin/users/${encodeURIComponent(email)}`, {
    method: 'PUT',
    body: JSON.stringify(patch),
  });
}

export async function savePeriod(period: Partial<Periode>): Promise<{ periode: Periode }> {
  return apiFetch<{ periode: Periode }>('/api/admin/periods', {
    method: 'POST',
    body: JSON.stringify(period),
  });
}

export async function syncGoogleDrive(
  folderDriveId: string
): Promise<{ synced_count: number; materi: MateriItem[]; last_sync_at: string }> {
  return apiFetch<{ synced_count: number; materi: MateriItem[]; last_sync_at: string }>(
    '/api/admin/drive-sync',
    {
      method: 'POST',
      body: JSON.stringify({ folder_drive_id: folderDriveId }),
    },
    true
  );
}

export async function uploadMaterial(payload: {
  fileName: string;
  mimeType: string;
  base64Data?: string;
  textContent?: string;
}): Promise<{ item: MateriItem; materi: MateriItem[] }> {
  return apiFetch<{ item: MateriItem; materi: MateriItem[] }>('/api/admin/materials/upload', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export async function deleteMaterial(fileId: string): Promise<{ materi: MateriItem[] }> {
  return apiFetch<{ materi: MateriItem[] }>(`/api/admin/materials/${encodeURIComponent(fileId)}`, {
    method: 'DELETE',
  });
}

export async function generateBankSoal(params: {
  id_periode: string;
  count: number;
  replace_existing?: boolean;
}): Promise<{ generated_count: number; bank_soal: BankSoalItem[] }> {
  return apiFetch<{ generated_count: number; bank_soal: BankSoalItem[] }>(
    '/api/admin/generate-bank',
    {
      method: 'POST',
      body: JSON.stringify(params),
    }
  );
}

export async function updateQuestion(
  idSoal: string,
  patch: Partial<Pick<BankSoalItem, 'aktif' | 'pertanyaan' | 'pembahasan'>>
): Promise<{ question: BankSoalItem }> {
  return apiFetch<{ question: BankSoalItem }>(`/api/admin/questions/${encodeURIComponent(idSoal)}`, {
    method: 'PATCH',
    body: JSON.stringify(patch),
  });
}

export async function deleteQuestion(idSoal: string): Promise<{ ok: boolean }> {
  return apiFetch<{ ok: boolean }>(`/api/admin/questions/${encodeURIComponent(idSoal)}`, {
    method: 'DELETE',
  });
}

export async function exportCsvDownload(periodeId?: string): Promise<void> {
  const idToken = await getFreshIdToken();
  if (!idToken) throw new Error('Sesi login belum aktif.');
  const qs = periodeId ? `?periode=${encodeURIComponent(periodeId)}` : '';
  const res = await fetch(`/api/admin/export-csv${qs}`, {
    headers: { Authorization: `Bearer ${idToken}` },
  });
  if (!res.ok) throw new Error('Gagal mengunduh CSV.');
  const blob = await res.blob();
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `rekap-kuis-vm-${periodeId || 'aktif'}.csv`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}

export async function exportToGoogleSheets(
  idPeriode?: string
): Promise<{ spreadsheetId: string; spreadsheetUrl: string }> {
  return apiFetch<{ spreadsheetId: string; spreadsheetUrl: string }>(
    '/api/admin/export-sheets',
    {
      method: 'POST',
      body: JSON.stringify({ id_periode: idPeriode }),
    },
    true
  );
}

export async function downloadAppsScriptCode(): Promise<void> {
  const idToken = await getFreshIdToken();
  if (!idToken) throw new Error('Sesi login belum aktif.');
  const res = await fetch('/api/admin/apps-script', {
    headers: { Authorization: `Bearer ${idToken}` },
  });
  if (!res.ok) throw new Error('Gagal mengunduh Code.gs.');
  const text = await res.text();
  const blob = new Blob([text], { type: 'text/plain;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = 'Code.gs';
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}
