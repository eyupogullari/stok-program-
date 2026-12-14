import React from 'react';
import { Bike, BookOpen, ChevronRight, List, Plus, ScanBarcode } from 'lucide-react';
import type { AppDataSnapshot, JobStatus } from '../types/app';
import type { AppScreen } from './HeaderAndNav';
import { PendingApprovalsPanel } from './PendingApprovalsPanel';

interface TechnicianHomeProps {
  snapshot: AppDataSnapshot;
  onNavigate: (screen: AppScreen) => void;
  onSelectJobPhotos: (jobId: string) => void;
  onChangeJobStatus: (jobId: string, status: JobStatus) => void;
  onSnapshotChange: (snapshot: AppDataSnapshot) => void;
}

/**
 * Görsel 2: Teknisyen Görünümü
 * ÖNEMLİ KURAL: Teknisyene yalnızca yetki verilen aksiyonlar gösterilir;
 * yetki verilmeyen bölümler DOM'da hiç yokmuş gibi tamamen gizlenir.
 */
export const TechnicianHome: React.FC<TechnicianHomeProps> = ({
  snapshot,
  onNavigate,
  onSelectJobPhotos,
  onChangeJobStatus,
  onSnapshotChange,
}) => {
  const { user, jobs } = snapshot;
  const perms = user.permissions;

  const myJobs = jobs.filter(
    (j) =>
      j.technicianId === user.id ||
      j.technicianName.toLocaleLowerCase('tr-TR') === user.name.toLocaleLowerCase('tr-TR') ||
      perms.viewCustomers
  );

  const hasAnyAction = perms.scanBarcode || perms.addCustomer || perms.viewCustomers || perms.printForms;

  return (
    <div className="space-y-5">
      <div className="text-center sm:text-left">
        <h2 className="text-2xl font-extrabold text-slate-900">
          Hoşgeldin {user.name} (Teknisyen)
        </h2>
        <p className="text-sm text-slate-500 mt-1">
          Teknisyen görünümü · Sınırlı erişim · Yalnızca yetkili işlemlerin
        </p>
      </div>

      <PendingApprovalsPanel
        pendingEdits={snapshot.pendingEdits || []}
        role="technician"
        onSnapshotChange={onSnapshotChange}
      />

      {/* Yalnızca izin verilen aksiyon kartları — Görsel 2 */}
      {hasAnyAction && (
        <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
          {perms.scanBarcode && (
            <button
              type="button"
              onClick={() => onNavigate('stock')}
              className="bg-white/95 rounded-2xl border-2 border-[#0F766E] p-4 flex items-center gap-4 text-left hover:bg-teal-50/40 transition-colors shadow-xs"
            >
              <div className="w-14 h-14 rounded-2xl bg-teal-50 text-[#0F766E] flex items-center justify-center shrink-0">
                <ScanBarcode className="w-7 h-7" />
              </div>
              <div>
                <div className="text-base font-extrabold text-slate-900">Barkod Okut</div>
                <div className="text-xs text-slate-500">Parça/stok barkodunu tara</div>
              </div>
            </button>
          )}

          {perms.addCustomer && (
            <button
              type="button"
              onClick={() => onNavigate('new-job')}
              className="bg-white rounded-2xl border-2 border-[#1D4ED8] p-4 flex items-center gap-4 text-left hover:bg-blue-50/40 transition-colors shadow-xs"
            >
              <div className="w-14 h-14 rounded-2xl bg-[#DBEAFE] text-slate-900 flex items-center justify-center shrink-0">
                <Plus className="w-7 h-7" />
              </div>
              <div>
                <div className="text-base font-extrabold text-slate-900">Yeni Motor İşi</div>
                <div className="text-xs text-slate-500">Yeni servis kaydı oluştur</div>
              </div>
            </button>
          )}

          {(perms.viewCustomers || perms.printForms) && (
            <button
              type="button"
              onClick={() => onNavigate('customers-forms')}
              className="bg-white rounded-2xl border-2 border-slate-400 p-4 flex items-center gap-4 text-left hover:bg-slate-50 transition-colors shadow-xs"
            >
              <div className="w-14 h-14 rounded-2xl bg-slate-200 text-slate-700 flex items-center justify-center shrink-0">
                <List className="w-7 h-7" />
              </div>
              <div>
                <div className="text-base font-extrabold text-slate-900">Müşteri Listesi</div>
                <div className="text-xs text-slate-500">
                  Yetkili kayıtların · {myJobs.length} kayıt
                </div>
              </div>
            </button>
          )}
        </div>
      )}

      {/* Aktif İşlerim — Yalnızca viewJobs veya editJobs yetkisi varsa gösterilir */}
      {(perms.viewJobs || perms.editJobs) && (
        <section className="space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="text-lg font-extrabold text-slate-900">Aktif İşlerim</h3>
            {perms.viewCustomers && (
              <button
                type="button"
                onClick={() => onNavigate('customers-forms')}
                className="text-sm font-semibold text-slate-600 hover:text-slate-900"
              >
                Tümü
              </button>
            )}
          </div>

          {myJobs.length === 0 ? (
            <div className="bg-white rounded-2xl border border-slate-200 p-6 text-center text-sm text-slate-500">
              Üzerinize atanmış aktif iş bulunmuyor.
            </div>
          ) : (
            <div className="space-y-3">
              {myJobs.map((job) => (
                <div
                  key={job.id}
                  className="bg-white rounded-2xl border border-slate-200 p-4 shadow-xs flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                >
                  <div className="flex items-start sm:items-center gap-3.5 min-w-0">
                    <div className="w-11 h-11 rounded-xl bg-slate-100 text-slate-700 flex items-center justify-center shrink-0">
                      <Bike className="w-6 h-6" />
                    </div>
                    <div className="min-w-0">
                      <div className="text-sm font-extrabold text-slate-900">
                        {job.motorModel} ·{' '}
                        <span className="whitespace-nowrap">
                          Plaka: <span className="font-mono-code">{job.plate}</span>
                        </span>
                      </div>
                      <div className="text-xs text-slate-600 mt-0.5">
                        İş: {job.issueDescription || 'Genel Kontrol'} · Durum: {job.status}
                      </div>
                      {job.completedNotifiedAt && (
                        <div className="text-[11px] font-semibold text-emerald-700 mt-0.5">
                          WhatsApp bildirildi ·{' '}
                          {new Date(job.completedNotifiedAt).toLocaleDateString('tr-TR')}
                        </div>
                      )}
                      {user.canSeePrices && typeof job.price === 'number' && (
                        <div className="text-xs font-bold text-slate-800 mt-1 tabular-nums">
                          Satış Tutarı: {job.price.toLocaleString('tr-TR')} TL
                        </div>
                      )}
                    </div>
                  </div>

                  <div className="flex items-center gap-2 flex-wrap justify-end shrink-0">
                    {perms.editJobs && (
                      <>
                        <button
                          type="button"
                          onClick={() => onSelectJobPhotos(job.id)}
                          className="min-h-[36px] px-3 rounded-xl border border-slate-300 text-xs font-bold text-slate-700 hover:bg-slate-50"
                        >
                          Teslim Foto
                        </button>
                        <select
                          aria-label={`${job.plate} iş durumu`}
                          value={job.status}
                          onChange={(e) => onChangeJobStatus(job.id, e.target.value as JobStatus)}
                          className={`min-h-[36px] px-2.5 rounded-xl text-xs font-bold border-0 cursor-pointer ${
                            job.status === 'Tamamlandı'
                              ? 'bg-emerald-100 text-emerald-800'
                              : job.status === 'Devam Ediyor'
                                ? 'bg-blue-600 text-white'
                                : job.status === 'İptal'
                                  ? 'bg-red-100 text-red-800'
                                  : 'bg-amber-100 text-amber-900'
                          }`}
                        >
                          <option value="Beklemede">Beklemede</option>
                          <option value="Devam Ediyor">Devam Ediyor</option>
                          <option value="Tamamlandı">Tamamlandı</option>
                          <option value="İptal">İptal</option>
                        </select>
                      </>
                    )}

                    {!perms.editJobs && (
                      <span
                        className={`px-3 py-1 rounded-xl text-xs font-bold ${
                          job.status === 'Tamamlandı'
                            ? 'bg-emerald-100 text-emerald-800'
                            : job.status === 'Devam Ediyor'
                              ? 'bg-blue-600 text-white'
                              : 'bg-amber-100 text-amber-900'
                        }`}
                      >
                        {job.status}
                      </span>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>
      )}

      <button
        type="button"
        onClick={() => onNavigate('guide')}
        className="w-full bg-white/95 hover:border-amber-300 border border-slate-200 rounded-2xl p-4 flex items-center justify-between shadow-xs transition-colors"
      >
        <div className="flex items-center gap-3 min-w-0">
          <div className="w-10 h-10 rounded-xl bg-amber-50 text-amber-800 flex items-center justify-center shrink-0">
            <BookOpen className="w-5 h-5" />
          </div>
          <div className="text-left min-w-0">
            <div className="text-sm font-bold text-slate-900 truncate">
              Personel Kullanım Kütüphanesi
            </div>
            <div className="text-xs text-slate-500 truncate">
              Yalnızca size verilen yetkiler için yazılı &amp; görsel kullanım rehberi
            </div>
          </div>
        </div>
        <ChevronRight className="w-5 h-5 text-slate-400 shrink-0" />
      </button>
    </div>
  );
};
