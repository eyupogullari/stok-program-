import type { LabelSizeType } from '../types/app';

export interface LabelDimensions {
  widthMm: number;
  heightMm: number;
  titleFontPx: number;
  subtitleFontPx: number;
  barcodeHeightPx: number;
  metaFontPx: number;
  paddingPx: number;
}

export function getLabelDimensions(size: LabelSizeType): LabelDimensions {
  switch (size) {
    case '40x20':
      return {
        widthMm: 40,
        heightMm: 20,
        titleFontPx: 11,
        subtitleFontPx: 10,
        barcodeHeightPx: 26,
        metaFontPx: 7.5,
        paddingPx: 6,
      };
    case '50x30':
      return {
        widthMm: 50,
        heightMm: 30,
        titleFontPx: 14,
        subtitleFontPx: 13,
        barcodeHeightPx: 42,
        metaFontPx: 9.5,
        paddingPx: 10,
      };
    case '60x40':
      return {
        widthMm: 60,
        heightMm: 40,
        titleFontPx: 17,
        subtitleFontPx: 15,
        barcodeHeightPx: 54,
        metaFontPx: 11,
        paddingPx: 12,
      };
    case '80x50':
      return {
        widthMm: 80,
        heightMm: 50,
        titleFontPx: 21,
        subtitleFontPx: 18,
        barcodeHeightPx: 68,
        metaFontPx: 12.5,
        paddingPx: 16,
      };
  }
}

export interface BarcodeBar {
  x: number;
  width: number;
}

/**
 * Görsel 1'deki kutu etiketine uygun, deterministik ve okunabilir barkod çubuk dizisi üretir.
 * Guard barlar + karakter kodlaması ile gerçekçi termal barkod deseni oluşturur.
 */
export function generateBarcodeBars(code: string): {
  bars: BarcodeBar[];
  totalWidth: number;
} {
  const clean = (code || '8691234567890').trim();
  const bars: BarcodeBar[] = [];
  let cursor = 0;

  // Start guard: 101
  bars.push({ x: cursor, width: 2 });
  cursor += 4;
  bars.push({ x: cursor, width: 2 });
  cursor += 4;

  for (let i = 0; i < clean.length; i++) {
    const chCode = clean.charCodeAt(i);
    // Deterministic 4-bar pattern per character
    const w1 = ((chCode >> 0) & 1) ? 3 : 1.5;
    const s1 = ((chCode >> 1) & 1) ? 2.5 : 1.5;
    const w2 = ((chCode >> 2) & 1) ? 2.5 : 1;
    const s2 = ((chCode >> 3) & 1) ? 3 : 1.5;
    const w3 = ((chCode >> 4) & 1) ? 2 : 3;
    const s3 = ((chCode >> 5) & 1) ? 1.5 : 2.5;

    bars.push({ x: cursor, width: w1 });
    cursor += w1 + s1;
    bars.push({ x: cursor, width: w2 });
    cursor += w2 + s2;
    bars.push({ x: cursor, width: w3 });
    cursor += w3 + s3;

    // Middle separator for 13-digit EAN feel
    if (clean.length >= 8 && i === Math.floor(clean.length / 2) - 1) {
      bars.push({ x: cursor, width: 1.5 });
      cursor += 3.5;
      bars.push({ x: cursor, width: 1.5 });
      cursor += 4;
    }
  }

  // End guard: 101
  bars.push({ x: cursor, width: 2 });
  cursor += 4;
  bars.push({ x: cursor, width: 2 });
  cursor += 2;

  return {
    bars,
    totalWidth: Math.ceil(cursor),
  };
}
