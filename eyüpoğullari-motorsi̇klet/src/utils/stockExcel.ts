import * as XLSX from 'xlsx';
import type {
  AppDataSnapshot,
  BulkStockImportMode,
  PartCategoryConfig,
  StockImportRowInput,
  StockPart,
} from '../types/app';
import {
  generateNextPartBarcode,
  normalizeCategoryName,
  normalizeText,
} from './pricing';

export const STOCK_EXCEL_HEADERS_PATRON = [
  'Barkod',
  'Parça Adı',
  'Ana Kategori',
  'Alt Bölüm',
  'Stok Adedi',
  'Kritik Stok Sınırı',
  'Alış Fiyatı (TL)',
  'Satış Fiyatı (TL)',
  'Uyumlu Modeller',
] as const;

export const STOCK_EXCEL_HEADERS_TECH = [
  'Barkod',
  'Parça Adı',
  'Ana Kategori',
  'Alt Bölüm',
  'Stok Adedi',
  'Kritik Stok Sınırı',
  'Satış Fiyatı (TL)',
  'Uyumlu Modeller',
] as const;

export function parseLocalizedNumber(raw: unknown): number | null {
  if (typeof raw === 'number') {
    return Number.isFinite(raw) ? raw : null;
  }
  if (typeof raw !== 'string') return null;
  const cleaned = raw.replace(/[^\d,.-]/g, '').trim();
  if (!cleaned) return null;

  // Türkçe "1.250,50" -> "1250.50", "450,5" -> "450.5"
  let normalized = cleaned;
  if (cleaned.includes(',') && cleaned.includes('.')) {
    normalized = cleaned.replace(/\./g, '').replace(',', '.');
  } else if (cleaned.includes(',')) {
    normalized = cleaned.replace(',', '.');
  }

  const num = Number(normalized);
  return Number.isFinite(num) ? num : null;
}

export function buildStockExportRows(
  parts: StockPart[],
  includeCostPrice: boolean,
  includeSalePrice = true
): Array<Record<string, string | number>> {
  return parts.map((part) => {
    const base: Record<string, string | number> = {
      Barkod: part.barcode,
      'Parça Adı': part.name,
      'Ana Kategori': part.category,
      'Alt Bölüm': part.subcategory || '',
      'Stok Adedi': part.quantity,
      'Kritik Stok Sınırı': part.minCritical,
    };
    if (includeCostPrice) {
      base['Alış Fiyatı (TL)'] = part.costPrice ?? 0;
    }
    if (includeSalePrice) {
      base['Satış Fiyatı (TL)'] = part.salePrice ?? 0;
    }
    base['Uyumlu Modeller'] = part.compatibleModels || 'Tüm Modeller';
    return base;
  });
}

function getFieldByAliases(
  row: Record<string, unknown>,
  aliases: string[]
): unknown {
  const keys = Object.keys(row);
  for (const alias of aliases) {
    const normAlias = normalizeText(alias);
    const foundKey = keys.find((k) => normalizeText(k) === normAlias);
    if (foundKey !== undefined) {
      return row[foundKey];
    }
  }
  return undefined;
}

export function parseStockImportSheetRows(
  rawRows: Array<Record<string, unknown>>
): {
  validRows: StockImportRowInput[];
  errors: string[];
} {
  const validRows: StockImportRowInput[] = [];
  const errors: string[] = [];

  rawRows.forEach((raw, idx) => {
    const rowNumber = idx + 2; // Excel'de 1. satır başlık
    const barcodeRaw = getFieldByAliases(raw, ['Barkod', 'Barkod No', 'barcode', 'SKU']);
    const nameRaw = getFieldByAliases(raw, ['Parça Adı', 'Parça', 'Ürün Adı', 'Adı', 'name']);
    const catRaw = getFieldByAliases(raw, ['Ana Kategori', 'Kategori', 'category']);
    const subcatRaw = getFieldByAliases(raw, ['Alt Bölüm', 'Alt Kategori', 'subcategory']);
    const qtyRaw = getFieldByAliases(raw, ['Stok Adedi', 'Adet', 'Miktar', 'Stok', 'quantity']);
    const minCritRaw = getFieldByAliases(raw, ['Kritik Stok Sınırı', 'Kritik Stok', 'Kritik', 'minCritical']);
    const costRaw = getFieldByAliases(raw, ['Alış Fiyatı (TL)', 'Alış Fiyatı', 'Alış', 'Maliyet', 'costPrice']);
    const saleRaw = getFieldByAliases(raw, ['Satış Fiyatı (TL)', 'Satış Fiyatı', 'Satış', 'Liste Fiyatı', 'salePrice']);
    const modelsRaw = getFieldByAliases(raw, ['Uyumlu Modeller', 'Modeller', 'Uyumlu', 'compatibleModels']);

    const barcode = String(barcodeRaw ?? '').trim();
    const name = String(nameRaw ?? '').trim();
    const rawCat = String(catRaw ?? '').trim();

    // Tamamen boş satırları atla
    if (!barcode && !name && !rawCat) {
      return;
    }

    if (!name) {
      errors.push(`Satır ${rowNumber}: "Parça Adı" alanı boş bırakılamaz.`);
      return;
    }

    const category = normalizeCategoryName(rawCat || 'MOTOR');
    const subcategory = String(subcatRaw ?? '').trim();
    const qtyParsed = parseLocalizedNumber(qtyRaw);
    const minCritParsed = parseLocalizedNumber(minCritRaw);
    const costParsed = parseLocalizedNumber(costRaw);
    const saleParsed = parseLocalizedNumber(saleRaw);

    if (qtyRaw !== undefined && String(qtyRaw).trim() !== '' && (qtyParsed === null || qtyParsed < 0)) {
      errors.push(`Satır ${rowNumber} (${name}): Geçersiz stok adedi.`);
      return;
    }

    validRows.push({
      ...(barcode ? { barcode } : {}),
      name,
      category,
      ...(subcategory ? { subcategory } : {}),
      quantity: qtyParsed !== null ? Math.max(0, Math.floor(qtyParsed)) : 0,
      minCritical: minCritParsed !== null ? Math.max(0, Math.floor(minCritParsed)) : 3,
      ...(costParsed !== null ? { costPrice: Math.max(0, costParsed) } : {}),
      ...(saleParsed !== null ? { salePrice: Math.max(0, saleParsed) } : {}),
      compatibleModels: String(modelsRaw ?? '').trim() || 'Tüm Modeller',
    });
  });

  return { validRows, errors };
}

export function applyBulkStockImport(
  existingParts: StockPart[],
  existingCategories: PartCategoryConfig[],
  incomingRows: StockImportRowInput[],
  options: {
    mode: BulkStockImportMode;
    canSetCost: boolean;
    canSetSale: boolean;
    allowNewCategories: boolean;
    nowIso?: string;
    idFactory?: () => string;
  }
): {
  parts: StockPart[];
  categories: PartCategoryConfig[];
  addedCount: number;
  updatedCount: number;
  createdCategories: string[];
} {
  const now = options.nowIso || new Date().toISOString();
  const makeId =
    options.idFactory ||
    (() => `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`);

  const workingParts: StockPart[] = existingParts.map((p) => ({ ...p }));
  const workingCategories: PartCategoryConfig[] = existingCategories.map((c) => ({
    ...c,
    subcategories: [...c.subcategories],
  }));

  let addedCount = 0;
  let updatedCount = 0;
  const createdCategories: string[] = [];

  for (const row of incomingRows) {
    const cleanName = row.name.trim();
    if (!cleanName) continue;

    const categoryName = normalizeCategoryName(row.category || 'MOTOR');
    const subcatName = (row.subcategory || '').trim();

    // Kategori / alt bölüm varsa güncelle veya otomatik ekle
    let catObj = workingCategories.find(
      (c) => normalizeCategoryName(c.name) === categoryName
    );
    if (!catObj && options.allowNewCategories) {
      catObj = {
        id: `cat-${makeId()}`,
        name: categoryName,
        subcategories: subcatName ? [subcatName] : [],
      };
      workingCategories.push(catObj);
      createdCategories.push(categoryName);
    } else if (
      catObj &&
      subcatName &&
      options.allowNewCategories &&
      !catObj.subcategories.some((s) => normalizeText(s) === normalizeText(subcatName))
    ) {
      catObj.subcategories.push(subcatName);
    }

    const rowBarcode = (row.barcode || '').trim();
    const existingIdx = rowBarcode
      ? workingParts.findIndex((p) => p.barcode === rowBarcode)
      : -1;

    if (existingIdx !== -1) {
      const target = workingParts[existingIdx];
      const nextCost =
        options.canSetCost && typeof row.costPrice === 'number'
          ? Math.max(0, row.costPrice)
          : target.costPrice ?? 0;
      const nextSale =
        options.canSetSale && typeof row.salePrice === 'number'
          ? Math.max(nextCost, row.salePrice)
          : Math.max(nextCost, target.salePrice ?? 0);

      workingParts[existingIdx] = {
        ...target,
        name: cleanName,
        category: categoryName,
        subcategory: subcatName || target.subcategory,
        quantity:
          options.mode === 'add_quantity'
            ? Math.max(0, target.quantity + Math.max(0, row.quantity))
            : Math.max(0, row.quantity),
        minCritical: Math.max(0, row.minCritical),
        ...(options.canSetCost ? { costPrice: nextCost } : {}),
        ...(options.canSetSale ? { salePrice: nextSale } : {}),
        compatibleModels: row.compatibleModels || target.compatibleModels || 'Tüm Modeller',
        updatedAt: now,
      };
      updatedCount++;
    } else {
      const assignedBarcode = rowBarcode || generateNextPartBarcode(workingParts);
      const nextCost =
        options.canSetCost && typeof row.costPrice === 'number' ? Math.max(0, row.costPrice) : 0;
      const nextSale =
        options.canSetSale && typeof row.salePrice === 'number'
          ? Math.max(nextCost, row.salePrice)
          : nextCost;

      const created: StockPart = {
        id: `part-${makeId()}`,
        barcode: assignedBarcode,
        name: cleanName,
        category: categoryName,
        ...(subcatName ? { subcategory: subcatName } : {}),
        quantity: Math.max(0, row.quantity),
        minCritical: Math.max(0, row.minCritical),
        ...(options.canSetCost ? { costPrice: nextCost } : {}),
        ...(options.canSetSale ? { salePrice: nextSale } : {}),
        compatibleModels: row.compatibleModels || 'Tüm Modeller',
        updatedAt: now,
      };
      workingParts.unshift(created);
      addedCount++;
    }
  }

  return {
    parts: workingParts,
    categories: workingCategories,
    addedCount,
    updatedCount,
    createdCategories,
  };
}

export function exportStockToExcelFile(
  parts: StockPart[],
  includeCostPrice: boolean,
  includeSalePrice = true
): void {
  const rows = buildStockExportRows(parts, includeCostPrice, includeSalePrice);
  const headers = [
    'Barkod',
    'Parça Adı',
    'Ana Kategori',
    'Alt Bölüm',
    'Stok Adedi',
    'Kritik Stok Sınırı',
    ...(includeCostPrice ? ['Alış Fiyatı (TL)'] : []),
    ...(includeSalePrice ? ['Satış Fiyatı (TL)'] : []),
    'Uyumlu Modeller',
  ];
  const worksheet = XLSX.utils.json_to_sheet(rows, { header: headers });
  worksheet['!cols'] = [
    { wch: 16 },
    { wch: 28 },
    { wch: 16 },
    { wch: 20 },
    { wch: 12 },
    { wch: 18 },
    ...(includeCostPrice ? [{ wch: 16 }] : []),
    ...(includeSalePrice ? [{ wch: 16 }] : []),
    { wch: 32 },
  ];
  const workbook = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(workbook, worksheet, 'Stok Listesi');
  const stamp = new Date().toISOString().slice(0, 10);
  XLSX.writeFile(workbook, `eyupogullari-stok-${stamp}.xlsx`);
}

export function exportBlankStockTemplateFile(
  includeCostPrice: boolean,
  includeSalePrice = true
): void {
  const sampleRow: Record<string, string | number> = {
    Barkod: '',
    'Parça Adı': 'Örnek Bujiler (Barkodu boş bırakırsanız oto üretilir)',
    'Ana Kategori': 'MOTOR',
    'Alt Bölüm': 'Silindir Başlığı',
    'Stok Adedi': 10,
    'Kritik Stok Sınırı': 3,
    ...(includeCostPrice ? { 'Alış Fiyatı (TL)': 150 } : {}),
    ...(includeSalePrice ? { 'Satış Fiyatı (TL)': 220 } : {}),
    'Uyumlu Modeller': 'Honda PCX 125, Yamaha NMAX 155',
  };
  const headers = [
    'Barkod',
    'Parça Adı',
    'Ana Kategori',
    'Alt Bölüm',
    'Stok Adedi',
    'Kritik Stok Sınırı',
    ...(includeCostPrice ? ['Alış Fiyatı (TL)'] : []),
    ...(includeSalePrice ? ['Satış Fiyatı (TL)'] : []),
    'Uyumlu Modeller',
  ];
  const worksheet = XLSX.utils.json_to_sheet([sampleRow], { header: headers });
  worksheet['!cols'] = [
    { wch: 16 },
    { wch: 42 },
    { wch: 16 },
    { wch: 20 },
    { wch: 12 },
    { wch: 18 },
    ...(includeCostPrice ? [{ wch: 16 }] : []),
    ...(includeSalePrice ? [{ wch: 16 }] : []),
    { wch: 32 },
  ];
  const workbook = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(workbook, worksheet, 'Toplu Stok Şablonu');
  XLSX.writeFile(workbook, 'eyupogullari-stok-sablon.xlsx');
}

export async function readStockExcelFile(file: File): Promise<{
  validRows: StockImportRowInput[];
  errors: string[];
}> {
  const buffer = await file.arrayBuffer();
  const workbook = XLSX.read(buffer, { type: 'array' });
  const firstSheetName = workbook.SheetNames[0];
  if (!firstSheetName) {
    return { validRows: [], errors: ['Excel dosyasında okunabilir bir sayfa bulunamadı.'] };
  }
  const sheet = workbook.Sheets[firstSheetName];
  const rawRows = XLSX.utils.sheet_to_json<Record<string, unknown>>(sheet, {
    defval: '',
  });
  return parseStockImportSheetRows(rawRows);
}

export function exportReportToExcelFile(snapshot: AppDataSnapshot): void {
  const isPatron = snapshot.user.role === 'patron';
  const canSeePrices = snapshot.user.canSeePrices;

  const totalJobsTurnover = snapshot.jobs.reduce((acc, j) => acc + (j.price || 0), 0);
  const totalEsnafTurnover = snapshot.esnafSales.reduce((acc, s) => acc + s.finalPrice, 0);
  const totalEsnafProfit = snapshot.esnafSales.reduce((acc, s) => acc + s.profit, 0);
  const totalStockSaleValue = snapshot.parts.reduce(
    (acc, p) => acc + (p.salePrice || 0) * p.quantity,
    0
  );
  const totalStockCostValue = snapshot.parts.reduce(
    (acc, p) => acc + (p.costPrice || 0) * p.quantity,
    0
  );
  const criticalParts = snapshot.parts.filter((p) => p.quantity <= p.minCritical);

  const summaryRows = [
    {
      Gösterge: 'Rapor Tarihi',
      Değer: new Date().toLocaleString('tr-TR'),
    },
    {
      Gösterge: 'Toplam Servis İş Kaydı',
      Değer: snapshot.jobs.length,
    },
    {
      Gösterge: 'Toplam Stok Çeşidi / Toplam Adet',
      Değer: `${snapshot.parts.length} çeşit / ${snapshot.parts.reduce((a, p) => a + p.quantity, 0)} adet`,
    },
    {
      Gösterge: 'Kritik Stok Altındaki Parça Sayısı',
      Değer: criticalParts.length,
    },
    ...(canSeePrices
      ? [
          { Gösterge: 'Servis İş Cirosu (TL)', Değer: totalJobsTurnover },
          { Gösterge: 'Stok Toplam Satış Değeri (TL)', Değer: totalStockSaleValue },
        ]
      : []),
    ...(isPatron
      ? [
          { Gösterge: 'Stok Toplam Alış Maliyeti (TL)', Değer: totalStockCostValue },
          { Gösterge: 'Esnaf Satış Toplamı (TL)', Değer: totalEsnafTurnover },
          { Gösterge: 'Esnaf Satış Net Kârı (TL)', Değer: totalEsnafProfit },
        ]
      : []),
  ];

  const jobRows = snapshot.jobs.map((j) => ({
    'Kayıt No': j.id,
    Müşteri: j.customerName,
    Telefon: j.phone,
    Plaka: j.plate,
    'Motor Modeli': j.motorModel,
    Teknisyen: j.technicianName,
    Durum: j.status,
    'Teslim Tarihi': j.deliveryDate,
    ...(canSeePrices ? { 'Servis Tutarı (TL)': j.price ?? 0 } : {}),
    'Arıza / İşlem': j.issueDescription,
  }));

  const stockRows = buildStockExportRows(snapshot.parts, isPatron, canSeePrices);

  const workbook = XLSX.utils.book_new();
  const wsSummary = XLSX.utils.json_to_sheet(summaryRows);
  wsSummary['!cols'] = [{ wch: 36 }, { wch: 28 }];
  XLSX.utils.book_append_sheet(workbook, wsSummary, 'Genel Özet');

  const wsJobs = XLSX.utils.json_to_sheet(jobRows);
  wsJobs['!cols'] = [
    { wch: 12 },
    { wch: 22 },
    { wch: 16 },
    { wch: 14 },
    { wch: 20 },
    { wch: 16 },
    { wch: 14 },
    { wch: 14 },
    ...(canSeePrices ? [{ wch: 18 }] : []),
    { wch: 36 },
  ];
  XLSX.utils.book_append_sheet(workbook, wsJobs, 'Servis İşleri');

  if (isPatron) {
    const esnafRows = snapshot.esnafSales.map((s) => ({
      Tarih: new Date(s.createdAt).toLocaleString('tr-TR'),
      'Usta / Esnaf': s.mechanicName,
      Parça: s.partName,
      Adet: s.quantity,
      'Liste Tutarı (TL)': s.listPrice,
      'İskonto (%)': s.discountRate,
      'Satış Tutarı (TL)': s.finalPrice,
      'Alış Maliyeti (TL)': s.costPrice,
      'Net Kâr (TL)': s.profit,
      'Ödeme Şekli': s.paymentMethod,
    }));
    const wsEsnaf = XLSX.utils.json_to_sheet(esnafRows);
    wsEsnaf['!cols'] = [
      { wch: 20 },
      { wch: 20 },
      { wch: 24 },
      { wch: 8 },
      { wch: 16 },
      { wch: 12 },
      { wch: 16 },
      { wch: 16 },
      { wch: 14 },
      { wch: 14 },
    ];
    XLSX.utils.book_append_sheet(workbook, wsEsnaf, 'Esnaf Satışları');
  }

  const wsStock = XLSX.utils.json_to_sheet(stockRows);
  wsStock['!cols'] = [
    { wch: 16 },
    { wch: 28 },
    { wch: 16 },
    { wch: 20 },
    { wch: 12 },
    { wch: 18 },
    ...(isPatron ? [{ wch: 16 }] : []),
    ...(canSeePrices ? [{ wch: 16 }] : []),
    { wch: 32 },
  ];
  XLSX.utils.book_append_sheet(workbook, wsStock, 'Stok Durumu');

  const stamp = new Date().toISOString().slice(0, 10);
  XLSX.writeFile(workbook, `eyupogullari-rapor-${stamp}.xlsx`);
}
