import React, { useState } from 'react';
import { CheckCircle2, ExternalLink, MessageCircle, X } from 'lucide-react';
import type { AppDataSnapshot, AppSettings, ServiceJob } from '../types/app';
import { updateJobStatusApi } from '../utils/api';
import { buildWhatsAppUrl, formatWhatsAppCompletionMessage } from '../utils/pricing';

interface WhatsAppPromptModalProps {
  job: ServiceJob;
  settings: AppSettings;
  includePrice: boolean;
  onClose: () => void;
  onCompleted: (snapshot: AppDataSnapshot) => void;
}

/**
 * Araç 'Tamamlandı' olarak işaretlenirken açılan onay + WhatsApp mesaj düzenleme penceresi:
 * - Müşteriye WhatsApp üzerinden araç onarımı bitti mesajı gönderilsin mi diye sorar.
 * - Patron şablonundan gelen mesajı göndermeden önce düzenlemeye izin verir.
 * - window.open yerine güvenli <a target="_blank" rel="noopener noreferrer"> bağlantısı kullanır
 *   ve bildirim zamanını log + completedNotifiedAt olarak veritabanına kaydeder.
 */
export const WhatsAppPromptModal: React.FC<WhatsAppPromptModalProps> = ({
  job,
  settings,
  includePrice,
  onClose,
  onCompleted,
}) => {
  const [message, setMessage] = useState(() =>
    formatWhatsAppCompletionMessage(settings.whatsappTemplate, job, includePrice)
  );
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const whatsappUrl = buildWhatsAppUrl(job.phone, message);

  const handleCompleteWithoutNotification = async () => {
    setSaving(true);
    setError(null);
    try {
      const updated = await updateJobStatusApi(job.id, 'Tamamlandı', false);
      onCompleted(updated);
    } catch (err) {
      setError((err as Error).message || 'Durum güncellenemedi.');
      setSaving(false);
    }
  };

  const handleCompleteAndNotify = async () => {
    setSaving(true);
    setError(null);
    try {
      const updated = await updateJobStatusApi(job.id, 'Tamamlandı', true);
      onCompleted(updated);
    } catch (err) {
      setError((err as Error).message || 'Durum güncellenemedi.');
      setSaving(false);
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      className="fixed inset-0 z-50 bg-black/55 backdrop-blur-xs flex items-center justify-center p-4"
    >
      <div className="bg-white rounded-2xl max-w-lg w-full shadow-2xl border border-slate-200 overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between bg-emerald-50/60">
          <div className="flex items-center gap-2.5">
            <div className="w-10 h-10 rounded-xl bg-[#16A34A] text-white flex items-center justify-center shrink-0">
              <MessageCircle className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-base font-extrabold text-slate-900">
                Araç Tamamlandı • Müşteriye Haber Verilsin mi?
              </h3>
              <p className="text-xs text-slate-600">
                {job.customerName} · {job.plate} ({job.motorModel})
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Kapat"
            className="min-h-[40px] min-w-[40px] rounded-xl flex items-center justify-center text-slate-500 hover:bg-white"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-5 space-y-4">
          <div className="bg-slate-50 border border-slate-200 rounded-xl p-3 text-xs text-slate-700 flex items-center justify-between gap-2">
            <div>
              <span className="font-bold">Müşteri Telefonu:</span>{' '}
              <span className="font-mono-code font-semibold">
                {job.phone || 'Telefon kayıtlı değil'}
              </span>
            </div>
            <span className="px-2 py-0.5 rounded-md bg-emerald-100 text-emerald-800 font-bold">
              Bildirim Tarihi Kayıt Altına Alınır
            </span>
          </div>

          <div>
            <label
              htmlFor="whatsapp-message-input"
              className="block text-xs font-extrabold text-slate-800 mb-1.5"
            >
              Müşteriye Gönderilecek WhatsApp Mesajı (Düzenleyebilirsiniz)
            </label>
            <textarea
              id="whatsapp-message-input"
              rows={5}
              value={message}
              onChange={(e) => setMessage(e.target.value)}
              className="w-full p-3 rounded-xl border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-[#16A34A]"
            />
            <p className="text-[11px] text-slate-500 mt-1">
              Gönderim sonrasında sistemde müşteriye bilgilendirme yapıldığı tarih ve saat olarak işaretlenir (günlük yer işgal ücreti ispatı için).
            </p>
          </div>

          {error && (
            <div role="alert" className="p-3 rounded-xl bg-red-50 border border-red-200 text-xs font-semibold text-red-700">
              {error}
            </div>
          )}

          <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-end gap-2 pt-1">
            <button
              type="button"
              onClick={onClose}
              disabled={saving}
              className="min-h-[44px] px-4 rounded-xl border border-slate-300 text-xs font-bold text-slate-700 hover:bg-slate-50"
            >
              Vazgeç
            </button>

            <button
              type="button"
              disabled={saving}
              onClick={() => void handleCompleteWithoutNotification()}
              className="min-h-[44px] px-4 rounded-xl bg-slate-800 hover:bg-slate-900 text-white text-xs font-bold inline-flex items-center justify-center gap-1.5"
            >
              <CheckCircle2 className="w-4 h-4" />
              Bildirmeden Tamamla
            </button>

            <a
              href={whatsappUrl}
              target="_blank"
              rel="noopener noreferrer"
              onClick={() => void handleCompleteAndNotify()}
              className="min-h-[44px] px-4 rounded-xl bg-[#16A34A] hover:bg-[#15803D] text-white text-xs font-bold inline-flex items-center justify-center gap-1.5"
            >
              <MessageCircle className="w-4 h-4" />
              WhatsApp ile Gönder & Tamamla
              <ExternalLink className="w-3.5 h-3.5" />
            </a>
          </div>
        </div>
      </div>
    </div>
  );
};
