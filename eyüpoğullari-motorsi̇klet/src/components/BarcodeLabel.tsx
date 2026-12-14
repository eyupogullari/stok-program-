import React from 'react';
import type { LabelSizeType, LabelTemplateConfig } from '../types/app';
import { generateBarcodeBars, getLabelDimensions } from '../utils/barcode';
import { DEFAULT_LABEL_CONFIG } from '../utils/pricing';

interface BarcodeLabelProps {
  partName: string;
  barcode: string;
  compatibleModels: string;
  labelSize: LabelSizeType;
  previewScale?: number;
  labelConfig?: LabelTemplateConfig;
  category?: string;
  subcategory?: string;
  salePrice?: number;
  canSeePrices?: boolean;
}

/**
 * Düzenlenebilir Termal Barkod Etiketi:
 * Seçilen etiket boyutuna (40x20, 50x30, 60x40, 80x50) ve kullanıcının
 * etiket düzenleme ayarlarına (başlık, kategori, fiyat, ek not, yazı ölçeği) göre otomatik uyarlanır.
 */
export const BarcodeLabel: React.FC<BarcodeLabelProps> = ({
  partName,
  barcode,
  compatibleModels,
  labelSize,
  previewScale = 1,
  labelConfig,
  category,
  subcategory,
  salePrice,
  canSeePrices = true,
}) => {
  const cfg = { ...DEFAULT_LABEL_CONFIG, ...(labelConfig || {}) };
  const dim = getLabelDimensions(labelSize);
  const { bars, totalWidth } = generateBarcodeBars(barcode);
  const scale = previewScale;
  const textScale = Math.min(1.3, Math.max(0.75, cfg.fontScale || 1));

  return (
    <div
      className="bg-white border border-slate-300 rounded-lg shadow-xs text-black flex flex-col justify-between select-none mx-auto"
      style={{
        width: `${dim.widthMm * 4.5 * scale}px`,
        minHeight: `${dim.heightMm * 4.5 * scale}px`,
        padding: `${dim.paddingPx * scale}px`,
      }}
    >
      <div>
        <div className="flex items-start justify-between gap-1">
          {cfg.showBrandTitle && cfg.brandTitle.trim() && (
            <div
              className="font-extrabold tracking-tight leading-tight uppercase truncate"
              style={{ fontSize: `${dim.titleFontPx * scale * textScale}px` }}
            >
              {cfg.brandTitle}
            </div>
          )}
          {cfg.showPrice && canSeePrices && typeof salePrice === 'number' && (
            <div
              className="font-extrabold tabular-nums shrink-0"
              style={{ fontSize: `${dim.subtitleFontPx * scale * textScale}px` }}
            >
              {salePrice.toLocaleString('tr-TR')} ₺
            </div>
          )}
        </div>

        <div
          className="font-bold leading-tight text-slate-900 truncate"
          style={{ fontSize: `${dim.subtitleFontPx * scale * textScale}px` }}
        >
          {partName}
        </div>

        {cfg.showCategory && category && (
          <div
            className="text-slate-600 font-semibold leading-tight truncate"
            style={{ fontSize: `${Math.max(7.5, dim.metaFontPx - 0.5) * scale * textScale}px` }}
          >
            {category}
            {subcategory ? ` · ${subcategory}` : ''}
          </div>
        )}
      </div>

      <div className="my-1">
        <svg
          viewBox={`0 0 ${totalWidth} 50`}
          className="w-full"
          style={{ height: `${dim.barcodeHeightPx * scale}px` }}
          preserveAspectRatio="none"
          aria-label={`Barkod ${barcode}`}
        >
          {bars.map((bar, idx) => (
            <rect
              key={idx}
              x={bar.x}
              y={0}
              width={bar.width}
              height={50}
              fill="#000000"
            />
          ))}
        </svg>
        <div
          className="text-center font-mono-code font-bold tracking-widest mt-0.5"
          style={{ fontSize: `${(dim.metaFontPx + 1.5) * scale * textScale}px` }}
        >
          {barcode}
        </div>
      </div>

      <div className="text-center text-slate-800 leading-tight font-medium space-y-0.5">
        {cfg.showCompatibleModels && (
          <div
            className="line-clamp-2"
            style={{ fontSize: `${dim.metaFontPx * scale * textScale}px` }}
          >
            {cfg.footerPrefix ? `${cfg.footerPrefix} ` : ''}
            {compatibleModels}
          </div>
        )}
        {cfg.customNote.trim() && (
          <div
            className="font-bold text-slate-900 truncate"
            style={{ fontSize: `${Math.max(7.5, dim.metaFontPx - 0.5) * scale * textScale}px` }}
          >
            {cfg.customNote}
          </div>
        )}
      </div>
    </div>
  );
};
