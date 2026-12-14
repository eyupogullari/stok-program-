import React, { useState } from 'react';
import {
  AlertTriangle,
  BarChart3,
  Briefcase,
  CheckCircle2,
  FileSpreadsheet,
  FileText,
  Layers,
  Lock,
  Package,
  TrendingUp,
  Wrench,
  Zap,
} from 'lucide-react';
import type { AppDataSnapshot, JobStatus } from '../types/app';
import { exportReportToExcelFile } from '../utils/stockExcel';
import type { PrintPayload } from './PrintModal';

interface ReportsScreenProps {
  snapshot: AppDataSnapshot;
  onPrint?: (payload: PrintPayload) => void;
}

const JOB_STATUS_COLORS: Array<{
  status: JobStatus;
  barClass: string;
  badgeClass: string;
}> = [
  {
    status: 'Beklemede',
    barClass: 'bg-amber-500',
    badgeClass: 'bg-amber-100 text-amber-900 border-amber-200',
  },
  {
    status: 'Devam Ediyor',
    barClass: 'bg-blue-600',
    badgeClass: 'bg-blue-100 text-blue-900 border-blue-200',
  },
  {
    status: 'Tamamlandı',
    barClass: 'bg-emerald-600',
    badgeClass: 'bg-emerald-100 text-emerald-900 border-emerald-200',
  },
  {
    status: 'İptal',
    barClass: 'bg-slate-400',
    badgeClass: 'bg-slate-100 text-slate-800 border-slate-300',
  },
];

const CATEGORY_BAR_PALETTE = [
  'from-blue-600 to-indigo-500',
  'from-teal-600 to-emerald-500',
  'from-amber-500 to-orange-500',
  'from-violet-600 to-purple-500',
  'from-sky-600 to-cyan-500',
];

export const ReportsScreen: React.FC<ReportsScreenProps> = ({ snapshot, onPrint }) => {
  const { user, jobs, parts, categories, esnafSales, settings } = snapshot;
  const isPatron = user.role === 'patron';
  const canSeePrices = user.canSeePrices;
  const [notice, setNotice] = useState<string | null>(null);

  const totalJobsTurnover = jobs.reduce((acc, j) => acc + (j.price || 0), 0);
  const totalEsnafTurnover = esnafSales.reduce((acc, s) => acc + s.finalPrice, 0);
  const totalEsnafProfit = esnafSales.reduce((acc, s) => acc + s.profit, 0);
  const totalStockValue = parts.reduce((acc, p) => acc + (p.salePrice || 0) * p.quantity, 0);
  const totalStockQty = parts.reduce((acc, p) => acc + p.quantity, 0);
  const criticalParts = parts.filter((p) => p.quantity <= p.minCritical);
  const completedJobsCount = jobs.filter((j) => j.status === 'Tamamlandı').length;

  const categoryStats = categories.map((cat, index) => {
    const catParts = parts.filter((p) => p.category === cat.name);
    const qty = catParts.reduce((a, p) => a + p.quantity, 0);
    const crit = catParts.filter((p) => p.quantity <= p.minCritical).length;
    const value = catParts.reduce((a, p) => a + (p.salePrice || 0) * p.quantity, 0);
    return {
      id: cat.id,
      name: cat.name,
      skuCount: catParts.length,
      qty,
      crit,
      value,
      gradient: CATEGORY_BAR_PALETTE[index % CATEGORY_BAR_PALETTE.length],
    };
  });

  const maxCatQty = Math.max(1, ...categoryStats.map((c) => c.qty));
  const totalJobsSafe = Math.max(1, jobs.length);

  const handleExcelExport = () => {
    exportReportToExcelFile(snapshot);
    setNotice('Rapor çoklu sayfa Excel (.xlsx) olarak indirildi.');
  };

  return (
    <div className="space-y-5">
      {/* Renkli Üst Özet Başlığı ve PDF / Excel Çıktı Araçları */}
      <div className="rounded-3xl bg-gradient-to-r from-[#1E3A8A] via-[#1D4ED8] to-[#0F766E] p-5 text-white shadow-md flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="flex items-start gap-3.5">
          <div className="w-12 h-12 rounded-2xl bg-white/15 border border-white/25 flex items-center justify-center shrink-0">
            <BarChart3 className="w-6 h-6 text-amber-200" />
          </div>
          <div>
            <div className="text-[11px] font-bold uppercase tracking-wider text-blue-100">
              Canlı Atölye Analizi
            </div>
            <h2 className="text-lg sm:text-xl font-extrabold tracking-tight">
              Servis, Stok ve Finans Raporları
            </h2>
            <p className="text-xs text-blue-100/90 mt-0.5">
              Tüm servis işleri, kategori stok dağılımı ve esnaf kâr özetini renkli PDF veya Excel formatında dışa aktarın.
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          {onPrint && (
            <button
              type="button"
              onClick={() => onPrint({ type: 'report', snapshot })}
              className="min-h-[42px] px-4 rounded-xl bg-white text-[#1E3A8A] hover:bg-blue-50 text-xs font-extrabold flex items-center gap-1.5 shadow-xs"
            >
              <FileText className="w-4 h-4" /> PDF İndir / Yazdır
            </button>
          )}
          <button
            type="button"
            onClick={handleExcelExport}
            className="min-h-[42px] px-4 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 text-xs font-extrabold flex items-center gap-1.5 shadow-xs"
          >
            <FileSpreadsheet className="w-4 h-4" /> Excel İndir (.xlsx)
          </button>
        </div>
      </div>

      {notice && (
        <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-xs font-semibold text-emerald-800">
          {notice}
        </div>
      )}

      {/* 4 Renkli Özet KPI Kutusu */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
        <div className="rounded-2xl border border-blue-200 bg-gradient-to-br from-white to-blue-50/90 p-4 shadow-xs border-l-4 border-l-[#1D4ED8]">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-blue-900">Servis İş Toplamı</span>
            <span className="w-8 h-8 rounded-xl bg-blue-100 text-[#1D4ED8] flex items-center justify-center">
              <Wrench className="w-4 h-4" />
            </span>
          </div>
          <div className="text-2xl font-extrabold text-slate-900 tabular-nums mt-2">
            {canSeePrices
              ? `${totalJobsTurnover.toLocaleString('tr-TR')} TL`
              : `${jobs.length} İş Emri`}
          </div>
          <div className="text-[11px] font-semibold text-blue-800 mt-1">
            {jobs.length} kayıt · {completedJobsCount} tamamlanan
          </div>
        </div>

        <div className="rounded-2xl border border-emerald-200 bg-gradient-to-br from-white to-emerald-50/90 p-4 shadow-xs border-l-4 border-l-emerald-600">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-emerald-900">
              {isPatron ? 'Esnaf Satış & Net Kâr' : 'Tamamlanan Servisler'}
            </span>
            <span className="w-8 h-8 rounded-xl bg-emerald-100 text-emerald-700 flex items-center justify-center">
              {isPatron ? (
                <TrendingUp className="w-4 h-4" />
              ) : (
                <CheckCircle2 className="w-4 h-4" />
              )}
            </span>
          </div>
          <div className="text-2xl font-extrabold text-emerald-800 tabular-nums mt-2">
            {isPatron
              ? `${totalEsnafTurnover.toLocaleString('tr-TR')} TL`
              : `${completedJobsCount} / ${jobs.length}`}
          </div>
          <div className="text-[11px] font-semibold text-emerald-700 mt-1">
            {isPatron
              ? `Net Kâr: +${totalEsnafProfit.toLocaleString('tr-TR')} TL (${esnafSales.length} işlem)`
              : 'Serviste tamamlanan veya teslim edilen araçlar'}
          </div>
        </div>

        <div className="rounded-2xl border border-teal-200 bg-gradient-to-br from-white to-teal-50/90 p-4 shadow-xs border-l-4 border-l-[#0F766E]">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-teal-900">
              {canSeePrices ? 'Stok Satış Değeri' : 'Toplam Stok Adedi'}
            </span>
            <span className="w-8 h-8 rounded-xl bg-teal-100 text-[#0F766E] flex items-center justify-center">
              <Package className="w-4 h-4" />
            </span>
          </div>
          <div className="text-2xl font-extrabold text-slate-900 tabular-nums mt-2">
            {canSeePrices
              ? `${totalStockValue.toLocaleString('tr-TR')} TL`
              : `${totalStockQty} Adet`}
          </div>
          <div className="text-[11px] font-semibold text-teal-800 mt-1">
            {parts.length} farklı parça · {totalStockQty} toplam adet
          </div>
        </div>

        <div className="rounded-2xl border border-amber-200 bg-gradient-to-br from-white to-amber-50/90 p-4 shadow-xs border-l-4 border-l-amber-500">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-amber-900">Kritik Stok & Kategoriler</span>
            <span className="w-8 h-8 rounded-xl bg-amber-100 text-amber-700 flex items-center justify-center">
              <AlertTriangle className="w-4 h-4" />
            </span>
          </div>
          <div className="text-2xl font-extrabold text-amber-800 tabular-nums mt-2">
            {criticalParts.length} Kritik
          </div>
          <div className="text-[11px] font-semibold text-amber-800 mt-1">
            {categories.length} ana parça kategorisi aktif
          </div>
        </div>
      </div>

      {/* Görsel Dağılım Grafikleri: Kategori Stokları + İş Durumları */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <section className="bg-white rounded-2xl border border-slate-200 shadow-xs overflow-hidden">
          <div className="px-5 py-3.5 bg-gradient-to-r from-blue-50 via-indigo-50 to-white border-b border-blue-100 flex items-center justify-between">
            <div className="flex items-center gap-2 font-extrabold text-slate-900 text-sm">
              <Layers className="w-4 h-4 text-[#1D4ED8]" />
              <span>Kategori Bazlı Stok Dağılımı</span>
            </div>
            <span className="text-[11px] font-bold text-blue-800 bg-blue-100/80 px-2.5 py-0.5 rounded-lg">
              {categories.length} Kategori
            </span>
          </div>

          <div className="p-5 space-y-3.5">
            {categoryStats.map((cat) => {
              const pct = Math.round((cat.qty / maxCatQty) * 100);
              return (
                <div key={cat.id} className="space-y-1.5">
                  <div className="flex items-center justify-between text-xs">
                    <div className="flex items-center gap-2 font-extrabold text-slate-900">
                      <span>{cat.name}</span>
                      <span className="text-[11px] font-semibold text-slate-500">
                        ({cat.skuCount} çeşit · {cat.qty} adet)
                      </span>
                      {cat.crit > 0 && (
                        <span className="px-1.5 py-0.5 rounded bg-amber-100 text-amber-800 text-[10px] font-bold">
                          {cat.crit} kritik
                        </span>
                      )}
                    </div>
                    {canSeePrices && (
                      <span className="font-extrabold text-slate-800 tabular-nums">
                        {cat.value.toLocaleString('tr-TR')} TL
                      </span>
                    )}
                  </div>
                  <div className="w-full h-3 rounded-full bg-slate-100 overflow-hidden">
                    <div
                      className={`h-full rounded-full bg-gradient-to-r ${cat.gradient} transition-all`}
                      style={{ width: `${Math.max(cat.qty > 0 ? 8 : 0, pct)}%` }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </section>

        <section className="bg-white rounded-2xl border border-slate-200 shadow-xs overflow-hidden">
          <div className="px-5 py-3.5 bg-gradient-to-r from-teal-50 via-emerald-50 to-white border-b border-teal-100 flex items-center justify-between">
            <div className="flex items-center gap-2 font-extrabold text-slate-900 text-sm">
              <CheckCircle2 className="w-4 h-4 text-[#0F766E]" />
              <span>Servis İş Durumu Dağılımı</span>
            </div>
            <span className="text-[11px] font-bold text-teal-800 bg-teal-100/80 px-2.5 py-0.5 rounded-lg">
              {jobs.length} Toplam İş
            </span>
          </div>

          <div className="p-5 space-y-3">
            {JOB_STATUS_COLORS.map((item) => {
              const count = jobs.filter((j) => j.status === item.status).length;
              const pct = Math.round((count / totalJobsSafe) * 100);
              return (
                <div key={item.status} className="space-y-1">
                  <div className="flex items-center justify-between text-xs">
                    <span
                      className={`px-2 py-0.5 rounded-md border text-[11px] font-bold ${item.badgeClass}`}
                    >
                      {item.status}
                    </span>
                    <span className="font-extrabold text-slate-800 tabular-nums">
                      {count} araç (%{pct})
                    </span>
                  </div>
                  <div className="w-full h-2.5 rounded-full bg-slate-100 overflow-hidden">
                    <div
                      className={`h-full rounded-full ${item.barClass} transition-all`}
                      style={{ width: `${count > 0 ? Math.max(6, pct) : 0}%` }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </section>
      </div>

      {/* Kritik Stok Uyarı Tablosu (Varsa) */}
      {criticalParts.length > 0 && (
        <section className="bg-white rounded-2xl border border-amber-200 shadow-xs overflow-hidden">
          <div className="px-5 py-3.5 bg-gradient-to-r from-amber-50 via-orange-50 to-white border-b border-amber-200 flex items-center justify-between">
            <div className="flex items-center gap-2 font-extrabold text-amber-950 text-sm">
              <AlertTriangle className="w-4 h-4 text-amber-600" />
              <span>Kritik Stok Seviyesindeki Parçalar</span>
            </div>
            <span className="text-[11px] font-bold px-2.5 py-0.5 rounded-lg bg-amber-100 text-amber-900">
              {criticalParts.length} Ürün Sipariş Bekliyor
            </span>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="bg-amber-50/60 text-slate-700 border-b border-amber-100">
                  <th className="px-4 py-2.5">Parça Adı</th>
                  <th className="px-4 py-2.5">Kategori / Alt Bölüm</th>
                  <th className="px-4 py-2.5">Barkod</th>
                  <th className="px-4 py-2.5 text-right">Mevcut</th>
                  <th className="px-4 py-2.5 text-right">Kritik Sınır</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {criticalParts.map((part) => (
                  <tr key={part.id} className="hover:bg-amber-50/30">
                    <td className="px-4 py-2.5 font-bold text-slate-900">{part.name}</td>
                    <td className="px-4 py-2.5 text-slate-600">
                      {part.category}
                      {part.subcategory ? ` · ${part.subcategory}` : ''}
                    </td>
                    <td className="px-4 py-2.5 font-mono-code text-slate-500">{part.barcode}</td>
                    <td className="px-4 py-2.5 text-right tabular-nums font-extrabold text-amber-700">
                      {part.quantity}
                    </td>
                    <td className="px-4 py-2.5 text-right tabular-nums text-slate-600">
                      {part.minCritical}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}

      {/* Görsel 5: Patron Görünümü vs Teknisyen Görünümü */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div className="bg-white rounded-2xl border border-indigo-200 shadow-xs overflow-hidden">
          <div className="px-5 py-3.5 bg-gradient-to-r from-[#1E3A8A] to-[#2563EB] text-white flex items-center justify-between">
            <div className="flex items-center gap-2 font-extrabold text-sm">
              <Briefcase className="w-4 h-4" />
              <span>Patron Görünümü</span>
            </div>
            <Zap className="w-4 h-4 text-amber-300" />
          </div>

          <div className="p-5 space-y-3">
            <h4 className="text-base font-extrabold text-slate-900">
              Kâr/Zarar Özeti (Zarar Koruma Hesabı)
            </h4>
            <div className="space-y-2 text-sm">
              <div className="flex justify-between">
                <span className="text-slate-600">Alış Fiyatı</span>
                <span className="font-bold tabular-nums">400 TL</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-600">Liste Satış (Kâr %15)</span>
                <span className="font-bold tabular-nums">460 TL</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-600">Esnaf İskonto %10 (460 TL üzerinden)</span>
                <span className="font-bold text-rose-600 tabular-nums">-46 TL</span>
              </div>
              <div className="flex justify-between border-t border-slate-100 pt-2">
                <span className="font-bold text-slate-800">Net Kâr</span>
                <span className="font-extrabold text-emerald-700 tabular-nums">+14 TL</span>
              </div>
            </div>

            <div className="rounded-xl border border-emerald-500 bg-emerald-50/70 px-3 py-2 text-xs font-bold text-emerald-800 flex items-center gap-1.5">
              <TrendingUp className="w-4 h-4" />
              Toplam Kâr: 14 TL · Zarar koruma kuralı aktif
            </div>
          </div>
        </div>

        <div className="bg-white rounded-2xl border border-amber-200 shadow-xs overflow-hidden">
          <div className="px-5 py-3.5 bg-gradient-to-r from-[#D97706] to-[#F59E0B] text-white flex items-center justify-between">
            <div className="flex items-center gap-2 font-extrabold text-sm">
              <Wrench className="w-4 h-4" />
              <span>Teknisyen Görünümü</span>
            </div>
            <Lock className="w-4 h-4 text-amber-100" />
          </div>

          <div className="p-5 space-y-3">
            <h4 className="text-base font-extrabold text-slate-900">Satış Bilgisi</h4>
            <div className="text-xs text-slate-500 flex items-center gap-1.5">
              <Lock className="w-3.5 h-3.5" />
              <span>
                {settings.patronControlsPriceVisibility
                  ? 'Sınırlı Erişim (Fiyatlar Gizli)'
                  : 'Yetkili Teknisyen Satış Görünümü'}
              </span>
            </div>

            <div className="flex justify-between items-center py-2 border-y border-slate-100 text-sm">
              <span className="text-slate-600">Satış Fiyatı</span>
              <span className="font-extrabold text-slate-900 tabular-nums">
                {settings.patronControlsPriceVisibility ? 'Gizli (Patron Kilidi)' : '414 TL'}
              </span>
            </div>

            <div className="rounded-xl bg-blue-50 border border-blue-200 p-3 text-xs text-blue-950 flex items-start gap-2">
              <Lock className="w-4 h-4 text-[#1D4ED8] shrink-0 mt-0.5" />
              <span>
                Maliyet, indirim ve kâr detayları teknisyene kesinlikle gösterilmez; yetkisi olmayan özellikler ekranından tamamen kaldırılır.
              </span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
