import { useCallback, useEffect, useState } from 'react';
import { ShieldAlert } from 'lucide-react';
import { AdminView } from './components/AdminView';
import { HistoryView } from './components/HistoryView';
import { HomeView } from './components/HomeView';
import { LeaderboardView } from './components/LeaderboardView';
import { LoginView } from './components/LoginView';
import { OnboardingView } from './components/OnboardingView';
import { QuizPlayer } from './components/QuizPlayer';
import { ResultView } from './components/ResultView';
import { TopNav, type AppTab } from './components/TopNav';
import {
  getActivePeriod,
  getAdminSummary,
  getHistory,
  getLeaderboard,
  getProfile,
  getResult,
  saveProfile,
  startSession,
  type LeaderboardResponse,
  type ProfilePayload,
} from './lib/api';
import { signInWithGoogle, signOutGoogle, subscribeAuthState } from './lib/firebaseAuth';
import type {
  ActivePeriodResponse,
  AdminSummaryResponse,
  HistoryItem,
  ResultResponse,
  StartSessionResponse,
} from './types/vm';

type ScreenState = 'app' | 'quiz' | 'result';

function isAdminUrlRequested(): boolean {
  const path = window.location.pathname.toLowerCase().replace(/\/+$/, '');
  const params = new URLSearchParams(window.location.search);
  const tabParam = (params.get('tab') || params.get('page') || '').toLowerCase();
  const hash = window.location.hash.toLowerCase();
  return path === '/admin' || tabParam === 'admin' || hash === '#admin';
}

export default function App() {
  const [authReady, setAuthReady] = useState(false);
  const [isSignedIn, setIsSignedIn] = useState(false);
  const [authBusy, setAuthBusy] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);

  const [profile, setProfile] = useState<ProfilePayload | null>(null);
  const [loadingProfile, setLoadingProfile] = useState(false);

  const [activeTab, setActiveTab] = useState<AppTab>(() =>
    isAdminUrlRequested() ? 'admin' : 'home'
  );
  const [screen, setScreen] = useState<ScreenState>('app');

  const [periodParam] = useState<string>(() => {
    const params = new URLSearchParams(window.location.search);
    return params.get('periode') || '';
  });

  const [periodData, setPeriodData] = useState<ActivePeriodResponse | null>(null);
  const [loadingHome, setLoadingHome] = useState(false);
  const [startingQuiz, setStartingQuiz] = useState(false);
  const [activeQuizSession, setActiveQuizSession] = useState<StartSessionResponse | null>(null);

  const [resultData, setResultData] = useState<ResultResponse | null>(null);
  const [historyData, setHistoryData] = useState<HistoryItem[]>([]);
  const [loadingHistory, setLoadingHistory] = useState(false);

  const [leaderboardData, setLeaderboardData] = useState<LeaderboardResponse | null>(null);
  const [loadingLeaderboard, setLoadingLeaderboard] = useState(false);

  const [adminSummary, setAdminSummary] = useState<AdminSummaryResponse | null>(null);
  const [loadingAdmin, setLoadingAdmin] = useState(false);
  const [adminPeriodId, setAdminPeriodId] = useState<string>('');

  const [appNotice, setAppNotice] = useState<string | null>(null);

  const loadUserWorkspace = useCallback(async () => {
    setLoadingProfile(true);
    setAuthError(null);
    try {
      const prof = await getProfile();
      setProfile(prof);
      if (prof.user) {
        setLoadingHome(true);
        const period = await getActivePeriod(periodParam || undefined);
        setPeriodData(period);
        setLoadingHome(false);
      }
    } catch (err) {
      setAuthError(err instanceof Error ? err.message : 'Gagal memuat profil pengguna.');
      setProfile(null);
    } finally {
      setLoadingProfile(false);
      setLoadingHome(false);
    }
  }, [periodParam]);

  useEffect(() => {
    const unsub = subscribeAuthState((fbUser) => {
      setAuthReady(true);
      if (fbUser) {
        setIsSignedIn(true);
        loadUserWorkspace();
      } else {
        setIsSignedIn(false);
        setProfile(null);
        setPeriodData(null);
        setActiveQuizSession(null);
        setResultData(null);
        setScreen('app');
      }
    });
    return () => unsub();
  }, [loadUserWorkspace]);

  const loadHistoryTab = useCallback(async () => {
    setLoadingHistory(true);
    try {
      const res = await getHistory();
      setHistoryData(res.history);
    } catch (err) {
      setAppNotice(err instanceof Error ? err.message : 'Gagal memuat riwayat.');
    } finally {
      setLoadingHistory(false);
    }
  }, []);

  const loadLeaderboardTab = useCallback(async () => {
    setLoadingLeaderboard(true);
    try {
      const res = await getLeaderboard();
      setLeaderboardData(res);
    } catch (err) {
      setAppNotice(err instanceof Error ? err.message : 'Gagal memuat peringkat.');
    } finally {
      setLoadingLeaderboard(false);
    }
  }, []);

  const loadAdminTab = useCallback(
    async (targetPeriod?: string) => {
      if (!profile?.isAdmin) return;
      setLoadingAdmin(true);
      try {
        const res = await getAdminSummary(targetPeriod ?? (adminPeriodId || undefined));
        setAdminSummary(res);
        if (!adminPeriodId && res.periode_aktif?.id_periode) {
          setAdminPeriodId(res.periode_aktif.id_periode);
        }
      } catch (err) {
        setAppNotice(err instanceof Error ? err.message : 'Gagal memuat dashboard admin.');
      } finally {
        setLoadingAdmin(false);
      }
    },
    [adminPeriodId, profile?.isAdmin]
  );

  // If user landed on direct admin URL and is verified as Admin, auto-load admin summary
  useEffect(() => {
    if (profile?.user && profile.isAdmin && activeTab === 'admin' && !adminSummary && !loadingAdmin) {
      loadAdminTab();
    }
  }, [profile?.user, profile?.isAdmin, activeTab, adminSummary, loadingAdmin, loadAdminTab]);

  // Redirect non-admin users who open the admin URL directly back to Beranda
  useEffect(() => {
    if (profile?.user && !profile.isAdmin && activeTab === 'admin') {
      const timer = setTimeout(() => {
        if (isAdminUrlRequested()) {
          window.history.replaceState({}, '', periodParam ? `/?periode=${encodeURIComponent(periodParam)}` : '/');
        }
        setActiveTab('home');
      }, 2500);
      return () => clearTimeout(timer);
    }
  }, [profile?.user, profile?.isAdmin, activeTab, periodParam]);

  const handleSelectTab = (tab: AppTab) => {
    setAppNotice(null);
    setScreen('app');
    if (tab === 'admin' && !profile?.isAdmin) {
      setActiveTab('admin');
      return;
    }
    setActiveTab(tab);
    if (tab === 'home') {
      if (isAdminUrlRequested()) {
        window.history.replaceState({}, '', periodParam ? `/?periode=${encodeURIComponent(periodParam)}` : '/');
      }
      getActivePeriod(periodParam || undefined).then(setPeriodData).catch(() => {});
    } else if (tab === 'history') {
      loadHistoryTab();
    } else if (tab === 'leaderboard') {
      loadLeaderboardTab();
    } else if (tab === 'admin') {
      loadAdminTab();
    }
  };

  const handleSignIn = async () => {
    setAuthBusy(true);
    setAuthError(null);
    try {
      await signInWithGoogle();
    } catch (err) {
      setAuthError(
        err instanceof Error
          ? err.message
          : 'Login Google dibatalkan atau terhalang pop-up browser.'
      );
    } finally {
      setAuthBusy(false);
    }
  };

  const handleSignOut = async () => {
    await signOutGoogle();
  };

  const handleOnboardingSave = async (nama: string, toko: string) => {
    const res = await saveProfile(nama, toko);
    setProfile((prev) => (prev ? { ...prev, user: res.user } : prev));
    setLoadingHome(true);
    const period = await getActivePeriod(periodParam || undefined);
    setPeriodData(period);
    setLoadingHome(false);
  };

  const handleStartQuiz = async () => {
    setStartingQuiz(true);
    setAppNotice(null);
    try {
      const session = await startSession(periodData?.periode?.id_periode);
      setActiveQuizSession(session);
      setScreen('quiz');
    } catch (err) {
      setAppNotice(err instanceof Error ? err.message : 'Gagal memulai kuis.');
    } finally {
      setStartingQuiz(false);
    }
  };

  const handleOpenResult = async (idPeriode?: string) => {
    setAppNotice(null);
    try {
      const res = await getResult(idPeriode || periodData?.periode?.id_periode);
      setResultData(res);
      setScreen('result');
    } catch (err) {
      setAppNotice(err instanceof Error ? err.message : 'Gagal memuat hasil kuis.');
    }
  };

  const handleQuizComplete = async () => {
    await loadUserWorkspace();
    await handleOpenResult(activeQuizSession?.periode.id_periode);
  };

  if (!authReady || (isSignedIn && loadingProfile && !profile)) {
    return (
      <div className="min-h-screen bg-slate-50 flex items-center justify-center p-6">
        <div className="text-center space-y-3">
          <div className="w-10 h-10 border-4 border-emerald-600 border-t-transparent rounded-full animate-spin mx-auto" />
          <p className="text-sm font-semibold text-slate-600">Memuat Kuis VM...</p>
        </div>
      </div>
    );
  }

  if (!isSignedIn || !profile) {
    return <LoginView onSignIn={handleSignIn} loading={authBusy} error={authError} />;
  }

  if (!profile.user) {
    return (
      <OnboardingView
        defaultName={profile.auth.name}
        email={profile.auth.email}
        stores={profile.stores}
        onSave={handleOnboardingSave}
        onSignOut={handleSignOut}
      />
    );
  }

  if (screen === 'quiz' && activeQuizSession) {
    return (
      <QuizPlayer
        sessionData={activeQuizSession}
        onExit={() => {
          setScreen('app');
          getActivePeriod(periodParam || undefined).then(setPeriodData).catch(() => {});
        }}
        onComplete={handleQuizComplete}
      />
    );
  }

  return (
    <div className="min-h-screen bg-slate-50 pb-20 md:pb-10">
      <TopNav
        isAdmin={profile.isAdmin}
        activeTab={activeTab}
        onSelectTab={handleSelectTab}
        onSignOut={handleSignOut}
      />

      {appNotice && (
        <div className="max-w-5xl mx-auto px-4 sm:px-6 pt-4">
          <div className="p-3.5 rounded-xl bg-rose-50 border border-rose-200 text-sm text-rose-800 flex items-center justify-between gap-3">
            <span>{appNotice}</span>
            <button
              type="button"
              onClick={() => setAppNotice(null)}
              className="text-xs font-semibold underline cursor-pointer"
            >
              Tutup
            </button>
          </div>
        </div>
      )}

      {screen === 'result' && resultData ? (
        <ResultView
          result={resultData}
          onBackHome={() => {
            setScreen('app');
            setActiveTab('home');
            loadUserWorkspace();
          }}
          onOpenHistory={() => handleSelectTab('history')}
        />
      ) : activeTab === 'home' ? (
        <HomeView
          user={profile.user}
          periodData={periodData}
          loading={loadingHome}
          startingQuiz={startingQuiz}
          onStartQuiz={handleStartQuiz}
          onViewResult={() => handleOpenResult()}
          onOpenHistory={() => handleSelectTab('history')}
        />
      ) : activeTab === 'history' ? (
        <HistoryView
          history={historyData}
          loading={loadingHistory}
          onInspectPeriod={(pid) => handleOpenResult(pid)}
        />
      ) : activeTab === 'leaderboard' ? (
        <LeaderboardView
          data={leaderboardData}
          loading={loadingLeaderboard}
          currentEmail={profile.user.email}
        />
      ) : !profile.isAdmin ? (
        <div className="max-w-lg mx-auto px-4 py-14">
          <div className="bg-white border border-rose-200 rounded-3xl p-8 text-center space-y-4">
            <div className="w-12 h-12 rounded-2xl bg-rose-50 border border-rose-200 flex items-center justify-center mx-auto">
              <ShieldAlert className="w-6 h-6 text-rose-600" />
            </div>
            <h1 className="font-display text-2xl font-extrabold text-slate-900">
              Akses ditolak
            </h1>
            <p className="text-sm text-slate-600 leading-relaxed">
              Halaman ini hanya tersedia untuk akun Admin terdaftar. Anda akan diarahkan kembali ke Beranda.
            </p>
            <button
              type="button"
              onClick={() => handleSelectTab('home')}
              className="btn-tactile px-6 py-3 rounded-2xl bg-emerald-600 hover:bg-emerald-500 border-b-4 border-emerald-800 text-white font-display font-bold text-sm cursor-pointer"
            >
              Kembali ke Beranda
            </button>
          </div>
        </div>
      ) : (
        <AdminView
          summary={adminSummary}
          loading={loadingAdmin}
          selectedPeriodId={adminPeriodId}
          onSelectPeriod={setAdminPeriodId}
          onRefresh={loadAdminTab}
        />
      )}
    </div>
  );
}
