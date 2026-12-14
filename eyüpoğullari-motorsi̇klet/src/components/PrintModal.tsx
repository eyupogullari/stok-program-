import React from 'react';
import { Printer, Scissors, X } from 'lucide-react';
import type {
  AppDataSnapshot,
  AppSettings,
  FormPrintMode,
  ServiceJob,
  StockPart,
} from '../types/app';
import { logPrintActionApi } from '../utils/api';
import { getLabelDimensions } from '../utils/barcode';
import {
  DEFAULT_KABUL_FORM_CLAUSES,
  DEFAULT_KABUL_FORM_TITLE,
  DEFAULT_KAYIP_FORM_CLAUSES,
  DEFAULT_KAYIP_FORM_TITLE,
} from '../utils/pricing';
import { BarcodeLabel } from './BarcodeLabel';

export type PrintPayload =
  | { type: 'label'; part: StockPart }
  | { type: 'kabul'; job: ServiceJob; settings: AppSettings; printMode?: FormPrintMode }
  | { type: 'kayip'; job: ServiceJob; settings: AppSettings; printMode?: FormPrintMode }
  | { type: 'report'; snapshot: AppDataSnapshot };

interface PrintModalProps {
  payload: PrintPayload;
  settings: AppSettings;
  onClose: () => void;
  onLoggedSnapshot?: (snapshot: AppDataSnapshot) => void;
}

const KabulCopyBlock: React.FC<{
  copyLabel: 'MÜŞTERİ NÜSHASI' | 'SERVİS NÜSHASI';
  job: ServiceJob;
  settings: AppSettings;
  compact?: boolean;
}> = ({ copyLabel, job, settings, compact = false }) => {
  const title = settings.kabulFormTitle || DEFAULT_KABUL_FORM_TITLE;
  const clauses =
    settings.kabulFormClauses?.length > 0
      ? settings.kabulFormClauses
      : DEFAULT_KABUL_FORM_CLAUSES;

  return (
    <div
      className={`border border-slate-400 rounded ${
        compact ? 'p-3 text-[10px] leading-snug' : 'p-5 text-xs leading-relaxed'
      }`}
    >
      <div className="border-b-2 border-black pb-2 mb-2.5 flex items-center justify-between gap-2">
        <div>
          <div className={`font-extrabold tracking-wide ${compact ? 'text-xs' : 'text-sm'}`}>
            EYÜPOĞULLARI MOTORSİKLET
          </div>
          <div className="font-bold">{title}</div>
        </div>
        <div className="text-right font-mono-code">
          <div className="inline-block px-2 py-0.5 border border-black font-extrabold uppercase mb-0.5">
            {copyLabel}
          </div>
          <div>
            Kayıt: {job.id} · Tarih: {new Date().toLocaleDateString('tr-TR')}
          </div>
        </div>
      </div>

      <div className="grid grid-cols-2 sm:grid-cols-3 gap-x-3 gap-y-1 mb-2.5">
        <div>
          <strong>Müşteri:</strong> {job.customerName}
        </div>
        <div>
          <strong>T.C. Kimlik:</strong> {job.customerTcNo || '.................'}
        </div>
        <div>
          <strong>Telefon:</strong> {job.phone || '-'}
        </div>
        <div>
          <strong>Plaka:</strong> {job.plate}
        </div>
        <div>
          <strong>Şase No:</strong> {job.chassisNo || '-'}
        </div>
        <div>
          <strong>Model / KM:</strong> {job.motorModel} {job.initialKm ? `(${job.initialKm} km)` : ''}
        </div>
      </div>

      <div className="border border-slate-300 rounded p-2 mb-2 grid grid-cols-1 sm:grid-cols-2 gap-2">
        <div>
          <strong>Arıza / Yapılacak İşlem:</strong>{' '}
          <span>{job.issueDescription || 'Genel servis kontrolü'}</span>
        </div>
        <div>
          <strong>Mevcut Hasar / Çizik Notu:</strong>{' '}
          <span>{job.existingDamageNote || 'Teslim anında 4 açı fotoğraf çekildi.'}</span>
        </div>
      </div>

      <div className="border border-slate-300 rounded p-2 mb-2.5 space-y-0.5">
        <div className="font-bold">
          Yasal Şartlar & Ücret Taahhüdü (Günlük Bekleme: {settings.dailyWaitingFee.toLocaleString('tr-TR')} TL · Arıza Tespit: {settings.faultDetectionFee.toLocaleString('tr-TR')} TL):
        </div>
        {clauses.map((clause, i) => (
          <div key={i} className={compact ? 'text-[9px] leading-tight' : 'text-[10px]'}>
            {clause}
          </div>
        ))}
      </div>

      {/* İki Aşamalı İmza: 1. Giriş Teslim Etme + 2. Çıkış Teslim Alma */}
      <div className="grid grid-cols-2 gap-3 pt-1">
        <div className="border border-slate-400 rounded p-2">
          <div className="font-extrabold uppercase mb-1">
            1. AŞAMA: SERVİSE TESLİM ETME (GİRİŞ)
          </div>
          <div className="mb-3">
            Tarih/Saat: {new Date(job.createdAt).toLocaleString('tr-TR')}
          </div>
          <div className="grid grid-cols-2 gap-2 pt-2">
            <div className="border-t border-black pt-0.5 text-center">Müşteri İmza</div>
            <div className="border-t border-black pt-0.5 text-center">Servis Yetkilisi</div>
          </div>
        </div>

        <div className="border border-slate-400 rounded p-2">
          <div className="font-extrabold uppercase mb-1">
            2. AŞAMA: SERVİSTEN TESLİM ALMA (ÇIKIŞ)
          </div>
          <div className="mb-3">
            Teslim Tarih/Saat: ..../..../202.. · ....:....
          </div>
          <div className="grid grid-cols-2 gap-2 pt-2">
            <div className="border-t border-black pt-0.5 text-center">
              Teslim Alan Müşteri İmza
            </div>
            <div className="border-t border-black pt-0.5 text-center">
              Teslim Eden Yetkili İmza
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export const PrintModal: React.FC<PrintModalProps> = ({
  payload,
  settings,
  onClose,
  onLoggedSnapshot,
}) => {
  const effectiveMode: FormPrintMode =
    payload.type === 'label' || payload.type === 'report'
      ? 'full-a4'
      : payload.printMode ||
        (settings.formPrinter === 'Termal 80mm'
          ? 'thermal-80mm'
          : settings.formPrintMode || 'two-part-a4');

  const isThermalForm = effectiveMode === 'thermal-80mm';
  const dim = getLabelDimensions(settings.labelSize);

  const handlePrintClick = async () => {
    try {
      const docType =
        payload.type === 'label'
          ? 'Barkod Etiketi'
          : payload.type === 'kabul'
            ? `1. Kabul Formu (${effectiveMode})`
            : payload.type === 'kayip'
              ? `2. Form Getirmedi (${effectiveMode})`
              : 'Genel Servis & Stok Raporu (PDF)';
      const targetLabel =
        payload.type === 'label'
          ? `${payload.part.name} (${payload.part.barcode})`
          : payload.type === 'report'
            ? new Date().toLocaleDateString('tr-TR')
            : `${payload.job.customerName} (${payload.job.plate})`;
      const nextSnap = await logPrintActionApi(docType, targetLabel);
      onLoggedSnapshot?.(nextSnap);
    } catch {
      // non-blocking
    }
    window.print();
  };

  const kayipTitle = settings.kayipFormTitle || DEFAULT_KAYIP_FORM_TITLE;
  const kayipClauses =
    settings.kayipFormClauses?.length > 0
      ? settings.kayipFormClauses
      : DEFAULT_KAYIP_FORM_CLAUSES;

  return (
    <div
      role="dialog"
      aria-modal="true"
      className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs overflow-y-auto p-4 flex items-center justify-center"
    >
      <div className="bg-white rounded-2xl max-w-4xl w-full shadow-2xl border border-slate-200 overflow-hidden">
        <div className="px-5 py-3.5 border-b border-slate-200 flex items-center justify-between">
          <div>
            <h3 className="text-base font-extrabold text-slate-900">
              {payload.type === 'label'
                ? `Barkod Etiketi (${settings.labelPrinterName || settings.labelPrinter} · ${settings.labelSize} mm)`
                : payload.type === 'kabul'
                  ? `1. Kabul Formu (${effectiveMode === 'two-part-a4' ? '2 Parça Yarım A4' : effectiveMode === 'thermal-80mm' ? 'Termal 80mm' : 'Tek Tam A4'})`
                  : payload.type === 'kayip'
                    ? `2. Form Getirmedi / Kayıp Beyanı (${effectiveMode === 'thermal-80mm' ? 'Termal 80mm' : 'A4'})`
                    : 'Genel Servis & Stok Raporu (A4 PDF Önizleme)'}
            </h3>
            <p className="text-xs text-slate-500">
              {payload.type === 'report'
                ? 'Yazdır / PDF Kaydet penceresinden "PDF olarak kaydet" seçerek renkli PDF çıktısı alabilirsiniz'
                : 'Seçilen yazıcı türü ve sayfa düzenine göre otomatik biçimlendirildi'}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Önizlemeyi kapat"
            className="min-h-[40px] min-w-[40px] rounded-xl flex items-center justify-center text-slate-600 hover:bg-slate-100"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-4 sm:p-6 bg-slate-100 flex justify-center overflow-auto max-h-[72vh]">
          <div id="print-sheet-root" className="bg-white text-black shadow-sm">
            {payload.type === 'label' && (
              <div
                className="p-3"
                style={{
                  width: `${dim.widthMm}mm`,
                  minHeight: `${dim.heightMm}mm`,
                }}
              >
                <BarcodeLabel
                  partName={payload.part.name}
                  barcode={payload.part.barcode}
                  compatibleModels={payload.part.compatibleModels}
                  labelSize={settings.labelSize}
                  labelConfig={settings.labelConfig}
                  category={payload.part.category}
                  subcategory={payload.part.subcategory}
                  salePrice={payload.part.salePrice}
                  canSeePrices={typeof payload.part.salePrice === 'number'}
                  previewScale={1.15}
                />
              </div>
            )}

            {payload.type === 'kabul' && effectiveMode === 'two-part-a4' && (
              <div className="w-full max-w-[780px] p-4 space-y-3">
                <KabulCopyBlock
                  copyLabel="MÜŞTERİ NÜSHASI"
                  job={payload.job}
                  settings={settings}
                  compact
                />

                <div className="flex items-center gap-2 text-[10px] font-bold text-slate-500 py-0.5">
                  <Scissors className="w-3.5 h-3.5 shrink-0" />
                  <div className="flex-1 border-t-2 border-dashed border-slate-400" />
                  <span>KESME ÇİZGİSİ (ÜST: MÜŞTERİDE KALIR · ALT: SERVİSTE KALIR)</span>
                  <div className="flex-1 border-t-2 border-dashed border-slate-400" />
                </div>

                <KabulCopyBlock
                  copyLabel="SERVİS NÜSHASI"
                  job={payload.job}
                  settings={settings}
                  compact
                />
              </div>
            )}

            {payload.type === 'kabul' && effectiveMode === 'full-a4' && (
              <div className="w-full max-w-[760px] p-5">
                <KabulCopyBlock
                  copyLabel="SERVİS NÜSHASI"
                  job={payload.job}
                  settings={settings}
                />
              </div>
            )}

            {payload.type === 'kabul' && isThermalForm && (
              <div className="w-[80mm] p-3 text-[10px] leading-snug space-y-2 border border-slate-300">
                <div className="border-b-2 border-black pb-2 text-center">
                  <div className="font-extrabold text-xs">EYÜPOĞULLARI MOTORSİKLET</div>
                  <div className="font-bold">{settings.kabulFormTitle || DEFAULT_KABUL_FORM_TITLE}</div>
                  <div className="font-mono-code">
                    {payload.job.id} · {new Date().toLocaleDateString('tr-TR')}
                  </div>
                </div>
                <div className="space-y-0.5">
                  <div><strong>Müşteri:</strong> {payload.job.customerName}</div>
                  <div><strong>T.C. No:</strong> {payload.job.customerTcNo || '...........'}</div>
                  <div><strong>Tel:</strong> {payload.job.phone || '-'}</div>
                  <div><strong>Plaka:</strong> {payload.job.plate}</div>
                  <div><strong>Şase:</strong> {payload.job.chassisNo || '-'}</div>
                  <div><strong>Model:</strong> {payload.job.motorModel}</div>
                  <div><strong>Arıza:</strong> {payload.job.issueDescription || 'Genel Kontrol'}</div>
                </div>
                <div className="border-t border-b border-dashed border-black py-1.5 space-y-1 text-[9px]">
                  <div>
                    <strong>Bekleme:</strong> {settings.dailyWaitingFee} TL/gün · <strong>Tespit:</strong>{' '}
                    {settings.faultDetectionFee} TL
                  </div>
                  {(settings.kabulFormClauses || DEFAULT_KABUL_FORM_CLAUSES).map((c, idx) => (
                    <div key={idx}>{c}</div>
                  ))}
                </div>
                <div className="pt-2 space-y-3 text-[9px]">
                  <div className="border-t border-black pt-1">
                    1. Giriş İmza (Teslim Etme): ............................
                  </div>
                  <div className="border-t border-black pt-1">
                    2. Çıkış İmza & Tarih (Teslim Alma): ....................
                  </div>
                </div>
              </div>
            )}

            {payload.type === 'kayip' && (
              <div
                className={`p-6 border border-slate-300 ${
                  isThermalForm ? 'w-[80mm] text-[10px]' : 'w-full max-w-[720px] text-sm'
                }`}
              >
                <div className="border-b-2 border-black pb-3 mb-4 flex items-center justify-between gap-2">
                  <div>
                    <div className="font-extrabold text-base tracking-wide">
                      EYÜPOĞULLARI MOTORSİKLET
                    </div>
                    <div className="text-xs font-bold uppercase mt-0.5">{kayipTitle}</div>
                  </div>
                  <div className="text-right text-xs font-mono-code">
                    <div>Kayıt: {payload.job.id}</div>
                    <div>Tarih: {new Date().toLocaleString('tr-TR')}</div>
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-2 text-xs mb-4 border border-slate-300 p-3 rounded">
                  <div>
                    <strong>Araç Sahibi / Müşteri:</strong> {payload.job.customerName}
                  </div>
                  <div>
                    <strong>T.C. Kimlik / Ehliyet No:</strong>{' '}
                    {payload.job.customerTcNo || '.........................'}
                  </div>
                  <div>
                    <strong>Teslim Alan Kişi Adı:</strong>{' '}
                    {payload.job.customerName}
                  </div>
                  <div>
                    <strong>Telefon:</strong> {payload.job.phone || '-'}
                  </div>
                  <div>
                    <strong>Plaka:</strong> {payload.job.plate}
                  </div>
                  <div>
                    <strong>Şase No:</strong> {payload.job.chassisNo || '-'}
                  </div>
                  <div>
                    <strong>Motosiklet:</strong> {payload.job.motorModel}
                  </div>
                  <div>
                    <strong>Giriş / Teslim Tarihi:</strong> {payload.job.deliveryDate}
                  </div>
                </div>

                <div className="border border-slate-300 rounded p-3 text-xs mb-5 space-y-2">
                  <div className="font-bold">Yasal Kayıp Beyanı ve İbra Maddeleri:</div>
                  {kayipClauses.map((clause, idx) => (
                    <p key={idx} className="leading-relaxed text-[11px]">
                      {clause}
                    </p>
                  ))}
                </div>

                <div className="grid grid-cols-2 gap-6 pt-6 text-xs">
                  <div className="border-t border-black pt-1 text-center">
                    Beyan Eden & Aracı Teslim Alan İmza
                    <div className="text-[10px] text-slate-500 mt-0.5">
                      Tarih/Saat: ..../..../202.. · ....:....
                    </div>
                  </div>
                  <div className="border-t border-black pt-1 text-center">
                    Servis Yetkilisi İmza
                    <div className="text-[10px] text-slate-500 mt-0.5">
                      EYÜPOĞULLARI MOTORSİKLET
                    </div>
                  </div>
                </div>
              </div>
            )}

            {payload.type === 'report' && (() => {
              const rep = payload.snapshot;
              const isPatronRep = rep.user.role === 'patron';
              const canSeePricesRep = rep.user.canSeePrices;
              const totalJobsTurnover = rep.jobs.reduce((acc, j) => acc + (j.price || 0), 0);
              const totalEsnafTurnover = rep.esnafSales.reduce((acc, s) => acc + s.finalPrice, 0);
              const totalEsnafProfit = rep.esnafSales.reduce((acc, s) => acc + s.profit, 0);
              const totalStockValue = rep.parts.reduce(
                (acc, p) => acc + (p.salePrice || 0) * p.quantity,
                0
              );
              const totalStockQty = rep.parts.reduce((acc, p) => acc + p.quantity, 0);
              const criticalParts = rep.parts.filter((p) => p.quantity <= p.minCritical);

              return (
                <div className="w-full max-w-[780px] p-6 space-y-5 text-xs text-slate-900">
                  <div className="rounded-xl bg-[#1E3A8A] text-white p-4 flex items-center justify-between gap-4">
                    <div>
                      <div className="text-base font-extrabold tracking-wide">
                        EYÜPOĞULLARI MOTORSİKLET
                      </div>
                      <div className="text-xs text-blue-100 font-semibold mt-0.5">
                        Genel Servis, Stok ve Performans Raporu
                      </div>
                    </div>
                    <div className="text-right font-mono-code text-[11px] text-blue-100">
                      <div>Tarih: {new Date().toLocaleDateString('tr-TR')}</div>
                      <div>Hazırlayan: {rep.user.name}</div>
                    </div>
                  </div>

                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                    <div className="rounded-xl border border-blue-200 bg-blue-50/70 p-3">
                      <div className="text-[10px] font-bold text-blue-800 uppercase">
                        Servis İşleri
                      </div>
                      <div className="text-lg font-extrabold text-blue-950 tabular-nums mt-0.5">
                        {rep.jobs.length} Kayıt
                      </div>
                      {canSeePricesRep && (
                        <div className="text-[11px] font-bold text-blue-700 tabular-nums">
                          {totalJobsTurnover.toLocaleString('tr-TR')} TL
                        </div>
                      )}
                    </div>

                    <div className="rounded-xl border border-teal-200 bg-teal-50/70 p-3">
                      <div className="text-[10px] font-bold text-teal-800 uppercase">
                        Toplam Stok
                      </div>
                      <div className="text-lg font-extrabold text-teal-950 tabular-nums mt-0.5">
                        {rep.parts.length} Çeşit
                      </div>
                      <div className="text-[11px] font-bold text-teal-700 tabular-nums">
                        {totalStockQty} Adet
                      </div>
                    </div>

                    <div className="rounded-xl border border-amber-200 bg-amber-50/70 p-3">
                      <div className="text-[10px] font-bold text-amber-800 uppercase">
                        Kritik Stok
                      </div>
                      <div className="text-lg font-extrabold text-amber-950 tabular-nums mt-0.5">
                        {criticalParts.length} Parça
                      </div>
                      {canSeePricesRep && (
                        <div className="text-[11px] font-bold text-amber-700 tabular-nums">
                          Değer: {totalStockValue.toLocaleString('tr-TR')} TL
                        </div>
                      )}
                    </div>

                    {isPatronRep && (
                      <div className="rounded-xl border border-emerald-200 bg-emerald-50/70 p-3">
                        <div className="text-[10px] font-bold text-emerald-800 uppercase">
                          Esnaf Satış & Kâr
                        </div>
                        <div className="text-lg font-extrabold text-emerald-950 tabular-nums mt-0.5">
                          {totalEsnafTurnover.toLocaleString('tr-TR')} TL
                        </div>
                        <div className="text-[11px] font-bold text-emerald-700 tabular-nums">
                          Net Kâr: +{totalEsnafProfit.toLocaleString('tr-TR')} TL
                        </div>
                      </div>
                    )}
                  </div>

                  <div>
                    <div className="text-xs font-extrabold text-slate-900 uppercase tracking-wide mb-2">
                      Kategori Bazlı Stok Dağılımı
                    </div>
                    <table className="w-full border-collapse border border-slate-200 text-[11px]">
                      <thead>
                        <tr className="bg-slate-100 text-slate-800">
                          <th className="border border-slate-200 px-2.5 py-1.5 text-left">Kategori</th>
                          <th className="border border-slate-200 px-2.5 py-1.5 text-right">Çeşit</th>
                          <th className="border border-slate-200 px-2.5 py-1.5 text-right">Toplam Adet</th>
                          <th className="border border-slate-200 px-2.5 py-1.5 text-right">Kritik</th>
                          {canSeePricesRep && (
                            <th className="border border-slate-200 px-2.5 py-1.5 text-right">
                              Satış Değeri
                            </th>
                          )}
                        </tr>
                      </thead>
                      <tbody>
                        {rep.categories.map((cat) => {
                          const catParts = rep.parts.filter((p) => p.category === cat.name);
                          const catQty = catParts.reduce((a, p) => a + p.quantity, 0);
                          const catCrit = catParts.filter((p) => p.quantity <= p.minCritical).length;
                          const catVal = catParts.reduce(
                            (a, p) => a + (p.salePrice || 0) * p.quantity,
                            0
                          );
                          return (
                            <tr key={cat.id}>
                              <td className="border border-slate-200 px-2.5 py-1.5 font-bold">
                                {cat.name}
                              </td>
                              <td className="border border-slate-200 px-2.5 py-1.5 text-right tabular-nums">
                                {catParts.length}
                              </td>
                              <td className="border border-slate-200 px-2.5 py-1.5 text-right tabular-nums">
                                {catQty}
                              </td>
                              <td className="border border-slate-200 px-2.5 py-1.5 text-right tabular-nums">
                                {catCrit}
                              </td>
                              {canSeePricesRep && (
                                <td className="border border-slate-200 px-2.5 py-1.5 text-right tabular-nums font-bold">
                                  {catVal.toLocaleString('tr-TR')} TL
                                </td>
                              )}
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>

                  <div>
                    <div className="text-xs font-extrabold text-slate-900 uppercase tracking-wide mb-2">
                      Son Servis Kayıtları (İlk 12)
                    </div>
                    <table className="w-full border-collapse border border-slate-200 text-[11px]">
                      <thead>
                        <tr className="bg-blue-50 text-blue-950">
                          <th className="border border-slate-200 px-2.5 py-1.5 text-left">Müşteri</th>
                          <th className="border border-slate-200 px-2.5 py-1.5 text-left">Plaka / Model</th>
                          <th className="border border-slate-200 px-2.5 py-1.5 text-left">Durum</th>
                          {canSeePricesRep && (
                            <th className="border border-slate-200 px-2.5 py-1.5 text-right">Tutar</th>
                          )}
                        </tr>
                      </thead>
                      <tbody>
                        {rep.jobs.slice(0, 12).map((job) => (
                          <tr key={job.id}>
                            <td className="border border-slate-200 px-2.5 py-1.5 font-semibold">
                              {job.customerName}
                            </td>
                            <td className="border border-slate-200 px-2.5 py-1.5">
                              {job.plate} · {job.motorModel}
                            </td>
                            <td className="border border-slate-200 px-2.5 py-1.5 font-bold">
                              {job.status}
                            </td>
                            {canSeePricesRep && (
                              <td className="border border-slate-200 px-2.5 py-1.5 text-right tabular-nums">
                                {(job.price || 0).toLocaleString('tr-TR')} TL
                              </td>
                            )}
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              );
            })()}
          </div>
        </div>

        <div className="px-5 py-3.5 border-t border-slate-200 flex items-center justify-end gap-2 bg-white">
          <button
            type="button"
            onClick={onClose}
            className="min-h-[44px] px-4 rounded-xl border border-slate-300 text-sm font-bold text-slate-700 hover:bg-slate-50"
          >
            Kapat
          </button>
          <button
            type="button"
            onClick={() => void handlePrintClick()}
            className="min-h-[44px] px-5 rounded-xl bg-[#1D4ED8] hover:bg-[#1E40AF] text-white text-sm font-bold flex items-center gap-2"
          >
            <Printer className="w-4 h-4" />
            Yazdır / PDF Kaydet
          </button>
        </div>
      </div>
    </div>
  );
};
