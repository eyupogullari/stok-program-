import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  Bike,
  Calendar,
  Camera,
  Hash,
  Phone,
  User,
  Wallet,
} from 'lucide-react';
import type { AppDataSnapshot, JobStatus, ServiceJob } from '../types/app';
import { createJobApi, type DuplicateApiPayload } from '../utils/api';
import { detectDuplicateCustomerJob } from '../utils/pricing';

interface NewJobScreenProps {
  snapshot: AppDataSnapshot;
  onJobCreated: (snapshot: AppDataSnapshot, newJob: ServiceJob, goToPhotos: boolean) => void;
}

/**
 * Görsel 12 + 13 Birleşik Yeni Motor İşi / Müşteri Ekranı:
 * - İkonlu net giriş alanları, Şase No (Opsiyonel) ve Türkçe düzeltmeler
 * - İsim, Plaka veya Şase No daha önce kayıtlıysa anlık sarı uyarı gösterir
 * - Kaydetmeye basıldığında mükerrer kayıt varsa kullanıcıya sorarak onayına göre kaydeder
 */
export const NewJobScreen: React.FC<NewJobScreenProps> = ({ snapshot, onJobCreated }) => {
  const [customerName, setCustomerName] = useState('');
  const [customerTcNo, setCustomerTcNo] = useState('');
  const [phone, setPhone] = useState('');
  const [plate, setPlate] = useState('');
  const [chassisNo, setChassisNo] = useState('');
  const [motorModel, setMotorModel] = useState('');
  const [initialKm, setInitialKm] = useState('');
  const [existingDamageNote, setExistingDamageNote] = useState('');
  const [price, setPrice] = useState('');
  const [technicianId, setTechnicianId] = useState(
    snapshot.user.role === 'technician'
      ? snapshot.user.id
      : snapshot.technicians[0]?.id || ''
  );
  const [status, setStatus] = useState<JobStatus>('Beklemede');
  const [deliveryDate, setDeliveryDate] = useState(new Date().toISOString().slice(0, 10));
  const [issueDescription, setIssueDescription] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [confirmDuplicateOpen, setConfirmDuplicateOpen] = useState(false);

  const liveDuplicate = useMemo(
    () =>
      detectDuplicateCustomerJob(
        { customerName, plate, chassisNo },
        snapshot.jobs
      ),
    [customerName, plate, chassisNo, snapshot.jobs]
  );

  const submitJob = async (forceDuplicate: boolean, openPhotosAfter: boolean) => {
    setError(null);
    setLoading(true);
    try {
      const selectedTech = snapshot.technicians.find((t) => t.id === technicianId);
      const res = await createJobApi({
        customerName,
        customerTcNo: customerTcNo.trim() || undefined,
        phone,
        plate,
        chassisNo,
        motorModel,
        initialKm: initialKm.trim() || undefined,
        existingDamageNote: existingDamageNote.trim() || undefined,
        price: snapshot.user.canSeePrices ? Number(price || 0) : undefined,
        technicianId: selectedTech?.id || snapshot.user.id,
        technicianName: selectedTech?.name || snapshot.user.name,
        status,
        deliveryDate,
        issueDescription,
        forceDuplicate,
      });
      setConfirmDuplicateOpen(false);
      onJobCreated(res.snapshot, res.job, openPhotosAfter);
    } catch (err) {
      const apiErr = err as Error & { status?: number; payload?: DuplicateApiPayload };
      if (apiErr.status === 409 && apiErr.payload?.requiresConfirmation) {
        setConfirmDuplicateOpen(true);
      } else {
        setError(apiErr.message || 'Kayıt oluşturulamadı.');
      }
    } finally {
      setLoading(false);
    }
  };

  const handleFormSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (liveDuplicate.hasDuplicate) {
      setConfirmDuplicateOpen(true);
      return;
    }
    void submitJob(false, false);
  };

  return (
    <div className="max-w-3xl mx-auto space-y-4">
      <p className="text-sm text-slate-500">
        Yeni müşteri ve motor iş kaydı oluşturun
      </p>

      {/* Sarı Mükerrer Kayıt Uyarı Bandı — Görsel 12 */}
      {liveDuplicate.hasDuplicate && (
        <div
          role="alert"
          className="bg-[#FEF3C7] border border-[#F59E0B] rounded-2xl p-4 flex items-start gap-3 text-amber-950"
        >
          <AlertTriangle className="w-5 h-5 text-amber-600 shrink-0 mt-0.5" />
          <div className="text-sm">
            <div className="font-bold">{liveDuplicate.summaryText}</div>
            <div className="text-xs text-amber-800 mt-1">
              Eşleşen kayıt:{' '}
              {liveDuplicate.matchedJobs
                .slice(0, 2)
                .map((j) => `${j.customerName} (${j.plate})`)
                .join(', ')}
              . Kaydet butonuna bastığınızda devam etmek isteyip istemediğiniz sorulacaktır.
            </div>
          </div>
        </div>
      )}

      <form
        onSubmit={handleFormSubmit}
        className="bg-white rounded-2xl border border-slate-200 p-5 sm:p-6 shadow-xs space-y-4"
      >
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label htmlFor="job-name" className="block text-sm font-bold text-slate-800 mb-1.5">
              Müşteri Adı
            </label>
            <div className="relative">
              <input
                id="job-name"
                type="text"
                required
                value={customerName}
                onChange={(e) => setCustomerName(e.target.value)}
                placeholder="Ad Soyad giriniz"
                className="w-full min-h-[44px] px-3.5 pr-10 rounded-xl border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-[#1D4ED8]"
              />
              <User className="w-4 h-4 text-slate-400 absolute right-3.5 top-3.5" />
            </div>
          </div>

          <div>
            <label htmlFor="job-phone" className="block text-sm font-bold text-slate-800 mb-1.5">
              Telefon
            </label>
            <div className="relative">
              <input
                id="job-phone"
                type="tel"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="0532 456 78 90"
                className="w-full min-h-[44px] px-3.5 pr-10 rounded-xl border border-slate-300 text-sm tabular-nums focus:outline-none focus:ring-2 focus:ring-[#1D4ED8]"
              />
              <Phone className="w-4 h-4 text-slate-400 absolute right-3.5 top-3.5" />
            </div>
          </div>

          <div>
            <label htmlFor="job-plate" className="block text-sm font-bold text-slate-800 mb-1.5">
              Plaka
            </label>
            <div className="relative">
              <input
                id="job-plate"
                type="text"
                required
                value={plate}
                onChange={(e) => setPlate(e.target.value.toUpperCase())}
                placeholder="34 ABC 123"
                className="w-full min-h-[44px] px-3.5 pr-10 rounded-xl border border-slate-300 text-sm font-mono-code uppercase focus:outline-none focus:ring-2 focus:ring-[#1D4ED8]"
              />
              <Hash className="w-4 h-4 text-slate-400 absolute right-3.5 top-3.5" />
            </div>
          </div>

          <div>
            <label htmlFor="job-chassis" className="block text-sm font-bold text-slate-800 mb-1.5">
              Şase No <span className="font-normal text-slate-500">(Opsiyonel)</span>
            </label>
            <input
              id="job-chassis"
              type="text"
              value={chassisNo}
              onChange={(e) => setChassisNo(e.target.value.toUpperCase())}
              placeholder="Örn: WB12345CH7890123"
              className="w-full min-h-[44px] px-3.5 rounded-xl border border-slate-300 text-sm font-mono-code uppercase focus:outline-none focus:ring-2 focus:ring-[#1D4ED8]"
            />
          </div>

          <div>
            <label htmlFor="job-model" className="block text-sm font-bold text-slate-800 mb-1.5">
              Motor Modeli
            </label>
            <div className="relative">
              <input
                id="job-model"
                type="text"
                required
                value={motorModel}
                onChange={(e) => setMotorModel(e.target.value)}
                placeholder="Örn: Yamaha MT-07"
                className="w-full min-h-[44px] px-3.5 pr-10 rounded-xl border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-[#1D4ED8]"
              />
              <Bike className="w-4 h-4 text-slate-400 absolute right-3.5 top-3.5" />
            </div>
          </div>

          {snapshot.user.canSeePrices && (
            <div>
              <label htmlFor="job-price" className="block text-sm font-bold text-slate-800 mb-1.5">
                Ücret TL
              </label>
              <div className="relative">
                <input
                  id="job-price"
                  type="number"
                  min={0}
                  step="0.01"
                  value={price}
                  onChange={(e) => setPrice(e.target.value)}
                  placeholder="0,00"
                  className="w-full min-h-[44px] px-3.5 pr-10 rounded-xl border border-slate-300 text-sm tabular-nums focus:outline-none focus:ring-2 focus:ring-[#1D4ED8]"
                />
                <Wallet className="w-4 h-4 text-slate-400 absolute right-3.5 top-3.5" />
              </div>
            </div>
          )}

          {snapshot.user.role === 'patron' && (
            <div>
              <label htmlFor="job-tech" className="block text-sm font-bold text-slate-800 mb-1.5">
                Teknisyen Seç
              </label>
              <select
                id="job-tech"
                value={technicianId}
                onChange={(e) => setTechnicianId(e.target.value)}
                className="w-full min-h-[44px] px-3.5 rounded-xl border border-slate-300 text-sm bg-white focus:outline-none focus:ring-2 focus:ring-[#1D4ED8]"
              >
                <option value="">Teknisyen seçiniz (Varsayılan)</option>
                {snapshot.technicians.map((tech) => (
                  <option key={tech.id} value={tech.id}>
                    {tech.name} ({tech.code})
                  </option>
                ))}
              </select>
            </div>
          )}

          <div>
            <label htmlFor="job-status" className="block text-sm font-bold text-slate-800 mb-1.5">
              Durum
            </label>
            <select
              id="job-status"
              value={status}
              onChange={(e) => setStatus(e.target.value as JobStatus)}
              className="w-full min-h-[44px] px-3.5 rounded-xl border border-slate-300 text-sm bg-white focus:outline-none focus:ring-2 focus:ring-[#1D4ED8]"
            >
              <option value="Beklemede">Beklemede</option>
              <option value="Devam Ediyor">Devam Ediyor</option>
              <option value="Tamamlandı">Tamamlandı</option>
              <option value="İptal">İptal</option>
            </select>
          </div>

          <div>
            <label htmlFor="job-date" className="block text-sm font-bold text-slate-800 mb-1.5">
              Teslim Tarihi
            </label>
            <div className="relative">
              <input
                id="job-date"
                type="date"
                value={deliveryDate}
                onChange={(e) => setDeliveryDate(e.target.value)}
                className="w-full min-h-[44px] px-3.5 pr-10 rounded-xl border border-slate-300 text-sm tabular-nums focus:outline-none focus:ring-2 focus:ring-[#1D4ED8]"
              />
              <Calendar className="w-4 h-4 text-slate-400 absolute right-3.5 top-3.5 pointer-events-none" />
            </div>
          </div>

          <div>
            <label htmlFor="job-tc" className="block text-sm font-bold text-slate-800 mb-1.5">
              T.C. Kimlik No <span className="font-normal text-slate-500">(Opsiyonel)</span>
            </label>
            <input
              id="job-tc"
              type="text"
              maxLength={11}
              value={customerTcNo}
              onChange={(e) => setCustomerTcNo(e.target.value.replace(/\D/g, ''))}
              placeholder="11 haneli T.C. No (Formlar için)"
              className="w-full min-h-[44px] px-3.5 rounded-xl border border-slate-300 text-sm font-mono-code tabular-nums focus:outline-none focus:ring-2 focus:ring-[#1D4ED8]"
            />
          </div>

          <div>
            <label htmlFor="job-km" className="block text-sm font-bold text-slate-800 mb-1.5">
              Teslim Alınan KM <span className="font-normal text-slate-500">(Opsiyonel)</span>
            </label>
            <input
              id="job-km"
              type="text"
              value={initialKm}
              onChange={(e) => setInitialKm(e.target.value)}
              placeholder="Örn: 24.500"
              className="w-full min-h-[44px] px-3.5 rounded-xl border border-slate-300 text-sm tabular-nums focus:outline-none focus:ring-2 focus:ring-[#1D4ED8]"
            />
          </div>
        </div>

        <div>
          <label htmlFor="job-damage" className="block text-sm font-bold text-slate-800 mb-1.5">
            Mevcut Hasar / Çizik Notu <span className="font-normal text-slate-500">(Opsiyonel)</span>
          </label>
          <input
            id="job-damage"
            type="text"
            value={existingDamageNote}
            onChange={(e) => setExistingDamageNote(e.target.value)}
            placeholder="Örn: Sağ grenajda çizik, sol ayna çatlak (Kabul formuna yazılır)"
            className="w-full min-h-[44px] px-3.5 rounded-xl border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-[#1D4ED8]"
          />
        </div>

        <div>
          <label htmlFor="job-issue" className="block text-sm font-bold text-slate-800 mb-1.5">
            Arıza / Yapılacak İş
          </label>
          <textarea
            id="job-issue"
            rows={3}
            value={issueDescription}
            onChange={(e) => setIssueDescription(e.target.value)}
            placeholder="Arıza detayını ve yapılacak işlemleri yazınız..."
            className="w-full p-3.5 rounded-xl border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-[#1D4ED8]"
          />
        </div>

        {error && (
          <div role="alert" className="p-3 rounded-xl bg-red-50 border border-red-200 text-sm text-red-700">
            {error}
          </div>
        )}

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
          <button
            type="submit"
            disabled={loading}
            className="w-full min-h-[48px] rounded-xl bg-[#1E3A8A] hover:bg-[#1E40AF] text-white font-bold text-sm transition-colors disabled:opacity-60"
          >
            {loading ? 'Kaydediliyor...' : 'Kaydet'}
          </button>

          <button
            type="button"
            disabled={loading || !customerName.trim() || !plate.trim() || !motorModel.trim()}
            onClick={() => {
              if (liveDuplicate.hasDuplicate) {
                setConfirmDuplicateOpen(true);
                return;
              }
              void submitJob(false, true);
            }}
            className="w-full min-h-[48px] rounded-xl bg-[#0F766E] hover:bg-[#115E59] text-white font-bold text-sm flex items-center justify-center gap-2 transition-colors disabled:opacity-50"
          >
            <Camera className="w-4 h-4" />
            Kaydet ve 4 Fotoğraf Çek
          </button>
        </div>
      </form>

      {/* Mükerrer Kayıt Onay Diyaloğu */}
      {confirmDuplicateOpen && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-center justify-center p-4"
        >
          <div className="bg-white rounded-2xl max-w-md w-full p-6 shadow-xl border border-slate-200 space-y-4">
            <div className="flex items-start gap-3">
              <div className="w-10 h-10 rounded-full bg-amber-100 text-amber-700 flex items-center justify-center shrink-0">
                <AlertTriangle className="w-5 h-5" />
              </div>
              <div>
                <h3 className="text-base font-extrabold text-slate-900">
                  Mükerrer Kayıt Uyarısı
                </h3>
                <p className="text-sm text-slate-600 mt-1">
                  {liveDuplicate.summaryText} Sistemde bu bilgilere sahip önceki bir kayıt mevcut. Yine de yeni kayıt oluşturmak istiyor musunuz?
                </p>
              </div>
            </div>

            <div className="flex items-center justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setConfirmDuplicateOpen(false)}
                className="min-h-[44px] px-4 rounded-xl border border-slate-300 text-sm font-bold text-slate-700 hover:bg-slate-50"
              >
                Vazgeç (Kaydetme)
              </button>
              <button
                type="button"
                onClick={() => void submitJob(true, true)}
                className="min-h-[44px] px-4 rounded-xl bg-[#1E3A8A] hover:bg-[#1E40AF] text-white text-sm font-bold"
              >
                Evet, Yine de Kaydet
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
