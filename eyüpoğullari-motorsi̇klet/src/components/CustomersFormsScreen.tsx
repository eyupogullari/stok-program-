import React, { useState } from 'react';
import {
  AlertTriangle,
  Camera,
  CheckCircle2,
  FileText,
  MessageCircle,
  Pencil,
  Printer,
  Search,
  X,
} from 'lucide-react';
import type {
  AppDataSnapshot,
  FormPrintMode,
  JobStatus,
  ServiceJob,
} from '../types/app';
import { updateJobApi, updateJobStatusApi } from '../utils/api';
import { countJobStatuses } from '../utils/pricing';
import { PendingApprovalsPanel } from './PendingApprovalsPanel';
import type { PrintPayload } from './PrintModal';

interface CustomersFormsScreenProps {
  snapshot: AppDataSnapshot;
  onSnapshotChange: (snapshot: AppDataSnapshot) => void;
  onOpenPhotos: (job: ServiceJob) => void;
  onRequestWhatsAppComplete: (job: ServiceJob) => void;
  onPrint: (payload: PrintPayload) => void;
}

type FilterOption = 'TÜMÜ' | JobStatus;

/**
 * Görsel 10: Müşteri & Formlar
 * - Patron doğrudan müşteri/servis kaydını düzenler; teknisyene düzenleme yetkisi verilse bile
 *   yaptığı değişiklik Patron onay kuyruğuna düşer.
 * - Durum 'Tamamlandı' yapıldığında WhatsApp bilgilendirme onayı açılır.
 * - 1. KABUL FORMU ve 2. FORM GETİRMEDİ aktif çıktı verir.
 */
export const CustomersFormsScreen: React.FC<CustomersFormsScreenProps> = ({
  snapshot,
  onSnapshotChange,
  onOpenPhotos,
  onRequestWhatsAppComplete,
  onPrint,
}) => {
  const { user, jobs, pendingEdits, technicians, settings } = snapshot;
  const isPatron = user.role === 'patron';
  const canPrint = isPatron || user.permissions.printForms;
  const canEdit = isPatron || user.permissions.editJobs;

  const [search, setSearch] = useState('');
  const [filter, setFilter] = useState<FilterOption>('TÜMÜ');
  const [selectedFormJobId, setSelectedFormJobId] = useState<string>(jobs[0]?.id || '');
  const [printMode, setPrintMode] = useState<FormPrintMode>(settings.formPrintMode || 'two-part-a4');
  const [notice, setNotice] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  // Edit Job Modal state
  const [editingJob, setEditingJob] = useState<ServiceJob | null>(null);
  const [editName, setEditName] = useState('');
  const [editTcNo, setEditTcNo] = useState('');
  const [editPhone, setEditPhone] = useState('');
  const [editPlate, setEditPlate] = useState('');
  const [editChassis, setEditChassis] = useState('');
  const [editModel, setEditModel] = useState('');
  const [editKm, setEditKm] = useState('');
  const [editDamage, setEditDamage] = useState('');
  const [editPrice, setEditPrice] = useState('0');
  const [editDeliveryDate, setEditDeliveryDate] = useState('');
  const [editIssue, setEditIssue] = useState('');
  const [editStatus, setEditStatus] = useState<JobStatus>('Beklemede');
  const [editTechId, setEditTechId] = useState('');
  const [savingEdit, setSavingEdit] = useState(false);

  const counts = countJobStatuses(jobs);
  const filterOptions: Array<{ value: FilterOption; label: string; count: number }> = [
    { value: 'TÜMÜ', label: 'TÜMÜ', count: counts.all },
    { value: 'Beklemede', label: 'BEKLİYOR', count: counts.waiting },
    { value: 'Devam Ediyor', label: 'YAPILIYOR', count: counts.inProgress },
    { value: 'Tamamlandı', label: 'TAMAMLANDI', count: counts.completed },
    { value: 'İptal', label: 'İPTAL', count: counts.cancelled },
  ];

  const filteredJobs = jobs.filter((job) => {
    const matchesStatus = filter === 'TÜMÜ' || job.status === filter;
    if (!matchesStatus) return false;
    if (!search.trim()) return true;
    const q = search.toLocaleLowerCase('tr-TR');
    return (
      job.customerName.toLocaleLowerCase('tr-TR').includes(q) ||
      job.plate.toLocaleLowerCase('tr-TR').includes(q) ||
      job.motorModel.toLocaleLowerCase('tr-TR').includes(q) ||
      job.chassisNo.toLocaleLowerCase('tr-TR').includes(q)
    );
  });

  const selectedFormJob = jobs.find((j) => j.id === selectedFormJobId) || jobs[0];

  const handleStatusChange = async (job: ServiceJob, nextStatus: JobStatus) => {
    if (nextStatus === 'Tamamlandı' && job.status !== 'Tamamlandı') {
      onRequestWhatsAppComplete(job);
      return;
    }
    const updated = await updateJobStatusApi(job.id, nextStatus);
    onSnapshotChange(updated);
  };

  const openEditModal = (job: ServiceJob) => {
    if (!canEdit) return;
    setError(null);
    setEditingJob(job);
    setEditName(job.customerName);
    setEditTcNo(job.customerTcNo || '');
    setEditPhone(job.phone);
    setEditPlate(job.plate);
    setEditChassis(job.chassisNo);
    setEditModel(job.motorModel);
    setEditKm(job.initialKm || '');
    setEditDamage(job.existingDamageNote || '');
    setEditPrice(String(job.price ?? 0));
    setEditDeliveryDate(job.deliveryDate);
    setEditIssue(job.issueDescription);
    setEditStatus(job.status);
    setEditTechId(job.technicianId);
  };

  const handleSaveJobEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingJob) return;
    setError(null);
    setSavingEdit(true);
    try {
      const matchedTech = technicians.find((t) => t.id === editTechId);
      const result = await updateJobApi(editingJob.id, {
        customerName: editName.trim(),
        customerTcNo: editTcNo.trim(),
        phone: editPhone.trim(),
        plate: editPlate.trim(),
        chassisNo: editChassis.trim(),
        motorModel: editModel.trim(),
        initialKm: editKm.trim(),
        existingDamageNote: editDamage.trim(),
        deliveryDate: editDeliveryDate,
        issueDescription: editIssue.trim(),
        status: editStatus,
        ...(user.canSeePrices ? { price: Number(editPrice || 0) } : {}),
        ...(isPatron && editTechId
          ? {
              technicianId: editTechId,
              technicianName: matchedTech?.name || editingJob.technicianName,
            }
          : {}),
      });
      onSnapshotChange(result.snapshot);
      setEditingJob(null);
      setNotice(
        result.mode === 'pending_approval'
          ? 'Müşteri/iş değişiklik talebiniz Patron onayına gönderildi. Onaylanana kadar mevcut kayıt korunacaktır.'
          : 'Müşteri ve servis kaydı güncellendi.'
      );
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setSavingEdit(false);
    }
  };

  return (
    <div className="space-y-5">
      <PendingApprovalsPanel
        pendingEdits={pendingEdits}
        role={user.role}
        filterType="job"
        onSnapshotChange={onSnapshotChange}
      />

      {notice && (
        <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-xs font-semibold text-emerald-800">
          {notice}
        </div>
      )}
      {error && (
        <div
          role="alert"
          className="p-3 rounded-xl bg-red-50 border border-red-200 text-xs font-semibold text-red-700"
        >
          {error}
        </div>
      )}

      {/* Arama Çubuğu */}
      <div className="relative">
        <Search className="w-5 h-5 text-slate-400 absolute left-3.5 top-3" />
        <input
          type="text"
          aria-label="Müşteri Ara"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Müşteri Ara (Ad, Plaka, Model, Şase)"
          className="w-full min-h-[46px] pl-11 pr-4 rounded-2xl bg-white border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-[#1D4ED8]"
        />
      </div>

      {/* Sayılı Filtre Çubuğu */}
      <div className="flex flex-wrap gap-2">
        {filterOptions.map((opt) => (
          <button
            key={opt.value}
            type="button"
            onClick={() => setFilter(opt.value)}
            className={`min-h-[38px] px-3.5 rounded-xl text-xs font-extrabold tracking-wide transition-colors ${
              filter === opt.value
                ? 'bg-[#1D4ED8] text-white'
                : 'bg-white border border-slate-200 text-slate-700 hover:bg-slate-50'
            }`}
          >
            {opt.label} ({opt.count})
          </button>
        ))}
      </div>

      {/* Müşteri Listesi */}
      <section className="space-y-2.5">
        <h3 className="text-xs font-extrabold text-slate-500 uppercase tracking-wider">
          Müşteri Listesi ({filteredJobs.length})
        </h3>

        {filteredJobs.length === 0 ? (
          <div className="bg-white rounded-2xl border border-slate-200 p-6 text-center text-sm text-slate-500">
            Bu filtreye uygun kayıt bulunamadı.
          </div>
        ) : (
          <div className="bg-white rounded-2xl border border-slate-200 divide-y divide-slate-100 overflow-hidden shadow-xs">
            {filteredJobs.map((job, idx) => {
              const initials = job.customerName
                .split(' ')
                .map((w) => w[0])
                .join('')
                .slice(0, 2)
                .toUpperCase();
              const photoCount = [
                job.photos.front,
                job.photos.left,
                job.photos.right,
                job.photos.back,
              ].filter(Boolean).length;
              const hasPending = pendingEdits.some(
                (pe) => pe.targetType === 'job' && pe.targetId === job.id
              );

              return (
                <div
                  key={job.id}
                  className="p-4 flex flex-col lg:flex-row lg:items-center justify-between gap-3"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <span
                      className={`w-11 h-11 rounded-full text-white text-sm font-extrabold flex items-center justify-center shrink-0 ${
                        idx % 2 === 0 ? 'bg-[#1D4ED8]' : 'bg-[#0F766E]'
                      }`}
                    >
                      {initials}
                    </span>
                    <div className="min-w-0">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="text-base font-extrabold text-slate-900 truncate">
                          {job.customerName}
                        </span>
                        {job.completedNotifiedAt && (
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-emerald-50 border border-emerald-200 text-emerald-800 text-[10px] font-bold">
                            <CheckCircle2 className="w-3 h-3" />
                            WhatsApp Bildirildi ·{' '}
                            {new Date(job.completedNotifiedAt).toLocaleDateString('tr-TR')}
                          </span>
                        )}
                        {hasPending && (
                          <span className="px-2 py-0.5 rounded-md bg-amber-50 border border-amber-300 text-amber-900 text-[10px] font-bold">
                            Patron Onayı Bekliyor
                          </span>
                        )}
                      </div>
                      <div className="text-xs text-slate-600 font-mono-code truncate">
                        {job.plate} · {job.motorModel}
                        {job.phone ? ` · ${job.phone}` : ''}
                      </div>
                      <div className="text-[11px] text-slate-500 mt-0.5">
                        Teslim Foto: {photoCount}/4
                        {job.initialKm ? ` · ${job.initialKm} KM` : ''}
                        {user.canSeePrices && typeof job.price === 'number'
                          ? ` · Tutar: ${job.price.toLocaleString('tr-TR')} TL`
                          : ''}
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center gap-2 flex-wrap justify-end shrink-0">
                    {canEdit ? (
                      <select
                        aria-label={`${job.customerName} durumu`}
                        value={job.status}
                        onChange={(e) =>
                          void handleStatusChange(job, e.target.value as JobStatus)
                        }
                        className={`min-h-[36px] px-2.5 rounded-lg text-xs font-bold border-0 ${
                          job.status === 'Tamamlandı'
                            ? 'bg-emerald-100 text-emerald-800'
                            : job.status === 'Devam Ediyor'
                              ? 'bg-blue-100 text-blue-800'
                              : job.status === 'İptal'
                                ? 'bg-red-100 text-red-800'
                                : 'bg-amber-100 text-amber-800'
                        }`}
                      >
                        <option value="Beklemede">Bekliyor</option>
                        <option value="Devam Ediyor">Yapılıyor</option>
                        <option value="Tamamlandı">Tamamlandı</option>
                        <option value="İptal">İptal</option>
                      </select>
                    ) : (
                      <span className="px-2.5 py-1 rounded-lg bg-slate-100 text-slate-700 text-xs font-bold">
                        {job.status}
                      </span>
                    )}

                    {canEdit && (
                      <button
                        type="button"
                        aria-label={`${job.customerName} kaydını düzenle`}
                        onClick={() => openEditModal(job)}
                        className="min-h-[38px] px-3 rounded-xl border border-slate-300 text-xs font-bold text-slate-800 hover:bg-blue-50 hover:border-blue-300 hover:text-[#1D4ED8] inline-flex items-center gap-1"
                      >
                        <Pencil className="w-3.5 h-3.5" />
                        Düzenle
                      </button>
                    )}

                    {canEdit && job.status === 'Tamamlandı' && (
                      <button
                        type="button"
                        onClick={() => onRequestWhatsAppComplete(job)}
                        title="WhatsApp Müşteri Bildirimi Gönder"
                        className="min-h-[38px] px-2.5 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-bold hover:bg-emerald-100 inline-flex items-center gap-1"
                      >
                        <MessageCircle className="w-3.5 h-3.5" />
                        WhatsApp
                      </button>
                    )}

                    {canEdit && (
                      <button
                        type="button"
                        onClick={() => onOpenPhotos(job)}
                        className="min-h-[38px] px-3 rounded-xl border border-slate-300 text-xs font-bold text-slate-800 hover:bg-slate-50 inline-flex items-center gap-1"
                      >
                        <Camera className="w-3.5 h-3.5" />
                        Detay / Foto
                      </button>
                    )}

                    {canPrint && (
                      <button
                        type="button"
                        onClick={() => {
                          setSelectedFormJobId(job.id);
                          onPrint({ type: 'kabul', job, settings, printMode });
                        }}
                        className="min-h-[38px] px-3 rounded-xl bg-[#1D4ED8] text-white text-xs font-bold hover:bg-[#1E40AF]"
                      >
                        Form
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>

      {/* FORMLAR Bölümü */}
      {canPrint && (
        <section className="bg-white rounded-2xl border border-slate-200 p-5 shadow-xs space-y-3.5">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <div className="text-xs font-extrabold text-slate-500 uppercase tracking-wider">
              Formlar ({settings.formPrinterName || settings.formPrinter})
            </div>
            <div className="flex items-center gap-1.5 flex-wrap">
              {(
                [
                  { id: 'two-part-a4', label: '2 Parça / Yarım A4' },
                  { id: 'full-a4', label: 'Tek Tam A4' },
                  { id: 'thermal-80mm', label: 'Termal 80mm' },
                ] as const
              ).map((m) => (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => setPrintMode(m.id)}
                  className={`px-2.5 py-1 rounded-lg text-[11px] font-bold border transition-colors ${
                    printMode === m.id
                      ? 'bg-slate-900 text-white border-slate-900'
                      : 'bg-slate-50 text-slate-600 border-slate-200 hover:bg-slate-100'
                  }`}
                >
                  {m.label}
                </button>
              ))}
            </div>
          </div>

          <div className="flex flex-col sm:flex-row sm:items-center gap-2">
            <label htmlFor="form-customer-select" className="text-sm font-bold text-slate-800 shrink-0">
              Müşteri Seç
            </label>
            <select
              id="form-customer-select"
              value={selectedFormJob?.id || ''}
              onChange={(e) => setSelectedFormJobId(e.target.value)}
              className="flex-1 min-h-[42px] px-3.5 rounded-xl border border-slate-300 text-sm bg-white"
            >
              {jobs.map((j) => (
                <option key={j.id} value={j.id}>
                  {j.customerName} — {j.plate} ({j.motorModel})
                </option>
              ))}
            </select>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <button
              type="button"
              disabled={!selectedFormJob}
              onClick={() =>
                selectedFormJob &&
                onPrint({ type: 'kabul', job: selectedFormJob, settings, printMode })
              }
              className="min-h-[48px] px-4 rounded-xl bg-[#1D4ED8] hover:bg-[#1E40AF] text-white font-bold text-sm flex items-center justify-center gap-2 disabled:opacity-50"
            >
              <Printer className="w-4 h-4" />
              1. KABUL FORMU Yazdır
            </button>

            <button
              type="button"
              disabled={!selectedFormJob}
              onClick={() =>
                selectedFormJob &&
                onPrint({ type: 'kayip', job: selectedFormJob, settings, printMode })
              }
              className="min-h-[48px] px-4 rounded-xl bg-[#1E293B] hover:bg-[#0F172A] text-white font-bold text-sm flex items-center justify-center gap-2 disabled:opacity-50"
            >
              <FileText className="w-4 h-4" />
              2. FORM GETİRMEDİ (Kayıp Beyanı Yazdır)
            </button>
          </div>

          <div className="bg-[#FEF3C7] border border-[#FCD34D] rounded-xl p-3 flex items-start gap-2.5 text-xs text-amber-950">
            <AlertTriangle className="w-4 h-4 text-amber-700 shrink-0 mt-0.5" />
            <span>
              <strong>Yasal Koruma:</strong> 1. Kabul Formu, A4 kağıdına 2 parça (üst: Müşteri Nüshası, alt: Servis Nüshası) ve giriş + çıkış çift imzalı olarak basılır. Müşteri form getirmediğinde 2. Form ile kayıp beyanı ve teslim imzası alınır.
            </span>
          </div>
        </section>
      )}

      {/* Müşteri / Servis Kaydı Düzenleme Modalı */}
      {editingJob && canEdit && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Müşteri Kaydını Düzenle"
          className="fixed inset-0 z-50 bg-slate-950/50 backdrop-blur-xs flex items-center justify-center p-4"
        >
          <form
            onSubmit={handleSaveJobEdit}
            className="w-full max-w-2xl bg-white rounded-3xl border border-slate-200 shadow-xl overflow-hidden"
          >
            <div className="px-5 py-4 border-b border-slate-100 flex items-center justify-between">
              <div>
                <h3 className="text-base font-extrabold text-slate-900">
                  Müşteri & Servis Kaydını Düzenle
                </h3>
                {!isPatron && (
                  <p className="text-xs text-amber-700 font-semibold mt-0.5">
                    Düzenleme yetkiniz olsa da değişiklikler Patron onayından sonra yayınlanır.
                  </p>
                )}
              </div>
              <button
                type="button"
                aria-label="Düzenlemeyi kapat"
                onClick={() => setEditingJob(null)}
                className="min-h-[40px] min-w-[40px] rounded-xl flex items-center justify-center text-slate-500 hover:bg-slate-100"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-5 space-y-3 max-h-[75vh] overflow-y-auto">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-slate-600 mb-1">
                    Müşteri Adı Soyadı
                  </label>
                  <input
                    required
                    value={editName}
                    onChange={(e) => setEditName(e.target.value)}
                    className="w-full min-h-[42px] px-3 rounded-xl border border-slate-300 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-600 mb-1">
                    Telefon
                  </label>
                  <input
                    value={editPhone}
                    onChange={(e) => setEditPhone(e.target.value)}
                    className="w-full min-h-[42px] px-3 rounded-xl border border-slate-300 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-600 mb-1">
                    T.C. Kimlik No
                  </label>
                  <input
                    value={editTcNo}
                    onChange={(e) => setEditTcNo(e.target.value)}
                    className="w-full min-h-[42px] px-3 rounded-xl border border-slate-300 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-600 mb-1">
                    Plaka
                  </label>
                  <input
                    required
                    value={editPlate}
                    onChange={(e) => setEditPlate(e.target.value)}
                    className="w-full min-h-[42px] px-3 rounded-xl border border-slate-300 text-sm font-mono-code"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-600 mb-1">
                    Şase No
                  </label>
                  <input
                    value={editChassis}
                    onChange={(e) => setEditChassis(e.target.value)}
                    className="w-full min-h-[42px] px-3 rounded-xl border border-slate-300 text-sm font-mono-code"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-600 mb-1">
                    Motor Modeli
                  </label>
                  <input
                    required
                    value={editModel}
                    onChange={(e) => setEditModel(e.target.value)}
                    className="w-full min-h-[42px] px-3 rounded-xl border border-slate-300 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-600 mb-1">
                    Giriş Kilometresi
                  </label>
                  <input
                    value={editKm}
                    onChange={(e) => setEditKm(e.target.value)}
                    className="w-full min-h-[42px] px-3 rounded-xl border border-slate-300 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-600 mb-1">
                    Tahmini Teslim Tarihi
                  </label>
                  <input
                    type="date"
                    value={editDeliveryDate}
                    onChange={(e) => setEditDeliveryDate(e.target.value)}
                    className="w-full min-h-[42px] px-3 rounded-xl border border-slate-300 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-600 mb-1">
                    İş Durumu
                  </label>
                  <select
                    value={editStatus}
                    onChange={(e) => setEditStatus(e.target.value as JobStatus)}
                    className="w-full min-h-[42px] px-3 rounded-xl border border-slate-300 text-sm bg-white"
                  >
                    <option value="Beklemede">Beklemede</option>
                    <option value="Devam Ediyor">Devam Ediyor</option>
                    <option value="Tamamlandı">Tamamlandı</option>
                    <option value="İptal">İptal</option>
                  </select>
                </div>
                {user.canSeePrices && (
                  <div>
                    <label className="block text-xs font-bold text-slate-600 mb-1">
                      İşlem Ücreti (TL)
                    </label>
                    <input
                      type="number"
                      min={0}
                      value={editPrice}
                      onChange={(e) => setEditPrice(e.target.value)}
                      className="w-full min-h-[42px] px-3 rounded-xl border border-slate-300 text-sm tabular-nums"
                    />
                  </div>
                )}
                {isPatron && technicians.length > 0 && (
                  <div>
                    <label className="block text-xs font-bold text-slate-600 mb-1">
                      Atanan Teknisyen
                    </label>
                    <select
                      value={editTechId}
                      onChange={(e) => setEditTechId(e.target.value)}
                      className="w-full min-h-[42px] px-3 rounded-xl border border-slate-300 text-sm bg-white"
                    >
                      <option value={editingJob.technicianId}>
                        {editingJob.technicianName}
                      </option>
                      {technicians
                        .filter((t) => t.id !== editingJob.technicianId)
                        .map((t) => (
                          <option key={t.id} value={t.id}>
                            {t.name} ({t.code})
                          </option>
                        ))}
                    </select>
                  </div>
                )}
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-600 mb-1">
                  Mevcut Hasar / Kaporta Notu
                </label>
                <input
                  value={editDamage}
                  onChange={(e) => setEditDamage(e.target.value)}
                  className="w-full min-h-[42px] px-3 rounded-xl border border-slate-300 text-sm"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-600 mb-1">
                  Şikayet / Yapılacak İşlem
                </label>
                <textarea
                  rows={3}
                  value={editIssue}
                  onChange={(e) => setEditIssue(e.target.value)}
                  className="w-full p-3 rounded-xl border border-slate-300 text-sm"
                />
              </div>
            </div>

            <div className="px-5 py-4 border-t border-slate-100 flex items-center justify-end gap-2 bg-slate-50">
              <button
                type="button"
                onClick={() => setEditingJob(null)}
                className="min-h-[42px] px-4 rounded-xl border border-slate-300 text-xs font-bold text-slate-700 bg-white"
              >
                Vazgeç
              </button>
              <button
                type="submit"
                disabled={savingEdit}
                className="min-h-[42px] px-5 rounded-xl bg-[#1D4ED8] hover:bg-[#1E40AF] text-white text-xs font-bold disabled:opacity-60"
              >
                {savingEdit
                  ? 'Kaydediliyor...'
                  : isPatron
                    ? 'Değişiklikleri Kaydet'
                    : 'Patron Onayına Gönder'}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};
