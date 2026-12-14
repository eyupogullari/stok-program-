import React, { useState } from 'react';
import {
  Banknote,
  Bike,
  BookOpen,
  ChevronRight,
  ClipboardList,
  Download,
  KeyRound,
  ListChecks,
  Package,
  Percent,
  PlusSquare,
  ScanBarcode,
  Settings,
  UserPlus,
  Users,
  Wrench,
} from 'lucide-react';
import type { AppDataSnapshot } from '../types/app';
import { downloadWindowsSetupZipBlob } from '../utils/api';
import type { AppScreen } from './HeaderAndNav';
import { PendingApprovalsPanel } from './PendingApprovalsPanel';

interface PatronHomeProps {
  snapshot: AppDataSnapshot;
  onNavigate: (screen: AppScreen, options?: { focusSection?: string }) => void;
  onSnapshotChange: (snapshot: AppDataSnapshot) => void;
  onOpenProfile?: () => void;
}

export const PatronHome: React.FC<PatronHomeProps> = ({
  snapshot,
  onNavigate,
  onSnapshotChange,
  onOpenProfile,
}) => {
  const [downloadingZip, setDownloadingZip] = useState(false);
  const criticalCount = snapshot.parts.filter((p) => p.quantity <= p.minCritical).length;
  const activeJobsCount = snapshot.jobs.filter(
    (j) => j.status === 'Beklemede' || j.status === 'Devam Ediyor'
  ).length;
  const recentJobs = snapshot.jobs.slice(0, 3);

  const handleDownloadSetupZip = async () => {
    setDownloadingZip(true);
    try {
      const blob = await downloadWindowsSetupZipBlob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = 'Eyupogullari-Motorsiklet-Kurulum.zip';
      a.click();
      URL.revokeObjectURL(url);
    } finally {
      setDownloadingZip(false);
    }
  };

  return (
    <div className="space-y-5">
      {/* Başlık Satırı — Görsel 3 */}
      <div className="flex items-start justify-between gap-3">
        <div>
          <h2 className="text-2xl font-extrabold text-slate-900 tracking-tight">
            Hoşgeldin {snapshot.user.name}
          </h2>
          <p className="text-sm text-slate-500 mt-0.5">
            Yönetim paneli · Tam Erişim
          </p>
        </div>
        <span className="px-3 py-1 rounded-xl bg-blue-50 border border-blue-200 text-[#1E3A8A] text-xs font-extrabold tracking-wider shrink-0">
          PATRON
        </span>
      </div>

      {!snapshot.patronHasRecoveryKey && (
        <div className="p-3.5 rounded-2xl bg-amber-50 border border-amber-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-start gap-2.5 min-w-0">
            <div className="w-9 h-9 rounded-xl bg-amber-100 text-amber-800 flex items-center justify-center shrink-0">
              <KeyRound className="w-4 h-4" />
            </div>
            <div className="min-w-0">
              <div className="text-xs font-extrabold text-amber-950">
                Kurtarma Anahtarınız henüz oluşturulmadı
              </div>
              <p className="text-xs text-amber-800 mt-0.5">
                Patron şifrenizi unutmanız ihtimaline karşı tek kullanımlık kurtarma anahtarınızı hemen oluşturup saklayın.
              </p>
            </div>
          </div>
          {onOpenProfile && (
            <button
              type="button"
              onClick={onOpenProfile}
              className="min-h-[38px] px-3.5 rounded-xl bg-amber-700 hover:bg-amber-800 text-white text-xs font-bold shrink-0 cursor-pointer"
            >
              Kurtarma Anahtarı Oluştur
            </button>
          )}
        </div>
      )}

      <PendingApprovalsPanel
        pendingEdits={snapshot.pendingEdits || []}
        role="patron"
        onSnapshotChange={onSnapshotChange}
      />

      {/* 4 KPI Kartı */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
        <button
          type="button"
          onClick={() => onNavigate('customers-forms')}
          className="bg-white/95 rounded-2xl border border-slate-200/90 p-4 text-left hover:border-blue-300 transition-colors flex items-center gap-3.5 shadow-xs"
        >
          <div className="w-11 h-11 rounded-full bg-[#1E3A8A] text-white flex items-center justify-center shrink-0">
            <Users className="w-5 h-5" />
          </div>
          <div className="min-w-0">
            <div className="text-xs font-semibold text-slate-500">Müşteri</div>
            <div className="text-xl sm:text-2xl font-extrabold text-slate-900 tabular-nums">
              {snapshot.totalCustomersCount}
            </div>
            <div className="text-xs font-semibold text-emerald-600">
              {activeJobsCount} aktif kayıt
            </div>
          </div>
        </button>

        <button
          type="button"
          onClick={() => onNavigate('stock')}
          className="bg-white rounded-2xl border border-slate-200 p-4 text-left hover:border-blue-300 transition-colors flex items-center gap-3.5 shadow-xs"
        >
          <div className="w-11 h-11 rounded-full bg-[#1D4ED8] text-white flex items-center justify-center shrink-0">
            <Package className="w-5 h-5" />
          </div>
          <div className="min-w-0">
            <div className="text-xs font-semibold text-slate-500">Stok</div>
            <div className="text-xl sm:text-2xl font-extrabold text-slate-900 tabular-nums">
              {snapshot.parts.reduce((acc, p) => acc + p.quantity, 0)}
            </div>
            <div className="text-xs font-semibold text-amber-600">
              {criticalCount} kritik stok
            </div>
          </div>
        </button>

        <button
          type="button"
          onClick={() => onNavigate('reports')}
          className="bg-white rounded-2xl border border-slate-200 p-4 text-left hover:border-emerald-300 transition-colors flex items-center gap-3.5 shadow-xs"
        >
          <div className="w-11 h-11 rounded-full bg-[#16A34A] text-white flex items-center justify-center shrink-0">
            <Banknote className="w-5 h-5" />
          </div>
          <div className="min-w-0">
            <div className="text-xs font-semibold text-slate-500">Ciro</div>
            <div className="text-xl sm:text-2xl font-extrabold text-slate-900 tabular-nums truncate">
              ₺{(snapshot.monthlyTurnover || 0).toLocaleString('tr-TR')}
            </div>
            <div className="text-xs font-semibold text-emerald-600">
              Servis + Esnaf toplam
            </div>
          </div>
        </button>

        <button
          type="button"
          onClick={() => onNavigate('settings', { focusSection: 'technicians' })}
          className="bg-white rounded-2xl border border-slate-200 p-4 text-left hover:border-amber-300 transition-colors flex items-center gap-3.5 shadow-xs"
        >
          <div className="w-11 h-11 rounded-full bg-[#D97706] text-white flex items-center justify-center shrink-0">
            <Wrench className="w-5 h-5" />
          </div>
          <div className="min-w-0">
            <div className="text-xs font-semibold text-slate-500">Teknisyen</div>
            <div className="text-xl sm:text-2xl font-extrabold text-slate-900 tabular-nums">
              {snapshot.technicians.length}
            </div>
            <div className="text-xs font-semibold text-blue-600">
              {activeJobsCount} aktif iş
            </div>
          </div>
        </button>
      </div>

      {/* Hızlı İşlemler — Görsel 3 (3x2 Grid) */}
      <section>
        <div className="flex items-center justify-between mb-3">
          <h3 className="text-base font-bold text-slate-900">Hızlı İşlemler</h3>
          <button
            type="button"
            onClick={() => onNavigate('stock')}
            className="text-xs font-semibold text-slate-500 hover:text-slate-900 flex items-center gap-0.5"
          >
            Tümünü Gör <ChevronRight className="w-3.5 h-3.5" />
          </button>
        </div>

        <div className="grid grid-cols-3 lg:grid-cols-6 gap-3">
          <button
            type="button"
            onClick={() => onNavigate('stock')}
            className="bg-white/95 rounded-2xl border border-slate-200/90 p-3.5 min-h-[92px] flex flex-col items-center justify-center gap-2 hover:border-blue-400 transition-colors shadow-xs"
          >
            <ScanBarcode className="w-7 h-7 text-[#1E3A8A]" />
            <span className="text-xs font-bold text-slate-800 text-center">Barkod Okut</span>
          </button>

          <button
            type="button"
            onClick={() => onNavigate('new-job')}
            className="bg-white/95 rounded-2xl border border-slate-200/90 p-3.5 min-h-[92px] flex flex-col items-center justify-center gap-2 hover:border-blue-400 transition-colors shadow-xs"
          >
            <Bike className="w-7 h-7 text-[#1E3A8A]" />
            <span className="text-xs font-bold text-slate-800 text-center">Yeni Motor İşi</span>
          </button>

          <button
            type="button"
            onClick={() => onNavigate('stock', { focusSection: 'add-part' })}
            className="bg-white rounded-2xl border border-slate-200 p-3.5 min-h-[92px] flex flex-col items-center justify-center gap-2 hover:border-blue-400 transition-colors shadow-xs"
          >
            <PlusSquare className="w-7 h-7 text-[#1D4ED8]" />
            <span className="text-xs font-bold text-slate-800 text-center">Stok Ekle</span>
          </button>

          <button
            type="button"
            onClick={() => onNavigate('stock', { focusSection: 'bulk-raise' })}
            className="bg-white rounded-2xl border border-slate-200 p-3.5 min-h-[92px] flex flex-col items-center justify-center gap-2 hover:border-amber-400 transition-colors shadow-xs"
          >
            <Percent className="w-7 h-7 text-[#D97706]" />
            <span className="text-xs font-bold text-slate-800 text-center">Toplu Zam</span>
          </button>

          <button
            type="button"
            onClick={() => onNavigate('customers-forms')}
            className="bg-white rounded-2xl border border-slate-200 p-3.5 min-h-[92px] flex flex-col items-center justify-center gap-2 hover:border-emerald-400 transition-colors shadow-xs"
          >
            <Users className="w-7 h-7 text-[#16A34A]" />
            <span className="text-xs font-bold text-slate-800 text-center">Müşteri Listesi</span>
          </button>

          <button
            type="button"
            onClick={() => onNavigate('parts-search')}
            className="bg-white rounded-2xl border border-slate-200 p-3.5 min-h-[92px] flex flex-col items-center justify-center gap-2 hover:border-blue-400 transition-colors shadow-xs"
          >
            <ListChecks className="w-7 h-7 text-[#1D4ED8]" />
            <span className="text-xs font-bold text-slate-800 text-center">Stok Listesi</span>
          </button>
        </div>
      </section>

      {/* Müşteri Listesi Özeti — Görsel 3 */}
      <section className="bg-white rounded-2xl border border-slate-200 overflow-hidden shadow-xs">
        <div className="px-4 py-3 border-b border-slate-100 flex items-center justify-between">
          <h3 className="text-base font-bold text-slate-900">Müşteri Listesi</h3>
          <button
            type="button"
            onClick={() => onNavigate('customers-forms')}
            className="text-xs font-semibold text-slate-500 hover:text-slate-900 flex items-center gap-0.5"
          >
            Tümünü Gör <ChevronRight className="w-3.5 h-3.5" />
          </button>
        </div>

        <div className="grid grid-cols-12 px-4 py-2 bg-slate-50 text-[11px] font-bold text-slate-500 uppercase tracking-wider border-b border-slate-100">
          <div className="col-span-5">Müşteri</div>
          <div className="col-span-4">Plaka & Model</div>
          <div className="col-span-3 text-right">Durum</div>
        </div>

        <div className="divide-y divide-slate-100">
          {recentJobs.map((job) => {
            const initials = job.customerName
              .split(' ')
              .map((w) => w[0])
              .join('')
              .slice(0, 2)
              .toUpperCase();
            return (
              <button
                key={job.id}
                type="button"
                onClick={() => onNavigate('customers-forms')}
                className="w-full grid grid-cols-12 items-center px-4 py-3 hover:bg-slate-50 transition-colors text-left gap-2"
              >
                <div className="col-span-5 flex items-center gap-2.5 min-w-0">
                  <span className="w-9 h-9 rounded-full bg-[#1E3A8A] text-white text-xs font-bold flex items-center justify-center shrink-0">
                    {initials}
                  </span>
                  <span className="text-sm font-bold text-slate-900 truncate">
                    {job.customerName}
                  </span>
                </div>
                <div className="col-span-4 min-w-0">
                  <div className="text-xs font-semibold text-slate-800 font-mono-code truncate">
                    {job.plate}
                  </div>
                  <div className="text-xs text-slate-500 truncate">
                    {job.motorModel}
                  </div>
                </div>
                <div className="col-span-3 flex justify-end">
                  <span
                    className={`px-2.5 py-1 rounded-full text-xs font-bold ${
                      job.status === 'Tamamlandı'
                        ? 'bg-emerald-100 text-emerald-800'
                        : job.status === 'Devam Ediyor'
                          ? 'bg-blue-100 text-blue-800'
                          : job.status === 'İptal'
                            ? 'bg-red-100 text-red-800'
                            : 'bg-amber-100 text-amber-800'
                    }`}
                  >
                    {job.status}
                  </span>
                </div>
              </button>
            );
          })}
        </div>
      </section>

      {/* Alt İkili Kart: Ayarlar + Teknisyen Ekle — Görsel 3 */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <button
          type="button"
          onClick={() => onNavigate('settings')}
          className="bg-[#E5E7EB] hover:bg-slate-300 transition-colors rounded-2xl p-4 flex items-center gap-3.5 text-left min-h-[68px]"
        >
          <div className="w-10 h-10 rounded-xl bg-white/80 flex items-center justify-center text-slate-700 shrink-0">
            <Settings className="w-5 h-5" />
          </div>
          <div>
            <div className="text-sm font-bold text-slate-900">Ayarlar</div>
            <div className="text-xs text-slate-600">Yazıcı, ücretler ve yedekleme</div>
          </div>
        </button>

        <button
          type="button"
          onClick={() => onNavigate('settings', { focusSection: 'technicians' })}
          className="bg-gradient-to-r from-[#1E3A8A] to-[#1D4ED8] hover:brightness-110 transition-all rounded-2xl p-4 flex items-center gap-3.5 text-left text-white min-h-[68px] shadow-xs"
        >
          <div className="w-10 h-10 rounded-xl bg-white/15 flex items-center justify-center text-white shrink-0">
            <UserPlus className="w-5 h-5" />
          </div>
          <div>
            <div className="text-sm font-bold">Teknisyen Ekle</div>
            <div className="text-xs text-blue-100">Yeni ekip üyesi ve yetki ver</div>
          </div>
        </button>
      </div>

      {/* Esnaf İskonto / Toptancı Defteri & İşlem Geçmişi Kısa Erişim */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <button
          type="button"
          onClick={() => onNavigate('esnaf')}
          className="w-full bg-white/95 hover:border-blue-400 border border-slate-200/90 rounded-2xl p-4 flex items-center justify-between shadow-xs transition-colors"
        >
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-10 h-10 rounded-xl bg-blue-50 text-[#1D4ED8] flex items-center justify-center shrink-0">
              <ClipboardList className="w-5 h-5" />
            </div>
            <div className="text-left min-w-0">
              <div className="text-sm font-bold text-slate-900 truncate">
                Esnaf İskonto & Veresiye
              </div>
              <div className="text-xs text-slate-500 truncate">
                Zarar-korumalı esnaf indirimi ve veresiye takibi
              </div>
            </div>
          </div>
          <ChevronRight className="w-5 h-5 text-slate-400 shrink-0" />
        </button>

        <button
          type="button"
          onClick={() => onNavigate('logs')}
          className="w-full bg-white/95 hover:border-amber-300 border border-slate-200/90 rounded-2xl p-4 flex items-center justify-between shadow-xs transition-colors"
        >
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-10 h-10 rounded-xl bg-amber-50 text-[#B45309] flex items-center justify-center shrink-0">
              <ListChecks className="w-5 h-5" />
            </div>
            <div className="text-left min-w-0">
              <div className="text-sm font-bold text-slate-900 truncate">
                İşlem Geçmişi (Loglar)
              </div>
              <div className="text-xs text-slate-500 truncate">
                Kim, ne zaman, hangi işlemi yaptı? ({snapshot.logs.length} kayıt)
              </div>
            </div>
          </div>
          <ChevronRight className="w-5 h-5 text-slate-400 shrink-0" />
        </button>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <button
          type="button"
          onClick={() => onNavigate('guide')}
          className="w-full bg-white/95 hover:border-blue-300 border border-slate-200/90 rounded-2xl p-4 flex items-center justify-between shadow-xs transition-colors"
        >
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-10 h-10 rounded-xl bg-blue-50 text-[#1E3A8A] flex items-center justify-center shrink-0">
              <BookOpen className="w-5 h-5" />
            </div>
            <div className="text-left min-w-0">
              <div className="text-sm font-bold text-slate-900 truncate">
                Patron Kullanım Kitabı &amp; Cihaz Bağlantı Kütüphanesi
              </div>
              <div className="text-xs text-slate-500 truncate">
                PC kurulumu, telefon/tablet bağlantısı ve tüm modüllerin yazılı/görsel rehberi
              </div>
            </div>
          </div>
          <ChevronRight className="w-5 h-5 text-slate-400 shrink-0" />
        </button>

        <button
          type="button"
          disabled={downloadingZip}
          onClick={() => void handleDownloadSetupZip()}
          className="w-full bg-emerald-50/70 hover:bg-emerald-100/70 hover:border-emerald-400 border border-emerald-200 rounded-2xl p-4 flex items-center justify-between shadow-xs transition-colors disabled:opacity-60 cursor-pointer"
        >
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-10 h-10 rounded-xl bg-emerald-600 text-white flex items-center justify-center shrink-0">
              <Download className="w-5 h-5" />
            </div>
            <div className="text-left min-w-0">
              <div className="text-sm font-extrabold text-emerald-950 truncate">
                {downloadingZip
                  ? 'Kurulum ZIP Paketi Hazırlanıyor...'
                  : 'Windows Setup Paketi İndir (.zip)'}
              </div>
              <div className="text-xs text-emerald-800 truncate">
                Ana PC kurulumu: ZIP çıkar → kurulum\1-KURULUM-VE-BASLAT.bat
              </div>
            </div>
          </div>
          <ChevronRight className="w-5 h-5 text-emerald-700 shrink-0" />
        </button>
      </div>
    </div>
  );
};
