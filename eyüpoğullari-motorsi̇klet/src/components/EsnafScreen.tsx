import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  BarChart3,
  Check,
  Info,
  ShieldAlert,
  Store,
  Wallet,
  Zap,
} from 'lucide-react';
import type { AppDataSnapshot, EsnafMechanic, PaymentMethod } from '../types/app';
import { adjustEsnafDebtApi, createEsnafSaleApi } from '../utils/api';
import { calculateEsnafSalePrice } from '../utils/pricing';

interface EsnafScreenProps {
  snapshot: AppDataSnapshot;
  onSnapshotChange: (snapshot: AppDataSnapshot) => void;
}

export const EsnafScreen: React.FC<EsnafScreenProps> = ({
  snapshot,
  onSnapshotChange,
}) => {
  const { mechanics, parts, esnafSales } = snapshot;

  const [selectedMechId, setSelectedMechId] = useState(mechanics[0]?.id || '');
  const [selectedPartId, setSelectedPartId] = useState(
    parts.find((p) => p.name.includes('Zincir (Motor Zinciri)'))?.id || parts[0]?.id || ''
  );
  const [quantity, setQuantity] = useState(1);
  const [customDiscount, setCustomDiscount] = useState<string>('');
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>('Peşin Nakit');
  const [saving, setSaving] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  // Debt modal
  const [debtModal, setDebtModal] = useState<{
    mechanic: EsnafMechanic;
    mode: 'payment' | 'add';
  } | null>(null);
  const [debtAmount, setDebtAmount] = useState('');

  const selectedMech = mechanics.find((m) => m.id === selectedMechId) || mechanics[0];
  const selectedPart = parts.find((p) => p.id === selectedPartId) || parts[0];

  const activeRate =
    customDiscount !== ''
      ? Number(customDiscount)
      : selectedMech?.discountRate ?? 0;

  const pricing = useMemo(() => {
    if (!selectedPart) return null;
    return calculateEsnafSalePrice(
      selectedPart.costPrice || 0,
      selectedPart.salePrice || 0,
      Number.isFinite(activeRate) ? activeRate : 0
    );
  }, [selectedPart, activeRate]);

  const totalVeresiye = mechanics.reduce((acc, m) => acc + m.debt, 0);
  const totalMonthlyEsnaf = esnafSales.reduce((acc, s) => acc + s.finalPrice, 0);

  const handleSaveSale = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedMech || !selectedPart) return;
    setSaving(true);
    setError(null);
    setNotice(null);
    try {
      const res = await createEsnafSaleApi({
        mechanicId: selectedMech.id,
        partId: selectedPart.id,
        quantity,
        paymentMethod,
        customDiscountRate: customDiscount !== '' ? Number(customDiscount) : undefined,
      });
      onSnapshotChange(res.snapshot);
      setNotice(
        `${selectedMech.name} adına ${quantity}x ${selectedPart.name} satışı (${res.sale.finalPrice.toLocaleString('tr-TR')} TL · ${paymentMethod}) kaydedildi. Net kâr: +${res.sale.profit.toLocaleString('tr-TR')} TL`
      );
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setSaving(false);
    }
  };

  const handleDebtSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!debtModal) return;
    setError(null);
    try {
      const updated = await adjustEsnafDebtApi({
        mechanicId: debtModal.mechanic.id,
        mode: debtModal.mode,
        amount: Number(debtAmount || 0),
      });
      onSnapshotChange(updated);
      setNotice(
        debtModal.mode === 'payment'
          ? `${debtModal.mechanic.name} için ${Number(debtAmount).toLocaleString('tr-TR')} TL ödeme alındı.`
          : `${debtModal.mechanic.name} hesabına ${Number(debtAmount).toLocaleString('tr-TR')} TL veresiye eklendi.`
      );
      setDebtModal(null);
      setDebtAmount('');
    } catch (err) {
      setError((err as Error).message);
    }
  };

  return (
    <div className="space-y-5">
      {/* Üst Bilgi Bandı — Görsel 6 */}
      <div className="bg-[#DBEAFE] border border-blue-200 rounded-full px-4 py-2.5 flex items-center justify-center gap-2 text-xs sm:text-sm font-bold text-slate-900">
        <Store className="w-4 h-4 text-[#1D4ED8] shrink-0" />
        <span>Motosiklet Parça Dükkanı · Usta İndirim & Toptancı Defteri</span>
      </div>

      {/* Veresiye & Aylık Satış Kartları — Görsel 7 */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <div className="rounded-2xl border border-amber-200 bg-gradient-to-br from-[#FEF3C7] to-white p-4 shadow-xs">
          <div className="w-9 h-9 rounded-xl bg-amber-100 text-amber-700 flex items-center justify-center mb-2">
            <Wallet className="w-5 h-5" />
          </div>
          <div className="text-xs font-semibold text-slate-600">Veresiye Toplam</div>
          <div className="text-2xl font-extrabold text-slate-900 tabular-nums mt-0.5">
            {totalVeresiye.toLocaleString('tr-TR')} TL
          </div>
        </div>

        <div className="rounded-2xl border border-blue-200 bg-gradient-to-br from-[#DBEAFE] to-white p-4 shadow-xs">
          <div className="w-9 h-9 rounded-xl bg-blue-100 text-[#1D4ED8] flex items-center justify-center mb-2">
            <BarChart3 className="w-5 h-5" />
          </div>
          <div className="text-xs font-semibold text-slate-600">Bu Ay Esnaf Satışı</div>
          <div className="text-2xl font-extrabold text-slate-900 tabular-nums mt-0.5">
            {totalMonthlyEsnaf.toLocaleString('tr-TR')} TL
          </div>
        </div>
      </div>

      {/* Mekanik Ustaları & Veresiye — Görsel 6 & 7 */}
      <section className="space-y-3">
        <h3 className="text-lg font-extrabold text-slate-900">Mekanik Ustaları</h3>
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-3">
          {mechanics.map((mech) => {
            const isSelected = mech.id === selectedMech?.id;
            return (
              <div
                key={mech.id}
                onClick={() => {
                  setSelectedMechId(mech.id);
                  setCustomDiscount('');
                }}
                className={`bg-white rounded-2xl border p-4 shadow-xs cursor-pointer transition-colors space-y-3 ${
                  isSelected ? 'border-[#1D4ED8] ring-1 ring-[#1D4ED8]' : 'border-slate-200'
                }`}
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-center gap-3 min-w-0">
                    <span
                      className={`w-11 h-11 rounded-full text-white text-sm font-extrabold flex items-center justify-center shrink-0 ${
                        mech.tag === 'Peşin Ödemeci'
                          ? 'bg-[#D97706]'
                          : mech.tag === 'Sözünde Durur'
                            ? 'bg-[#1D4ED8]'
                            : 'bg-[#B91C1C]'
                      }`}
                    >
                      {mech.initials}
                    </span>
                    <div className="min-w-0">
                      <div className="text-base font-extrabold text-slate-900 truncate">
                        {mech.name}
                      </div>
                      <span
                        className={`inline-block mt-0.5 px-2.5 py-0.5 rounded-full text-[11px] font-bold ${
                          mech.tag === 'Peşin Ödemeci'
                            ? 'bg-emerald-100 text-emerald-800'
                            : mech.tag === 'Sözünde Durur'
                              ? 'bg-amber-100 text-amber-800'
                              : 'bg-red-100 text-red-800'
                        }`}
                      >
                        {mech.tag}
                      </span>
                    </div>
                  </div>

                  <div className="text-right shrink-0">
                    <div
                      className={`text-sm font-extrabold tabular-nums ${
                        mech.discountRate === 0 ? 'text-[#B91C1C]' : 'text-[#1D4ED8]'
                      }`}
                    >
                      İskonto %{mech.discountRate}
                    </div>
                    {mech.delayDays > 0 && (
                      <div className="text-[11px] font-bold text-[#B91C1C]">+ Gecikme</div>
                    )}
                  </div>
                </div>

                <div className="text-xs text-slate-500">
                  {mech.delayDays > 0
                    ? `Ödeme gecikmesi: ${mech.delayDays} gün · ${mech.note}`
                    : `Son işlem: ${mech.lastTxLabel} · ${mech.note}`}
                </div>

                <div className="pt-2 border-t border-slate-100 flex items-center justify-between gap-2">
                  <div
                    className={`text-xs font-extrabold tabular-nums flex items-center gap-1 ${
                      mech.debt > 0 ? 'text-[#B91C1C]' : 'text-[#16A34A]'
                    }`}
                  >
                    <span>Borç {mech.debt.toLocaleString('tr-TR')} TL</span>
                    {mech.debt === 0 && <Check className="w-3.5 h-3.5" />}
                  </div>

                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        setDebtModal({ mechanic: mech, mode: 'add' });
                      }}
                      className="px-2.5 py-1.5 rounded-lg border border-blue-300 text-[#1D4ED8] text-xs font-bold hover:bg-blue-50"
                    >
                      Veresiye Yaz
                    </button>
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        setDebtModal({ mechanic: mech, mode: 'payment' });
                      }}
                      className="px-2.5 py-1.5 rounded-lg bg-[#16A34A] text-white text-xs font-bold hover:bg-[#15803D]"
                    >
                      Ödeme Al
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* Zarar Etmeyen Esnaf Satış Hesaplama & Yeni Satış — Görsel 6 & 7 */}
      {selectedMech && selectedPart && pricing && (
        <form
          onSubmit={handleSaveSale}
          className="bg-white rounded-2xl border border-slate-200 p-5 shadow-xs space-y-4"
        >
          <div className="flex items-center justify-between gap-2">
            <h3 className="text-base font-extrabold text-slate-900">
              Yeni Esnaf Satışı (Zarar Korumalı İskonto)
            </h3>
            <span className="px-2.5 py-1 rounded-full bg-emerald-100 text-emerald-800 text-xs font-bold tabular-nums">
              Kâr +{(pricing.netProfit * quantity).toLocaleString('tr-TR')} TL
            </span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">
                Parça Seç
              </label>
              <select
                value={selectedPart.id}
                onChange={(e) => setSelectedPartId(e.target.value)}
                className="w-full min-h-[42px] px-3 rounded-xl border border-slate-300 text-sm bg-white"
              >
                {parts.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name} (Stok: {p.quantity})
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">
                Adet
              </label>
              <input
                type="number"
                min={1}
                max={Math.max(1, selectedPart.quantity)}
                value={quantity}
                onChange={(e) => setQuantity(Math.max(1, Number(e.target.value || 1)))}
                className="w-full min-h-[42px] px-3 rounded-xl border border-slate-300 text-sm tabular-nums"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">
                İskonto (%) — Varsayılan: %{selectedMech.discountRate}
              </label>
              <input
                type="number"
                min={0}
                max={100}
                value={customDiscount}
                placeholder={`%${selectedMech.discountRate}`}
                onChange={(e) => setCustomDiscount(e.target.value)}
                className="w-full min-h-[42px] px-3 rounded-xl border border-slate-300 text-sm tabular-nums"
              />
            </div>
          </div>

          {/* Alış vs Normal Satış Fiyatı & İskonto Özeti — Görsel 6 */}
          <div className="bg-slate-50 rounded-2xl p-4 space-y-2.5 border border-slate-200">
            <div className="text-sm font-bold text-slate-900">
              Ürün: {selectedPart.name}
            </div>
            <div className="flex items-center justify-between text-sm">
              <span className="text-slate-600">Alış Fiyatı (Maliyet Sınırı):</span>
              <span className="font-extrabold text-slate-900 tabular-nums">
                {pricing.costPrice.toLocaleString('tr-TR')} TL
              </span>
            </div>
            <div className="flex items-center justify-between text-sm">
              <span className="text-slate-600">Normal Müşteri Satış Fiyatı:</span>
              <span
                className={`font-extrabold tabular-nums ${
                  pricing.effectiveDiscountRate > 0 ? 'line-through text-slate-500' : 'text-slate-900'
                }`}
              >
                {pricing.normalSalePrice.toLocaleString('tr-TR')} TL
              </span>
            </div>

            {/* Mavi Özel İskonto Kutusu — Görsel 6 */}
            <div className="rounded-xl border-2 border-[#1D4ED8] bg-white px-4 py-2.5 flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 text-sm font-bold text-[#1D4ED8]">
                <Zap className="w-4 h-4 shrink-0" />
                <span>
                  {selectedMech.name} Özel (%{pricing.effectiveDiscountRate} İskonto):
                </span>
              </div>
              <span className="text-lg font-extrabold text-slate-900 tabular-nums">
                {(pricing.finalSalePrice * quantity).toLocaleString('tr-TR')} TL
              </span>
            </div>

            <div className="flex items-start gap-2 text-xs text-slate-600 bg-white border border-slate-200 rounded-xl p-2.5">
              <Info className="w-4 h-4 text-[#1D4ED8] shrink-0 mt-0.5" />
              <div>
                <strong>Otomatik Hesaplama (Normal Satış Üzerinden):</strong>{' '}
                {pricing.normalSalePrice.toLocaleString('tr-TR')} TL normal satış fiyatı × (1 - %{pricing.effectiveDiscountRate}) ={' '}
                <strong>{pricing.finalSalePrice.toLocaleString('tr-TR')} TL</strong> ·{' '}
                Birim Net Kâr: <strong>+{pricing.netProfit.toLocaleString('tr-TR')} TL</strong>
              </div>
            </div>

            {pricing.lossPrevented && pricing.warningMessage && (
              <div
                role="alert"
                className="flex items-start gap-2 text-xs text-amber-950 bg-[#FEF3C7] border border-[#F59E0B] rounded-xl p-3 font-semibold"
              >
                <ShieldAlert className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
                <span>{pricing.warningMessage}</span>
              </div>
            )}
          </div>

          {/* Ödeme Şekli — Görsel 7 */}
          <div>
            <div className="text-xs font-bold text-slate-700 mb-2">Ödeme Şekli</div>
            <div className="grid grid-cols-3 gap-2">
              {(['Peşin Nakit', 'Peşin IBAN', 'Veresiye'] as PaymentMethod[]).map((method) => (
                <button
                  key={method}
                  type="button"
                  onClick={() => setPaymentMethod(method)}
                  className={`min-h-[42px] rounded-xl text-xs font-bold transition-colors ${
                    paymentMethod === method
                      ? 'bg-[#1D4ED8] text-white'
                      : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                  }`}
                >
                  {method}
                </button>
              ))}
            </div>
          </div>

          {notice && (
            <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-xs font-semibold text-emerald-800">
              {notice}
            </div>
          )}
          {error && (
            <div role="alert" className="p-3 rounded-xl bg-red-50 border border-red-200 text-xs font-semibold text-red-700">
              {error}
            </div>
          )}

          <button
            type="submit"
            disabled={saving}
            className="w-full min-h-[48px] rounded-xl bg-[#1D4ED8] hover:bg-[#1E40AF] text-white font-bold text-sm shadow-xs disabled:opacity-60"
          >
            {saving ? 'Kaydediliyor...' : 'Satış Oluştur ve Kaydet'}
          </button>
        </form>
      )}

      {/* Borç / Ödeme Modalı */}
      {debtModal && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-center justify-center p-4"
        >
          <form
            onSubmit={handleDebtSubmit}
            className="bg-white rounded-2xl max-w-sm w-full p-5 space-y-4 shadow-xl"
          >
            <div className="flex items-center gap-2">
              <AlertTriangle className="w-5 h-5 text-[#1D4ED8]" />
              <h3 className="text-base font-extrabold text-slate-900">
                {debtModal.mechanic.name} —{' '}
                {debtModal.mode === 'payment' ? 'Ödeme Al' : 'Veresiye Yaz'}
              </h3>
            </div>
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">
                Tutar (TL)
              </label>
              <input
                type="number"
                required
                min={1}
                step="0.01"
                value={debtAmount}
                onChange={(e) => setDebtAmount(e.target.value)}
                placeholder="Örn: 500"
                className="w-full min-h-[44px] px-3.5 rounded-xl border border-slate-300 text-sm tabular-nums"
              />
            </div>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setDebtModal(null)}
                className="min-h-[40px] px-4 rounded-xl border border-slate-300 text-xs font-bold text-slate-700"
              >
                İptal
              </button>
              <button
                type="submit"
                className="min-h-[40px] px-4 rounded-xl bg-[#16A34A] text-white text-xs font-bold"
              >
                Kaydet
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};
