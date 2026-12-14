/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * KODA GÖMÜLÜ KALICI HATIRLATICI REFERANSI:
 * Bu uygulamanın görsel kuralları, düzeltmeleri, zarar-korumalı esnaf iskontosu,
 * zorunlu 4 açı fotoğrafı, gizli rol/yetki izolasyonu ve kalıcı yedekleme kuralları
 * /src/EMBEDDED_REMINDER.ts dosyasında değişmez şekilde saklanmaktadır.
 */

import React, { useEffect, useState } from 'react';
import { Check, Copy, Download, LogOut, Power, ShieldCheck, X } from 'lucide-react';
import { EMBEDDED_REMINDER_LOG } from './EMBEDDED_REMINDER';
import { CustomersFormsScreen } from './components/CustomersFormsScreen';
import { EsnafScreen } from './components/EsnafScreen';
import { GuideLibraryScreen } from './components/GuideLibraryScreen';
import {
  getAllowedNavItems,
  TopHeader,
  type AppScreen,
} from './components/HeaderAndNav';
import { LoginScreen } from './components/LoginScreen';
import { LogsScreen } from './components/LogsScreen';
import { MotoIntakePhotosModal } from './components/MotoIntakePhotosModal';
import { NewJobScreen } from './components/NewJobScreen';
import { PartsSearchScreen } from './components/PartsSearchScreen';
import { PatronHome } from './components/PatronHome';
import { PrintModal, type PrintPayload } from './components/PrintModal';
import { ProfileModal } from './components/ProfileModal';
import { ReportsScreen } from './components/ReportsScreen';
import { SettingsScreen } from './components/SettingsScreen';
import { StockBarcodeScreen } from './components/StockBarcodeScreen';
import { TechnicianHome } from './components/TechnicianHome';
import { WhatsAppPromptModal } from './components/WhatsAppPromptModal';
import type { AppDataSnapshot, JobStatus, ServiceJob } from './types/app';
import { fetchAuthStatus, setAuthToken, updateJobStatusApi } from './utils/api';

// Kalıcı hatırlatıcının derleme dışı bırakılmaması için referans korunur
void EMBEDDED_REMINDER_LOG;

const SCREEN_TITLES: Record<AppScreen, string> = {
  home: 'EYÜPOĞULLARI MOTORSİKLET',
  jobs: 'Aktif İşler',
  'new-job': 'Yeni Motor İşi / Müşteri',
  'moto-photos': 'Motor Teslim Alma Foto',
  stock: 'Stok & Barkod Tarama',
  'parts-search': 'Yedek Parça Arama',
  esnaf: 'Esnaf İskonto & Toptancı Defteri',
  'customers-forms': 'Müşteri & Formlar',
  reports: 'Raporlar & Kâr/Zarar',
  logs: 'İşlem Geçmişi ve Denetim Kayıtları',
  guide: 'Yazılı & Görsel Kullanım Kütüphanesi',
  settings: 'Ayarlar - Yazıcı, Formlar ve Personel',
};

export default function App() {
  const [patronClaimed, setPatronClaimed] = useState<boolean | null>(null);
  const [oneTimeBootstrapAllowed, setOneTimeBootstrapAllowed] = useState(false);
  const [snapshot, setSnapshot] = useState<AppDataSnapshot | null>(null);
  const [activeScreen, setActiveScreen] = useState<AppScreen>('home');
  const [focusSection, setFocusSection] = useState<string | undefined>(undefined);
  const [photoModalJob, setPhotoModalJob] = useState<ServiceJob | null>(null);
  const [printPayload, setPrintPayload] = useState<PrintPayload | null>(null);
  const [whatsappJob, setWhatsappJob] = useState<ServiceJob | null>(null);
  const [profileOpen, setProfileOpen] = useState(false);
  const [pendingRecoveryKey, setPendingRecoveryKey] = useState<string | null>(null);
  const [copiedVaultKey, setCopiedVaultKey] = useState(false);
  const [escExitOpen, setEscExitOpen] = useState(false);
  const [programClosed, setProgramClosed] = useState(false);

  useEffect(() => {
    void fetchAuthStatus()
      .then((res) => {
        setPatronClaimed(res.patronClaimed);
        setOneTimeBootstrapAllowed(Boolean(res.oneTimeBootstrapAllowed));
      })
      .catch(() => {
        setPatronClaimed(false);
        setOneTimeBootstrapAllowed(false);
      });
  }, []);

  const handleLogout = () => {
    setAuthToken(null);
    setSnapshot(null);
    setActiveScreen('home');
    setFocusSection(undefined);
    setPhotoModalJob(null);
    setPrintPayload(null);
    setWhatsappJob(null);
    setProfileOpen(false);
    setPendingRecoveryKey(null);
    setCopiedVaultKey(false);
    setEscExitOpen(false);
    void fetchAuthStatus().then((res) => {
      setPatronClaimed(res.patronClaimed);
      setOneTimeBootstrapAllowed(Boolean(res.oneTimeBootstrapAllowed));
    });
  };

  const handleCloseProgram = () => {
    handleLogout();
    try {
      window.close();
    } catch {
      // Tarayıcı sekmesi doğrudan kapatılamazsa güvenli kapanış ekranına geçer
    }
    setProgramClosed(true);
  };

  useEffect(() => {
    if (!snapshot || programClosed) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      if (pendingRecoveryKey) {
        e.preventDefault();
        setPendingRecoveryKey(null);
        return;
      }
      if (profileOpen) {
        e.preventDefault();
        setProfileOpen(false);
        return;
      }
      if (whatsappJob) {
        e.preventDefault();
        setWhatsappJob(null);
        return;
      }
      if (printPayload) {
        e.preventDefault();
        setPrintPayload(null);
        return;
      }
      if (photoModalJob) {
        e.preventDefault();
        setPhotoModalJob(null);
        return;
      }
      if (escExitOpen) {
        e.preventDefault();
        handleCloseProgram();
        return;
      }
      if (document.querySelector('[role="dialog"]')) {
        return;
      }
      e.preventDefault();
      setEscExitOpen(true);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [
    snapshot,
    programClosed,
    pendingRecoveryKey,
    profileOpen,
    whatsappJob,
    printPayload,
    photoModalJob,
    escExitOpen,
  ]);

  if (patronClaimed === null) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-[#FFFDF7] via-[#F2F6FC] to-[#FEF4E4] flex items-center justify-center p-6 text-sm font-semibold text-slate-600">
        EYÜPOĞULLARI MOTORSİKLET yükleniyor...
      </div>
    );
  }

  if (programClosed) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-[#FFFDF7] via-[#F2F6FC] to-[#FEF4E4] flex items-center justify-center p-6">
        <div className="max-w-md w-full rounded-3xl bg-white border border-amber-200/80 shadow-xl p-6 sm:p-8 text-center space-y-4">
          <div className="w-14 h-14 mx-auto rounded-2xl bg-slate-100 text-[#1E3A8A] flex items-center justify-center">
            <Power className="w-7 h-7" />
          </div>
          <h2 className="text-xl font-extrabold text-slate-900">
            Program Güvenle Kapatıldı
          </h2>
          <p className="text-xs sm:text-sm text-slate-600 leading-relaxed">
            Oturumunuz güvenli şekilde sonlandırıldı. Masaüstü uygulama kısayolundan açtıysanız pencere kapanır; tarayıcıda bu sekmeyi kapatabilir veya yeniden giriş yapabilirsiniz.
          </p>
          <button
            type="button"
            onClick={() => setProgramClosed(false)}
            className="w-full min-h-[46px] rounded-xl bg-gradient-to-r from-[#1E3A8A] to-[#1D4ED8] text-white text-sm font-extrabold hover:brightness-110 cursor-pointer"
          >
            Giriş Ekranını Aç
          </button>
        </div>
      </div>
    );
  }

  if (!snapshot) {
    return (
      <LoginScreen
        patronClaimed={patronClaimed}
        oneTimeBootstrapAllowed={oneTimeBootstrapAllowed}
        onAuthenticated={(next, recoveryKey) => {
          setPatronClaimed(true);
          setProgramClosed(false);
          if (recoveryKey || next.patronHasRecoveryKey) {
            setOneTimeBootstrapAllowed(false);
          }
          setSnapshot(next);
          setActiveScreen('home');
          if (recoveryKey) {
            setCopiedVaultKey(false);
            setPendingRecoveryKey(recoveryKey);
          }
        }}
      />
    );
  }

  const { user } = snapshot;
  const navItems = getAllowedNavItems(user);
  const criticalStockCount = snapshot.parts.filter(
    (p) => p.quantity <= p.minCritical
  ).length;

  const canAccessScreen = (screen: AppScreen): boolean => {
    if (user.role === 'patron') return true;
    const p = user.permissions;
    switch (screen) {
      case 'home':
        return true;
      case 'new-job':
        return p.addCustomer;
      case 'stock':
        return p.scanBarcode || p.manageStock;
      case 'parts-search':
        return p.scanBarcode;
      case 'customers-forms':
        return p.viewCustomers || p.viewJobs || p.printForms;
      case 'reports':
        return p.viewReports;
      case 'settings':
        return p.manageSettings || p.editFees;
      case 'guide':
        return true;
      case 'esnaf':
      case 'logs':
        return false;
      default:
        return false;
    }
  };

  const effectiveScreen: AppScreen = canAccessScreen(activeScreen)
    ? activeScreen
    : 'home';

  const handleNavigate = (
    screen: AppScreen,
    options?: { focusSection?: string }
  ) => {
    if (!canAccessScreen(screen)) return;
    setFocusSection(options?.focusSection);
    setActiveScreen(screen);
  };

  const handleTechStatusChange = async (jobId: string, status: JobStatus) => {
    const job = snapshot.jobs.find((j) => j.id === jobId);
    if (status === 'Tamamlandı' && job && job.status !== 'Tamamlandı') {
      setWhatsappJob(job);
      return;
    }
    const updated = await updateJobStatusApi(jobId, status);
    setSnapshot(updated);
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-[#FFFDF7] via-[#F4F7FC] to-[#FEF6E8] flex flex-col">
      <TopHeader
        user={user}
        activeScreen={effectiveScreen}
        screenTitle={SCREEN_TITLES[effectiveScreen]}
        criticalStockCount={criticalStockCount}
        onBack={() => handleNavigate('home')}
        onNavigate={handleNavigate}
        onOpenProfile={() => setProfileOpen(true)}
        onLogout={handleLogout}
      />

      <div className="flex-1 max-w-7xl w-full mx-auto flex">
        {/* Masaüstü Sol Navigasyon (Yalnızca Yetkili Öğeler) */}
        <aside className="hidden lg:flex flex-col w-60 shrink-0 p-4 gap-1.5 border-r border-amber-200/50 bg-white/80 backdrop-blur-md">
          <div className="px-3 py-2.5 mb-2 rounded-xl bg-amber-50/60 border border-amber-200/60">
            <div className="text-xs font-extrabold text-slate-900 truncate">
              {user.name}
            </div>
            <div className="text-[11px] font-semibold text-slate-600">
              {user.role === 'patron' ? 'PATRON · Tam Erişim' : `Teknisyen (${user.code})`}
            </div>
          </div>

          {navItems.map((item) => {
            const isActive = effectiveScreen === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => handleNavigate(item.id)}
                className={`min-h-[44px] px-3.5 rounded-xl flex items-center gap-3 text-sm font-bold transition-colors text-left ${
                  isActive
                    ? 'bg-gradient-to-r from-[#1E3A8A] to-[#1D4ED8] text-white shadow-xs'
                    : 'text-slate-700 hover:bg-amber-50/70 hover:text-[#1E3A8A]'
                }`}
              >
                {item.icon}
                <span>{item.label}</span>
              </button>
            );
          })}
        </aside>

        {/* Ana İçerik Alanı */}
        <main className="flex-1 p-4 sm:p-6 pb-24 lg:pb-8 min-w-0">
          {effectiveScreen === 'home' &&
            (user.role === 'patron' ? (
              <PatronHome
                snapshot={snapshot}
                onNavigate={handleNavigate}
                onSnapshotChange={setSnapshot}
                onOpenProfile={() => setProfileOpen(true)}
              />
            ) : (
              <TechnicianHome
                snapshot={snapshot}
                onNavigate={handleNavigate}
                onSnapshotChange={setSnapshot}
                onSelectJobPhotos={(jobId) => {
                  const found = snapshot.jobs.find((j) => j.id === jobId);
                  if (found) setPhotoModalJob(found);
                }}
                onChangeJobStatus={(id, st) => void handleTechStatusChange(id, st)}
              />
            ))}

          {effectiveScreen === 'new-job' && (
            <NewJobScreen
              snapshot={snapshot}
              onJobCreated={(nextSnap, createdJob, goToPhotos) => {
                setSnapshot(nextSnap);
                if (goToPhotos) {
                  setPhotoModalJob(createdJob);
                } else {
                  setActiveScreen('customers-forms');
                }
              }}
            />
          )}

          {effectiveScreen === 'stock' && (
            <StockBarcodeScreen
              snapshot={snapshot}
              initialFocus={focusSection}
              onSnapshotChange={setSnapshot}
              onPrint={setPrintPayload}
            />
          )}

          {effectiveScreen === 'parts-search' && (
            <PartsSearchScreen
              snapshot={snapshot}
              onSnapshotChange={setSnapshot}
            />
          )}

          {effectiveScreen === 'esnaf' && (
            <EsnafScreen
              snapshot={snapshot}
              onSnapshotChange={setSnapshot}
            />
          )}

          {effectiveScreen === 'customers-forms' && (
            <CustomersFormsScreen
              snapshot={snapshot}
              onSnapshotChange={setSnapshot}
              onOpenPhotos={(job) => setPhotoModalJob(job)}
              onRequestWhatsAppComplete={(job) => setWhatsappJob(job)}
              onPrint={setPrintPayload}
            />
          )}

          {effectiveScreen === 'reports' && (
            <ReportsScreen snapshot={snapshot} onPrint={setPrintPayload} />
          )}

          {effectiveScreen === 'logs' && user.role === 'patron' && (
            <LogsScreen snapshot={snapshot} />
          )}

          {effectiveScreen === 'guide' && (
            <GuideLibraryScreen
              snapshot={snapshot}
              onNavigate={handleNavigate}
              onOpenProfile={() => setProfileOpen(true)}
            />
          )}

          {effectiveScreen === 'settings' && (
            <SettingsScreen
              snapshot={snapshot}
              initialFocus={focusSection}
              onSnapshotChange={setSnapshot}
            />
          )}
        </main>
      </div>

      {/* Mobil Alt Navigasyon Çubuğu (%15 sticky sınırı içinde, yalnızca yetkili sekmeler) */}
      <nav
        aria-label="Alt navigasyon"
        className="lg:hidden fixed bottom-0 left-0 right-0 z-30 bg-white/90 backdrop-blur-md border-t border-amber-200/60 h-16 px-2 flex items-center justify-around"
      >
        {navItems.slice(0, 5).map((item) => {
          const isActive = effectiveScreen === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => handleNavigate(item.id)}
              className={`min-h-[44px] flex-1 flex flex-col items-center justify-center gap-0.5 text-[11px] font-bold transition-colors ${
                isActive ? 'text-[#1E3A8A]' : 'text-slate-500 hover:text-slate-900'
              }`}
            >
              {item.icon}
              <span className="truncate max-w-[68px]">{item.label}</span>
            </button>
          );
        })}
      </nav>

      {photoModalJob && (
        <MotoIntakePhotosModal
          job={photoModalJob}
          onClose={() => setPhotoModalJob(null)}
          onSaved={(updated) => {
            setSnapshot(updated);
            setPhotoModalJob(null);
          }}
        />
      )}

      {printPayload && (
        <PrintModal
          payload={printPayload}
          settings={snapshot.settings}
          onClose={() => setPrintPayload(null)}
          onLoggedSnapshot={setSnapshot}
        />
      )}

      {whatsappJob && (
        <WhatsAppPromptModal
          job={whatsappJob}
          settings={snapshot.settings}
          includePrice={user.canSeePrices}
          onClose={() => setWhatsappJob(null)}
          onCompleted={(updated) => {
            setSnapshot(updated);
            setWhatsappJob(null);
          }}
        />
      )}

      {profileOpen && (
        <ProfileModal
          user={user}
          patronHasRecoveryKey={snapshot.patronHasRecoveryKey}
          patronRecoveryKeyCreatedAt={snapshot.patronRecoveryKeyCreatedAt}
          onClose={() => setProfileOpen(false)}
          onUpdated={setSnapshot}
        />
      )}

      {pendingRecoveryKey && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Patron Kurtarma Anahtarı"
          className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4"
        >
          <div className="bg-white rounded-2xl max-w-md w-full shadow-2xl border border-amber-200 overflow-hidden">
            <div className="px-5 py-4 bg-gradient-to-r from-[#1E3A8A] to-[#1D4ED8] text-white flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-white/15 flex items-center justify-center shrink-0">
                <ShieldCheck className="w-5 h-5" />
              </div>
              <div>
                <h3 className="text-base font-extrabold">
                  Tek Kullanımlık Patron Kurtarma Anahtarı
                </h3>
                <p className="text-xs text-blue-100">
                  Şifrenizi unutursanız yeni şifre oluşturmak için bu anahtarı kullanın
                </p>
              </div>
            </div>

            <div className="p-5 space-y-4">
              <div className="p-3 rounded-xl bg-amber-50 border border-amber-200 text-xs text-amber-950 leading-relaxed">
                <strong>Önemli:</strong> Güvenlik gereği bu anahtar sunucuda açık metin olarak saklanmaz ve <strong>bir daha gösterilmez</strong>. Lütfen kağıda yazın veya güvenli bir yere kaydedin. Her kullanımda otomatik olarak yenilenir.
              </div>

              <div className="p-4 rounded-xl bg-slate-900 text-center space-y-3">
                <div className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
                  Patron Kurtarma Anahtarınız
                </div>
                <div
                  data-testid="recovery-key-value"
                  className="font-mono-code text-lg sm:text-xl font-extrabold tracking-widest text-amber-300 select-all"
                >
                  {pendingRecoveryKey}
                </div>
                <div className="flex items-center justify-center gap-2 pt-1">
                  <button
                    type="button"
                    onClick={() => {
                      void navigator.clipboard
                        ?.writeText(pendingRecoveryKey)
                        .then(() => setCopiedVaultKey(true))
                        .catch(() => setCopiedVaultKey(false));
                    }}
                    className="min-h-[36px] px-3 rounded-lg bg-white/15 hover:bg-white/25 text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
                  >
                    {copiedVaultKey ? (
                      <Check className="w-3.5 h-3.5" />
                    ) : (
                      <Copy className="w-3.5 h-3.5" />
                    )}
                    {copiedVaultKey ? 'Kopyalandı' : 'Kopyala'}
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      const content = [
                        'EYÜPOĞULLARI MOTORSİKLET - PATRON KURTARMA ANAHTARI',
                        `Kullanıcı: ${snapshot.user.name} (${snapshot.user.code})`,
                        `Tarih: ${new Date().toLocaleString('tr-TR')}`,
                        '',
                        `KURTARMA ANAHTARI: ${pendingRecoveryKey}`,
                        '',
                        'Not: Bu anahtar tek kullanımlıktır. Giriş ekranındaki "Patron şifremi unuttum" butonundan yeni şifre belirleyebilirsiniz.',
                      ].join('\n');
                      const blob = new Blob([content], { type: 'text/plain;charset=utf-8' });
                      const url = URL.createObjectURL(blob);
                      const a = document.createElement('a');
                      a.href = url;
                      a.download = 'eyupogullari-patron-kurtarma-anahtari.txt';
                      a.click();
                      URL.revokeObjectURL(url);
                    }}
                    className="min-h-[36px] px-3 rounded-lg bg-white/15 hover:bg-white/25 text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
                  >
                    <Download className="w-3.5 h-3.5" />
                    TXT İndir
                  </button>
                </div>
              </div>

              <button
                type="button"
                onClick={() => {
                  setPendingRecoveryKey(null);
                  setCopiedVaultKey(false);
                }}
                className="w-full min-h-[46px] rounded-xl bg-[#1E3A8A] hover:bg-[#1D4ED8] text-white text-sm font-extrabold cursor-pointer"
              >
                Kurtarma Anahtarını Kaydettim
              </button>
            </div>
          </div>
        </div>
      )}

      {escExitOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Programı Kapat"
          className="fixed inset-0 z-50 bg-black/55 backdrop-blur-xs flex items-center justify-center p-4"
        >
          <div className="bg-white rounded-2xl max-w-md w-full shadow-2xl border border-amber-200 overflow-hidden">
            <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between bg-slate-50/80">
              <div className="flex items-center gap-2.5">
                <div className="w-9 h-9 rounded-xl bg-[#1E3A8A]/10 text-[#1E3A8A] flex items-center justify-center">
                  <Power className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-base font-extrabold text-slate-900">
                    Programı Kapat (ESC)
                  </h3>
                  <p className="text-xs text-slate-500">
                    Tekrar ESC tuşuna basarak veya onaylayarak çıkış yapabilirsiniz
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setEscExitOpen(false)}
                aria-label="Kapatma penceresini kapat"
                className="min-h-[40px] min-w-[40px] rounded-xl flex items-center justify-center text-slate-500 hover:bg-slate-200/70 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="p-5 space-y-4">
              <p className="text-xs sm:text-sm text-slate-700 leading-relaxed">
                Oturumunuz güvenle kapatılacak. Veritabanınız ana bilgisayarda arka planda kayıtlı kalmaya devam eder; telefon ve tabletler aynı Wi-Fi üzerinden bağlanmayı sürdürebilir.
              </p>
              <div className="flex flex-wrap items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setEscExitOpen(false)}
                  className="min-h-[42px] px-4 rounded-xl border border-slate-300 text-xs font-bold text-slate-700 hover:bg-slate-50 cursor-pointer"
                >
                  Vazgeç
                </button>
                <button
                  type="button"
                  onClick={handleCloseProgram}
                  className="min-h-[42px] px-4 rounded-xl bg-[#1E3A8A] hover:bg-[#1D4ED8] text-white text-xs font-extrabold inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <LogOut className="w-4 h-4" />
                  Programı Güvenle Kapat
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
