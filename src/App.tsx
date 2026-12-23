import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  LayoutDashboard,
  Users,
  PlayCircle,
  FileText,
  SlidersHorizontal,
  Plus,
  LogIn,
  LogOut,
  Menu,
  X,
  Search,
} from 'lucide-react';
import { onAuthStateChanged, type User } from 'firebase/auth';
import {
  collection,
  deleteDoc,
  doc,
  getDocs,
  limit,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  type Timestamp,
} from 'firebase/firestore';
import {
  auth,
  db,
  handleFirestoreError,
  makeSafeId,
  OperationType,
  signInWithGoogle,
  signOutUser,
  testConnection,
} from './firebase';
import type {
  AppView,
  CalibrationRecord,
  EvaluationReport,
  PlayerPersona,
  VerificationStatus,
} from './types';
import { CONFIDENCE_LABELS, DEFAULT_PERSONAS } from './data/defaultPersonas';
import { ErrorBoundary } from './components/ErrorBoundary';
import { OverviewView } from './components/OverviewView';
import { PersonasView } from './components/PersonasView';
import { SimulatorView } from './components/SimulatorView';
import { ReportDetailView } from './components/ReportDetailView';
import { CalibrationView } from './components/CalibrationView';

const LS_KEYS = {
  personas: 'playsense_custom_personas_v1',
  reports: 'playsense_reports_v1',
  calibrations: 'playsense_calibrations_v1',
};

function tsToIso(value: unknown): string {
  if (value && typeof value === 'object' && 'toDate' in value && typeof (value as Timestamp).toDate === 'function') {
    return (value as Timestamp).toDate().toISOString();
  }
  if (typeof value === 'string') return value;
  return new Date().toISOString();
}

function loadLocal<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : fallback;
  } catch {
    return fallback;
  }
}

function saveLocal<T>(key: string, value: T): void {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // ignore quota errors
  }
}

const NAV_ITEMS: Array<{ id: AppView; label: string; icon: typeof LayoutDashboard }> = [
  { id: 'overview', label: '工作台总览', icon: LayoutDashboard },
  { id: 'personas', label: 'AI 玩家分身', icon: Users },
  { id: 'simulator', label: '发起仿真评测', icon: PlayCircle },
  { id: 'reports', label: '评测报告库', icon: FileText },
  { id: 'calibration', label: '可信度校准', icon: SlidersHorizontal },
];

const VIEW_TITLES: Record<AppView, string> = {
  overview: '工作台总览',
  personas: 'AI 玩家分身库',
  simulator: '多视角仿真评测室',
  reports: '评测报告库',
  calibration: '真人盲测校准基准',
};

function PlaySenseApp() {
  const [user, setUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [view, setView] = useState<AppView>('overview');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const [customPersonas, setCustomPersonas] = useState<PlayerPersona[]>(() =>
    loadLocal<PlayerPersona[]>(LS_KEYS.personas, [])
  );
  const [reports, setReports] = useState<EvaluationReport[]>(() =>
    loadLocal<EvaluationReport[]>(LS_KEYS.reports, [])
  );
  const [calibrations, setCalibrations] = useState<CalibrationRecord[]>(() =>
    loadLocal<CalibrationRecord[]>(LS_KEYS.calibrations, [])
  );

  const [selectedReportId, setSelectedReportId] = useState<string | null>(null);
  const [pendingTemplateIdx, setPendingTemplateIdx] = useState<number | null>(null);
  const [reportSearch, setReportSearch] = useState('');
  const [authBusy, setAuthBusy] = useState(false);
  const [bannerError, setBannerError] = useState('');
  const [loadingCloud, setLoadingCloud] = useState(false);

  const allPersonas = useMemo(
    () => [...DEFAULT_PERSONAS, ...customPersonas],
    [customPersonas]
  );

  const selectedReport = useMemo(
    () => reports.find((r) => r.id === selectedReportId) || null,
    [reports, selectedReportId]
  );

  const filteredReports = useMemo(() => {
    const q = reportSearch.trim().toLowerCase();
    if (!q) return reports;
    return reports.filter(
      (r) =>
        r.gameTitle.toLowerCase().includes(q) ||
        r.genre.toLowerCase().includes(q) ||
        r.stage.toLowerCase().includes(q)
    );
  }, [reports, reportSearch]);

  useEffect(() => {
    testConnection();
    const unsub = onAuthStateChanged(auth, (currentUser) => {
      setUser(currentUser);
      setAuthReady(true);
    });
    return unsub;
  }, []);

  // Load cloud records when authenticated
  useEffect(() => {
    if (!authReady) return;
    if (!user) {
      setCustomPersonas(loadLocal<PlayerPersona[]>(LS_KEYS.personas, []));
      setReports(loadLocal<EvaluationReport[]>(LS_KEYS.reports, []));
      setCalibrations(loadLocal<CalibrationRecord[]>(LS_KEYS.calibrations, []));
      return;
    }

    const uid = user.uid;
    let active = true;
    const loadCloudData = async () => {
      setLoadingCloud(true);
      setBannerError('');
      try {
        const [pSnap, rSnap, cSnap] = await Promise.all([
          getDocs(query(collection(db, 'personas'), where('ownerId', '==', uid), limit(50))).catch(
            (e) => handleFirestoreError(e, OperationType.LIST, 'personas')
          ),
          getDocs(query(collection(db, 'reports'), where('ownerId', '==', uid), limit(50))).catch(
            (e) => handleFirestoreError(e, OperationType.LIST, 'reports')
          ),
          getDocs(query(collection(db, 'calibrations'), where('ownerId', '==', uid), limit(100))).catch(
            (e) => handleFirestoreError(e, OperationType.LIST, 'calibrations')
          ),
        ]);

        if (!active) return;

        const loadedPersonas: PlayerPersona[] = pSnap.docs.map((d) => {
          const data = d.data();
          return {
            id: d.id,
            ownerId: data.ownerId,
            isPreset: false,
            name: data.name,
            archetype: data.archetype,
            summary: data.summary,
            avatarUrl: data.avatarUrl || '',
            ageGroup: data.ageGroup,
            playFrequency: data.playFrequency,
            skillLevel: data.skillLevel,
            patienceMinutes: data.patienceMinutes,
            frustrationSensitivity: data.frustrationSensitivity,
            readingHabit: data.readingHabit,
            spendingStyle: data.spendingStyle,
            explorationDrive: data.explorationDrive,
            socialReliance: data.socialReliance,
            coreHabits: data.coreHabits || '',
            painTriggers: data.painTriggers || '',
            createdAt: tsToIso(data.createdAt),
            updatedAt: tsToIso(data.updatedAt),
          };
        });

        const loadedReports: EvaluationReport[] = rSnap.docs
          .map((d) => {
            const data = d.data();
            return {
              id: d.id,
              ownerId: data.ownerId,
              gameTitle: data.gameTitle,
              genre: data.genre,
              platform: data.platform,
              monetization: data.monetization,
              stage: data.stage,
              scenarioDescription: data.scenarioDescription,
              overallScore: data.overallScore,
              confidenceLevel: data.confidenceLevel,
              confidenceScore: data.confidenceScore,
              personaCount: data.personaCount,
              reportData: data.reportData,
              createdAt: tsToIso(data.createdAt),
              updatedAt: tsToIso(data.updatedAt),
              savedToCloud: true,
            };
          })
          .sort((a, b) => b.createdAt.localeCompare(a.createdAt));

        const loadedCalibrations: CalibrationRecord[] = cSnap.docs
          .map((d) => {
            const data = d.data();
            return {
              id: d.id,
              ownerId: data.ownerId,
              reportId: data.reportId,
              gameTitle: data.gameTitle,
              dimension: data.dimension,
              aiScore: data.aiScore,
              humanScore: data.humanScore,
              verdict: data.verdict,
              notes: data.notes || '',
              createdAt: tsToIso(data.createdAt),
            };
          })
          .sort((a, b) => b.createdAt.localeCompare(a.createdAt));

        setCustomPersonas(loadedPersonas);
        setReports(loadedReports);
        setCalibrations(loadedCalibrations);
      } catch (err) {
        if (!active) return;
        setBannerError(
          err instanceof Error ? '云端数据加载失败，请检查权限或刷新重试。' : '云端同步失败。'
        );
      } finally {
        if (active) setLoadingCloud(false);
      }
    };

    loadCloudData();
    return () => {
      active = false;
    };
  }, [authReady, user]);

  const handleSignIn = async () => {
    setAuthBusy(true);
    setBannerError('');
    try {
      await signInWithGoogle();
    } catch (err) {
      setBannerError(err instanceof Error ? `登录未完成：${err.message}` : 'Google 登录失败。');
    } finally {
      setAuthBusy(false);
    }
  };

  const handleSignOut = async () => {
    await signOutUser();
    setSelectedReportId(null);
  };

  const handleNavigate = (nextView: AppView) => {
    setView(nextView);
    if (nextView !== 'reports') {
      setSelectedReportId(null);
    }
    setMobileMenuOpen(false);
  };

  const handleLaunchTemplate = (idx: number) => {
    setPendingTemplateIdx(idx);
    setView('simulator');
  };

  const consumeTemplate = useCallback(() => {
    setPendingTemplateIdx(null);
  }, []);

  const handleSavePersona = async (persona: PlayerPersona) => {
    const isEdit = Boolean(persona.id) && customPersonas.some((p) => p.id === persona.id);
    const id = isEdit ? persona.id : makeSafeId('persona');
    const nowIso = new Date().toISOString();

    if (user) {
      const ref = doc(db, 'personas', id);
      const baseFields = {
        name: persona.name.slice(0, 60),
        archetype: persona.archetype.slice(0, 60),
        summary: persona.summary.slice(0, 300),
        avatarUrl: (persona.avatarUrl || '').slice(0, 300),
        ageGroup: persona.ageGroup.slice(0, 30),
        playFrequency: persona.playFrequency.slice(0, 60),
        skillLevel: Number(persona.skillLevel),
        patienceMinutes: Number(persona.patienceMinutes),
        frustrationSensitivity: Number(persona.frustrationSensitivity),
        readingHabit: persona.readingHabit,
        spendingStyle: persona.spendingStyle,
        explorationDrive: Number(persona.explorationDrive),
        socialReliance: Number(persona.socialReliance),
        coreHabits: persona.coreHabits.slice(0, 600),
        painTriggers: persona.painTriggers.slice(0, 400),
      };
      try {
        if (isEdit) {
          await updateDoc(ref, {
            ...baseFields,
            updatedAt: serverTimestamp(),
          });
        } else {
          await setDoc(ref, {
            ownerId: user.uid,
            ...baseFields,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
        }
      } catch (err) {
        handleFirestoreError(err, isEdit ? OperationType.UPDATE : OperationType.CREATE, `personas/${id}`);
      }
    }

    const saved: PlayerPersona = {
      ...persona,
      id,
      ownerId: user?.uid,
      isPreset: false,
      createdAt: persona.createdAt || nowIso,
      updatedAt: nowIso,
    };

    setCustomPersonas((prev) => {
      const next = isEdit ? prev.map((item) => (item.id === id ? saved : item)) : [saved, ...prev];
      if (!user) saveLocal(LS_KEYS.personas, next);
      return next;
    });
  };

  const handleDeletePersona = async (id: string) => {
    if (user) {
      try {
        await deleteDoc(doc(db, 'personas', id));
      } catch (err) {
        handleFirestoreError(err, OperationType.DELETE, `personas/${id}`);
      }
    }
    setCustomPersonas((prev) => {
      const next = prev.filter((item) => item.id !== id);
      if (!user) saveLocal(LS_KEYS.personas, next);
      return next;
    });
  };

  const handleReportComplete = async (payload: Omit<EvaluationReport, 'id' | 'createdAt'>) => {
    const id = makeSafeId('report');
    const nowIso = new Date().toISOString();

    if (user) {
      try {
        await setDoc(doc(db, 'reports', id), {
          ownerId: user.uid,
          gameTitle: payload.gameTitle.slice(0, 100),
          genre: payload.genre.slice(0, 60),
          platform: payload.platform.slice(0, 60),
          monetization: payload.monetization.slice(0, 60),
          stage: payload.stage.slice(0, 60),
          scenarioDescription: payload.scenarioDescription.slice(0, 2000),
          overallScore: Number(payload.overallScore),
          confidenceLevel: payload.confidenceLevel,
          confidenceScore: Number(payload.confidenceScore),
          personaCount: Number(payload.personaCount),
          reportData: payload.reportData,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      } catch (err) {
        handleFirestoreError(err, OperationType.CREATE, `reports/${id}`);
      }
    }

    const newReport: EvaluationReport = {
      ...payload,
      id,
      ownerId: user?.uid,
      createdAt: nowIso,
      updatedAt: nowIso,
      savedToCloud: Boolean(user),
    };

    setReports((prev) => {
      const next = [newReport, ...prev];
      if (!user) saveLocal(LS_KEYS.reports, next);
      return next;
    });

    setSelectedReportId(id);
    setView('reports');
  };

  const handleDeleteReport = async (id: string) => {
    if (user) {
      try {
        await deleteDoc(doc(db, 'reports', id));
      } catch (err) {
        handleFirestoreError(err, OperationType.DELETE, `reports/${id}`);
      }
    }
    setReports((prev) => {
      const next = prev.filter((item) => item.id !== id);
      if (!user) saveLocal(LS_KEYS.reports, next);
      return next;
    });
    if (selectedReportId === id) {
      setSelectedReportId(null);
    }
  };

  const handleUpdateChecklist = async (
    reportId: string,
    itemId: string,
    status: VerificationStatus
  ) => {
    const target = reports.find((r) => r.id === reportId);
    if (!target || !target.reportData.verificationChecklist) return;
    const updatedChecklist = target.reportData.verificationChecklist.map((item) =>
      item.id === itemId ? { ...item, status } : item
    );
    const updatedReportData = {
      ...target.reportData,
      verificationChecklist: updatedChecklist,
    };

    if (user) {
      try {
        await updateDoc(doc(db, 'reports', reportId), {
          reportData: updatedReportData,
          updatedAt: serverTimestamp(),
        });
      } catch (err) {
        handleFirestoreError(err, OperationType.UPDATE, `reports/${reportId}`);
      }
    }

    setReports((prev) => {
      const next = prev.map((r) =>
        r.id === reportId ? { ...r, reportData: updatedReportData, updatedAt: new Date().toISOString() } : r
      );
      if (!user) saveLocal(LS_KEYS.reports, next);
      return next;
    });
  };

  const handleAddCalibration = async (record: Omit<CalibrationRecord, 'id' | 'createdAt'>) => {
    const id = makeSafeId('cal');
    const nowIso = new Date().toISOString();

    if (user) {
      try {
        await setDoc(doc(db, 'calibrations', id), {
          ownerId: user.uid,
          reportId: record.reportId,
          gameTitle: record.gameTitle.slice(0, 100),
          dimension: record.dimension.slice(0, 60),
          aiScore: Number(record.aiScore),
          humanScore: Number(record.humanScore),
          verdict: record.verdict,
          notes: record.notes.slice(0, 600),
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      } catch (err) {
        handleFirestoreError(err, OperationType.CREATE, `calibrations/${id}`);
      }
    }

    const saved: CalibrationRecord = {
      ...record,
      id,
      ownerId: user?.uid,
      createdAt: nowIso,
    };

    setCalibrations((prev) => {
      const next = [saved, ...prev];
      if (!user) saveLocal(LS_KEYS.calibrations, next);
      return next;
    });
  };

  const handleDeleteCalibration = async (id: string) => {
    if (user) {
      try {
        await deleteDoc(doc(db, 'calibrations', id));
      } catch (err) {
        handleFirestoreError(err, OperationType.DELETE, `calibrations/${id}`);
      }
    }
    setCalibrations((prev) => {
      const next = prev.filter((item) => item.id !== id);
      if (!user) saveLocal(LS_KEYS.calibrations, next);
      return next;
    });
  };

  return (
    <div className="min-h-screen bg-[#F7F8FA] flex">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:flex lg:flex-col lg:w-60 lg:fixed lg:inset-y-0 bg-white border-r border-[#E4E7EC]">
        <div className="h-16 px-6 flex items-center border-b border-[#EEF2F6]">
          <button
            type="button"
            onClick={() => handleNavigate('overview')}
            className="text-lg font-bold tracking-tight text-[#111827] whitespace-nowrap shrink-0 cursor-pointer"
          >
            真感评测
          </button>
        </div>

        <nav className="flex-1 px-3 py-4 space-y-1">
          {NAV_ITEMS.map(({ id, label, icon: Icon }) => {
            const active = view === id;
            return (
              <button
                key={id}
                type="button"
                onClick={() => handleNavigate(id)}
                className={`w-full flex items-center gap-3 px-3 py-2.5 text-sm font-medium rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  active
                    ? 'bg-[#EFF6FF] text-[#1D4ED8]'
                    : 'text-[#475467] hover:text-[#111827] hover:bg-[#F2F4F7]'
                }`}
              >
                <Icon className="w-4 h-4 shrink-0" />
                <span>{label}</span>
              </button>
            );
          })}
        </nav>

        <div className="p-4 border-t border-[#EEF2F6]">
          {user ? (
            <div className="space-y-3">
              <div className="min-w-0">
                <p className="text-xs font-semibold text-[#111827] truncate">
                  {user.displayName || '工作室成员'}
                </p>
                <p className="text-[11px] text-[#667085] truncate">{user.email}</p>
              </div>
              <button
                type="button"
                onClick={handleSignOut}
                className="w-full inline-flex items-center justify-center gap-2 px-3 py-2 text-xs font-medium text-[#475467] hover:text-[#111827] bg-[#F2F4F7] hover:bg-[#E4E7EC] rounded-lg transition-colors cursor-pointer"
              >
                <LogOut className="w-3.5 h-3.5" />
                <span>退出登录</span>
              </button>
            </div>
          ) : (
            <button
              type="button"
              onClick={handleSignIn}
              disabled={authBusy}
              className="w-full inline-flex items-center justify-center gap-2 px-3 py-2.5 text-xs font-medium text-[#111827] bg-white hover:bg-[#F2F4F7] border border-[#D0D5DD] rounded-lg transition-colors cursor-pointer disabled:opacity-60"
            >
              <LogIn className="w-3.5 h-3.5" />
              <span>{authBusy ? '登录中...' : 'Google 账号登录'}</span>
            </button>
          )}
        </div>
      </aside>

      {/* Mobile Drawer */}
      {mobileMenuOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div
            className="fixed inset-0 bg-[#111827]/40"
            onClick={() => setMobileMenuOpen(false)}
          />
          <aside className="relative w-64 max-w-[80vw] bg-white h-full flex flex-col border-r border-[#E4E7EC]">
            <div className="h-14 px-5 flex items-center justify-between border-b border-[#EEF2F6]">
              <span className="text-base font-bold text-[#111827]">真感评测</span>
              <button
                type="button"
                onClick={() => setMobileMenuOpen(false)}
                aria-label="关闭菜单"
                className="p-1.5 text-[#667085]"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <nav className="flex-1 px-3 py-4 space-y-1">
              {NAV_ITEMS.map(({ id, label, icon: Icon }) => (
                <button
                  key={id}
                  type="button"
                  onClick={() => handleNavigate(id)}
                  className={`w-full flex items-center gap-3 px-3 py-2.5 text-sm font-medium rounded-lg ${
                    view === id ? 'bg-[#EFF6FF] text-[#1D4ED8]' : 'text-[#475467]'
                  }`}
                >
                  <Icon className="w-4 h-4 shrink-0" />
                  <span>{label}</span>
                </button>
              ))}
            </nav>
            <div className="p-4 border-t border-[#EEF2F6]">
              {user ? (
                <button
                  type="button"
                  onClick={handleSignOut}
                  className="w-full py-2 text-xs font-medium text-[#475467] bg-[#F2F4F7] rounded-lg"
                >
                  退出登录
                </button>
              ) : (
                <button
                  type="button"
                  onClick={handleSignIn}
                  className="w-full py-2 text-xs font-medium text-[#111827] border border-[#D0D5DD] rounded-lg"
                >
                  Google 账号登录
                </button>
              )}
            </div>
          </aside>
        </div>
      )}

      {/* Main Content Area */}
      <div className="flex-1 lg:pl-60 min-w-0 flex flex-col">
        {/* Top Bar Contract: Breadcrumb on left, 1 primary action on right */}
        <header className="sticky top-0 z-30 h-16 bg-white/95 backdrop-blur border-b border-[#E4E7EC] px-4 lg:px-8 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              aria-label="打开导航"
              className="lg:hidden p-2 -ml-2 text-[#475467] hover:text-[#111827] rounded-lg"
            >
              <Menu className="w-5 h-5" />
            </button>
            <div className="flex items-center gap-2 text-sm min-w-0">
              <span className="text-[#667085] hidden sm:inline whitespace-nowrap shrink-0">
                PlaySense
              </span>
              <span className="text-[#D0D5DD] hidden sm:inline" aria-hidden="true">/</span>
              <h1 className="font-semibold text-[#111827] truncate">
                {selectedReport && view === 'reports'
                  ? `《${selectedReport.gameTitle}》`
                  : VIEW_TITLES[view]}
              </h1>
            </div>
          </div>

          <button
            type="button"
            onClick={() => handleNavigate('simulator')}
            className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium text-white bg-[#1D4ED8] hover:bg-[#1E40AF] rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>新建评测</span>
          </button>
        </header>

        <main className="flex-1 p-4 lg:p-8 max-w-[1280px] w-full mx-auto space-y-6">
          {bannerError && (
            <div className="text-xs text-[#B91C1C] bg-[#FEF2F2] border border-[#FECACA] rounded-lg px-4 py-2.5 flex items-center justify-between gap-3">
              <span>{bannerError}</span>
              <button
                type="button"
                onClick={() => setBannerError('')}
                className="text-[#B91C1C] hover:underline shrink-0 cursor-pointer"
              >
                关闭
              </button>
            </div>
          )}

          {loadingCloud ? (
            <div className="space-y-4">
              <div className="h-36 bg-white border border-[#E4E7EC] rounded-xl animate-pulse" />
              <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
                {[1, 2, 3, 4].map((i) => (
                  <div key={i} className="h-24 bg-white border border-[#E4E7EC] rounded-xl animate-pulse" />
                ))}
              </div>
            </div>
          ) : (
            <>
              {view === 'overview' && (
                <OverviewView
                  personas={allPersonas}
                  reports={reports}
                  calibrations={calibrations}
                  isSignedIn={Boolean(user)}
                  onNavigate={handleNavigate}
                  onSelectReport={(id) => {
                    setSelectedReportId(id);
                    setView('reports');
                  }}
                  onLaunchTemplate={handleLaunchTemplate}
                  onSignIn={handleSignIn}
                />
              )}

              {view === 'personas' && (
                <PersonasView
                  personas={allPersonas}
                  onSavePersona={handleSavePersona}
                  onDeletePersona={handleDeletePersona}
                  isSignedIn={Boolean(user)}
                />
              )}

              {view === 'simulator' && (
                <SimulatorView
                  personas={allPersonas}
                  initialTemplateIdx={pendingTemplateIdx}
                  onConsumeTemplate={consumeTemplate}
                  onReportComplete={handleReportComplete}
                />
              )}

              {view === 'reports' &&
                (selectedReport ? (
                  <ReportDetailView
                    report={selectedReport}
                    personas={allPersonas}
                    onBack={() => setSelectedReportId(null)}
                    onDelete={handleDeleteReport}
                    onAddCalibration={handleAddCalibration}
                    onUpdateChecklist={handleUpdateChecklist}
                  />
                ) : (
                  <div className="space-y-5">
                    <div className="flex flex-wrap items-center justify-between gap-3">
                      <div className="relative w-full sm:w-72">
                        <Search className="w-4 h-4 text-[#98A2B3] absolute left-3 top-1/2 -translate-y-1/2" />
                        <input
                          type="text"
                          value={reportSearch}
                          onChange={(e) => setReportSearch(e.target.value)}
                          placeholder="搜索游戏名称、品类或阶段..."
                          className="w-full pl-9 pr-3 py-2 text-sm bg-white border border-[#D0D5DD] rounded-lg focus:outline-none focus:ring-2 focus:ring-[#1D4ED8]/20 focus:border-[#1D4ED8]"
                        />
                      </div>
                      <span className="text-xs text-[#667085] tabular-nums">
                        共 {filteredReports.length} 份报告
                      </span>
                    </div>

                    <div className="bg-white border border-[#E4E7EC] rounded-xl overflow-hidden">
                      {filteredReports.length === 0 ? (
                        <div className="px-6 py-16 text-center space-y-3">
                          <p className="text-sm font-medium text-[#111827]">
                            {reports.length === 0 ? '报告库目前为空' : '没有匹配的评测报告'}
                          </p>
                          <p className="text-xs text-[#667085]">
                            {reports.length === 0
                              ? '前往仿真评测室选择 AI 玩家分身，生成第一份可验证的游戏评测报告。'
                              : '请尝试更换搜索关键词。'}
                          </p>
                          {reports.length === 0 && (
                            <button
                              type="button"
                              onClick={() => handleNavigate('simulator')}
                              className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium text-white bg-[#1D4ED8] hover:bg-[#1E40AF] rounded-lg cursor-pointer"
                            >
                              <Plus className="w-3.5 h-3.5" />
                              <span>去发起评测</span>
                            </button>
                          )}
                        </div>
                      ) : (
                        <div className="overflow-x-auto">
                          <table className="w-full text-sm">
                            <thead>
                              <tr className="border-b border-[#E4E7EC] bg-[#F9FAFB] text-xs font-medium text-[#667085]">
                                <th className="text-left px-6 py-3">游戏名称</th>
                                <th className="text-left px-4 py-3">品类 / 平台</th>
                                <th className="text-left px-4 py-3">阶段</th>
                                <th className="text-right px-4 py-3">分身数</th>
                                <th className="text-right px-4 py-3">综合分</th>
                                <th className="text-left px-4 py-3">置信度</th>
                                <th className="text-right px-6 py-3">创建时间</th>
                              </tr>
                            </thead>
                            <tbody className="divide-y divide-[#EEF2F6]">
                              {filteredReports.map((r) => {
                                const conf = CONFIDENCE_LABELS[r.confidenceLevel] || CONFIDENCE_LABELS.medium;
                                return (
                                  <tr
                                    key={r.id}
                                    onClick={() => setSelectedReportId(r.id)}
                                    className="hover:bg-[#F9FAFB] cursor-pointer transition-colors"
                                  >
                                    <td className="px-6 py-3.5 font-medium text-[#111827] whitespace-nowrap">
                                      {r.gameTitle}
                                    </td>
                                    <td className="px-4 py-3.5 text-xs text-[#475467] whitespace-nowrap">
                                      {r.genre} · {r.platform}
                                    </td>
                                    <td className="px-4 py-3.5 text-xs text-[#475467] whitespace-nowrap">
                                      {r.stage}
                                    </td>
                                    <td className="px-4 py-3.5 text-right font-mono tabular-nums text-xs text-[#475467]">
                                      {r.personaCount}
                                    </td>
                                    <td className="px-4 py-3.5 text-right font-mono tabular-nums font-semibold text-[#111827]">
                                      {r.overallScore}
                                    </td>
                                    <td className="px-4 py-3.5 text-xs whitespace-nowrap" style={{ color: conf.color }}>
                                      {conf.label} · {r.confidenceScore}%
                                    </td>
                                    <td className="px-6 py-3.5 text-right font-mono tabular-nums text-xs text-[#667085] whitespace-nowrap">
                                      {new Date(r.createdAt).toLocaleDateString('zh-CN')}
                                    </td>
                                  </tr>
                                );
                              })}
                            </tbody>
                          </table>
                        </div>
                      )}
                    </div>
                  </div>
                ))}

              {view === 'calibration' && (
                <CalibrationView
                  reports={reports}
                  calibrations={calibrations}
                  onAddCalibration={handleAddCalibration}
                  onDeleteCalibration={handleDeleteCalibration}
                  isSignedIn={Boolean(user)}
                />
              )}
            </>
          )}
        </main>
      </div>
    </div>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <PlaySenseApp />
    </ErrorBoundary>
  );
}
