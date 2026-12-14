import React, { useState } from 'react';
import { Clock, Search, ShoppingCart, Wrench, X } from 'lucide-react';
import type { AppDataSnapshot, StockPart } from '../types/app';
import { recordPartSearchApi } from '../utils/api';

interface PartsSearchScreenProps {
  snapshot: AppDataSnapshot;
  onSnapshotChange: (snapshot: AppDataSnapshot) => void;
}

export const PartsSearchScreen: React.FC<PartsSearchScreenProps> = ({
  snapshot,
  onSnapshotChange,
}) => {
  const [query, setQuery] = useState('zi');
  const [selectedIds, setSelectedIds] = useState<string[]>([]);

  const norm = query.trim().toLocaleLowerCase('tr-TR');
  const results = snapshot.parts.filter((part) => {
    if (!norm) return true;
    return (
      part.name.toLocaleLowerCase('tr-TR').includes(norm) ||
      part.category.toLocaleLowerCase('tr-TR').includes(norm) ||
      (part.subcategory || '').toLocaleLowerCase('tr-TR').includes(norm) ||
      part.compatibleModels.toLocaleLowerCase('tr-TR').includes(norm) ||
      part.barcode.includes(norm)
    );
  });

  const handleSearchCommit = async (text: string) => {
    setQuery(text);
    if (text.trim().length >= 2) {
      try {
        const updated = await recordPartSearchApi(text.trim());
        onSnapshotChange(updated);
      } catch {
        // ignore
      }
    }
  };

  const toggleCart = (part: StockPart) => {
    setSelectedIds((prev) =>
      prev.includes(part.id) ? prev.filter((id) => id !== part.id) : [...prev, part.id]
    );
  };

  return (
    <div className="max-w-5xl mx-auto space-y-4">
      <div className="flex items-center justify-between gap-2">
        <div className="relative flex-1">
          <Search className="w-5 h-5 text-slate-400 absolute left-3.5 top-3" />
          <input
            type="text"
            aria-label="Yedek parça ara"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            onBlur={() => void handleSearchCommit(query)}
            placeholder="Parça adı, barkod veya uyumlu model..."
            className="w-full min-h-[46px] pl-11 pr-10 rounded-2xl bg-white border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-[#D97706]"
          />
          {query && (
            <button
              type="button"
              aria-label="Aramayı temizle"
              onClick={() => setQuery('')}
              className="absolute right-2 top-1.5 min-h-[36px] min-w-[36px] flex items-center justify-center text-slate-400 hover:text-slate-700"
            >
              <X className="w-4 h-4" />
            </button>
          )}
        </div>

        <div className="relative min-h-[46px] px-3.5 rounded-2xl bg-white border border-slate-200 flex items-center gap-2 shrink-0">
          <ShoppingCart className="w-5 h-5 text-slate-700" />
          <span className="w-5 h-5 rounded-full bg-[#D97706] text-white text-xs font-extrabold flex items-center justify-center tabular-nums">
            {selectedIds.length}
          </span>
        </div>
      </div>

      {/* Sonuç Listesi — Görsel 8 */}
      <div className="bg-white rounded-2xl border border-slate-200 divide-y divide-slate-100 overflow-hidden shadow-xs">
        {results.length === 0 ? (
          <div className="p-6 text-center text-sm text-slate-500">
            Aradığınız kritere uygun parça bulunamadı.
          </div>
        ) : (
          results.map((part, idx) => {
            const inCart = selectedIds.includes(part.id);
            return (
              <button
                key={part.id}
                type="button"
                onClick={() => toggleCart(part)}
                className={`w-full p-4 flex items-center justify-between gap-3 text-left transition-colors ${
                  inCart || idx === 0
                    ? 'bg-[#DBEAFE]/55 hover:bg-[#DBEAFE]/80'
                    : 'hover:bg-slate-50'
                }`}
              >
                <div className="flex items-start gap-3.5 min-w-0">
                  <div
                    className={`w-10 h-10 rounded-full flex items-center justify-center shrink-0 ${
                      idx === 0
                        ? 'bg-[#D97706] text-white'
                        : idx === 1
                          ? 'bg-slate-200 text-slate-600'
                          : 'bg-[#1D4ED8] text-white'
                    }`}
                  >
                    <Wrench className="w-5 h-5" />
                  </div>
                  <div className="min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="text-base font-extrabold text-slate-900">{part.name}</span>
                      <span className="px-2 py-0.5 rounded-md bg-slate-100 text-slate-700 text-[10px] font-bold">
                        {part.category}
                        {part.subcategory ? ` · ${part.subcategory}` : ''}
                      </span>
                    </div>
                    <div className="text-xs text-slate-600 mt-0.5 tabular-nums">
                      Stok: <strong>{part.quantity} adet</strong> · Uyumlu Modeller:{' '}
                      {part.compatibleModels}
                    </div>
                  </div>
                </div>

                <div className="text-right shrink-0">
                  {snapshot.user.canSeePrices && typeof part.salePrice === 'number' && (
                    <div className="text-sm font-extrabold text-slate-900 tabular-nums">
                      {part.salePrice.toLocaleString('tr-TR')} TL
                    </div>
                  )}
                  <div className="text-[11px] font-bold text-[#1D4ED8] mt-0.5">
                    {inCart ? 'Listede ✓' : '+ Seç'}
                  </div>
                </div>
              </button>
            );
          })
        )}
      </div>

      {/* Son Arananlar — Görsel 8 */}
      <div className="bg-slate-200/70 rounded-2xl p-4 space-y-2.5">
        <div className="flex items-center gap-1.5 text-xs font-bold text-slate-700">
          <Clock className="w-4 h-4" />
          <span>Son arananlar</span>
        </div>
        <div className="flex flex-wrap gap-2">
          {snapshot.recentPartSearches.map((term) => (
            <button
              key={term}
              type="button"
              onClick={() => void handleSearchCommit(term)}
              className="px-4 py-2 rounded-full bg-white border border-slate-300 text-xs font-semibold text-slate-800 hover:border-[#D97706] transition-colors"
            >
              {term}
            </button>
          ))}
        </div>
      </div>
    </div>
  );
};
