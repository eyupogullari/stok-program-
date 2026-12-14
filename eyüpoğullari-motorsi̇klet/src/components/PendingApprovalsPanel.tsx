import React, { useState } from 'react';
import { CheckCircle2, Clock, XCircle } from 'lucide-react';
import type { AppDataSnapshot, PendingEditRequest, Role } from '../types/app';
import { approvePendingEditApi, rejectPendingEditApi } from '../utils/api';

const FIELD_LABELS: Record<string, string> = {
  customerName: 'Müşteri Adı',
  customerTcNo: 'T.C. Kimlik',
  phone: 'Telefon',
  plate: 'Plaka',
  chassisNo: 'Şase No',
  motorModel: 'Motor Modeli',
  initialKm: 'Giriş KM',
  existingDamageNote: 'Mevcut Hasar',
  price: 'İşlem Ücreti',
  deliveryDate: 'Teslim Tarihi',
  issueDescription: 'Arıza / İşlem',
  status: 'Durum',
  technicianName: 'Teknisyen',
  barcode: 'Barkod',
  name: 'Parça Adı',
  category: 'Ana Kategori',
  subcategory: 'Alt Bölüm',
  quantity: 'Stok Adedi',
  minCritical: 'Kritik Sınır',
  costPrice: 'Alış Fiyatı',
  salePrice: 'Satış Fiyatı',
  compatibleModels: 'Uyumlu Modeller',
};

function formatFieldVal(key: string, val: unknown): string {
  if (val === undefined || val === null || val === '') return '—';
  if ((key === 'price' || key === 'costPrice' || key === 'salePrice') && typeof val === 'number') {
    return `${val.toLocaleString('tr-TR')} TL`;
  }
  return String(val);
}

interface PendingApprovalsPanelProps {
  pendingEdits: PendingEditRequest[];
  role: Role;
  filterType?: 'job' | 'part';
  onSnapshotChange: (snapshot: AppDataSnapshot) => void;
}

export const PendingApprovalsPanel: React.FC<PendingApprovalsPanelProps> = ({
  pendingEdits,
  role,
  filterType,
  onSnapshotChange,
}) => {
  const [busyId, setBusyId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const items = filterType
    ? pendingEdits.filter((p) => p.targetType === filterType)
    : pendingEdits;

  if (items.length === 0) return null;

  const handleApprove = async (id: string) => {
    setBusyId(id);
    setError(null);
    try {
      const updated = await approvePendingEditApi(id);
      onSnapshotChange(updated);
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setBusyId(null);
    }
  };

  const handleReject = async (id: string) => {
    setBusyId(id);
    setError(null);
    try {
      const updated = await rejectPendingEditApi(id);
      onSnapshotChange(updated);
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setBusyId(null);
    }
  };

  return (
    <section
      aria-label="Patron Onayı Bekleyen Değişiklikler"
      className="bg-amber-50/90 border border-amber-300 rounded-2xl p-4 space-y-3 shadow-xs"
    >
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <Clock className="w-5 h-5 text-amber-700 shrink-0" />
          <div>
            <h3 className="text-sm font-extrabold text-amber-950">
              {role === 'patron'
                ? `Patron Onayı Bekleyen Değişiklikler (${items.length})`
                : `Patron Onayı Bekleyen Taleplerin (${items.length})`}
            </h3>
            <p className="text-xs text-amber-800">
              {role === 'patron'
                ? 'Teknisyenlerin önerdiği düzenlemeler siz onaylayana kadar canlı kayda işlenmez.'
                : 'Gönderdiğiniz düzenleme talepleri Patron onayladığında geçerli olacaktır.'}
            </p>
          </div>
        </div>
      </div>

      {error && (
        <div role="alert" className="p-2.5 rounded-xl bg-red-50 border border-red-200 text-xs text-red-700 font-semibold">
          {error}
        </div>
      )}

      <div className="space-y-2.5">
        {items.map((item) => {
          const changedKeys = Object.keys(item.changes).filter((k) => k !== 'technicianId');
          return (
            <div
              key={item.id}
              className="bg-white rounded-xl border border-amber-200 p-3.5 space-y-2.5"
            >
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                <div>
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="px-2 py-0.5 rounded-md bg-amber-100 text-amber-900 text-[10px] font-extrabold uppercase">
                      {item.targetType === 'job' ? 'Müşteri / İş' : 'Yedek Parça'}
                    </span>
                    <span className="text-sm font-extrabold text-slate-900">
                      {item.targetLabel}
                    </span>
                  </div>
                  <div className="text-xs text-slate-500 mt-0.5">
                    Talep Eden: <strong>{item.requestedByName}</strong> ·{' '}
                    {new Date(item.requestedAt).toLocaleString('tr-TR')}
                  </div>
                </div>

                {role === 'patron' && (
                  <div className="flex items-center gap-2 shrink-0">
                    <button
                      type="button"
                      disabled={busyId === item.id}
                      onClick={() => void handleApprove(item.id)}
                      className="min-h-[38px] px-3.5 rounded-xl bg-[#16A34A] hover:bg-[#15803D] text-white text-xs font-bold inline-flex items-center gap-1.5 disabled:opacity-60"
                    >
                      <CheckCircle2 className="w-4 h-4" />
                      Onayla
                    </button>
                    <button
                      type="button"
                      disabled={busyId === item.id}
                      onClick={() => void handleReject(item.id)}
                      className="min-h-[38px] px-3.5 rounded-xl bg-white hover:bg-red-50 border border-red-300 text-red-700 text-xs font-bold inline-flex items-center gap-1.5 disabled:opacity-60"
                    >
                      <XCircle className="w-4 h-4" />
                      Reddet
                    </button>
                  </div>
                )}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5 text-xs bg-slate-50 rounded-xl p-2.5 border border-slate-100">
                {changedKeys.map((key) => (
                  <div key={key} className="flex items-center gap-1.5 flex-wrap">
                    <span className="font-bold text-slate-700">
                      {FIELD_LABELS[key] || key}:
                    </span>
                    <span className="line-through text-slate-400">
                      {formatFieldVal(key, item.previousSnapshot[key])}
                    </span>
                    <span className="text-slate-400">→</span>
                    <span className="font-bold text-emerald-700">
                      {formatFieldVal(key, item.changes[key])}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          );
        })}
      </div>
    </section>
  );
};
