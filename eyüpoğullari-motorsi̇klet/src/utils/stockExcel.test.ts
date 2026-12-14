import test from 'node:test';
import assert from 'node:assert/strict';
import {
  applyBulkStockImport,
  buildStockExportRows,
  parseLocalizedNumber,
  parseStockImportSheetRows,
} from './stockExcel';
import { DEFAULT_PART_CATEGORIES } from './pricing';
import type { StockPart } from '../types/app';

test('parseLocalizedNumber Türkçe ve standart sayıları doğru ayrıştırır', () => {
  assert.equal(parseLocalizedNumber(450), 450);
  assert.equal(parseLocalizedNumber('1.250,50'), 1250.5);
  assert.equal(parseLocalizedNumber('420,75 TL'), 420.75);
  assert.equal(parseLocalizedNumber(''), null);
});

test('Stok Excel dışa aktarma -> düzenleme -> toplu içe aktarma döngüsü birebir uyumludur', () => {
  const initialParts: StockPart[] = [
    {
      id: 'part-1',
      barcode: '8691234567890',
      name: 'Fren Balatası',
      category: 'MOTOR',
      subcategory: 'Fren & Balata',
      quantity: 5,
      minCritical: 3,
      costPrice: 180,
      salePrice: 250,
      compatibleModels: 'Honda PCX',
      updatedAt: '2026-12-13T10:00:00Z',
    },
  ];

  // 1. Dışa aktar
  const exported = buildStockExportRows(initialParts, true);
  assert.equal(exported.length, 1);
  assert.equal(exported[0]['Barkod'], '8691234567890');
  assert.equal(exported[0]['Alış Fiyatı (TL)'], 180);

  // 2. Kullanıcı mevcut satırı güncelliyor ve barkodsuz 1 yeni satır + yeni kategori ekliyor
  const editedSheetRows = [
    {
      ...exported[0],
      'Stok Adedi': 12,
      'Satış Fiyatı (TL)': '275,00',
    },
    {
      Barkod: '',
      'Parça Adı': 'Ön Fren Diski 260mm',
      'Ana Kategori': 'fren',
      'Alt Bölüm': 'Disk & Kaliper',
      'Stok Adedi': '8',
      'Kritik Stok Sınırı': '2',
      'Alış Fiyatı (TL)': '400',
      'Satış Fiyatı (TL)': '350', // Alışın altında! Zarar koruma alışa çekmeli
      'Uyumlu Modeller': 'Yamaha NMAX',
    },
  ];

  const parsed = parseStockImportSheetRows(editedSheetRows);
  assert.equal(parsed.errors.length, 0);
  assert.equal(parsed.validRows.length, 2);

  const imported = applyBulkStockImport(
    initialParts,
    DEFAULT_PART_CATEGORIES,
    parsed.validRows,
    {
      mode: 'upsert',
      canSetCost: true,
      canSetSale: true,
      allowNewCategories: true,
    }
  );

  assert.equal(imported.updatedCount, 1);
  assert.equal(imported.addedCount, 1);
  assert.deepEqual(imported.createdCategories, ['FREN']);

  const updatedPart = imported.parts.find((p) => p.barcode === '8691234567890');
  assert.equal(updatedPart?.quantity, 12);
  assert.equal(updatedPart?.salePrice, 275);

  const addedPart = imported.parts.find((p) => p.name === 'Ön Fren Diski 260mm');
  assert.ok(addedPart);
  assert.match(addedPart.barcode, /^869\d{10}$/);
  assert.equal(addedPart.category, 'FREN');
  assert.equal(addedPart.subcategory, 'Disk & Kaliper');
  assert.equal(addedPart.salePrice, 400); // Zarar koruma kilidi satış fiyatını alışa çekti
});

test('Teknisyen toplu stok içe aktarımda maliyet fiyatını değiştiremez ve add_quantity modu stok üzerine ekler', () => {
  const initialParts: StockPart[] = [
    {
      id: 'part-1',
      barcode: '8691234567890',
      name: 'Fren Balatası',
      category: 'MOTOR',
      quantity: 5,
      minCritical: 3,
      costPrice: 180,
      salePrice: 250,
      compatibleModels: 'Honda PCX',
      updatedAt: '2026-12-13T10:00:00Z',
    },
  ];

  const parsed = parseStockImportSheetRows([
    {
      Barkod: '8691234567890',
      'Parça Adı': 'Fren Balatası',
      'Ana Kategori': 'MOTOR',
      'Stok Adedi': 4,
      'Alış Fiyatı (TL)': 999,
      'Satış Fiyatı (TL)': 999,
    },
  ]);

  const imported = applyBulkStockImport(
    initialParts,
    DEFAULT_PART_CATEGORIES,
    parsed.validRows,
    {
      mode: 'add_quantity',
      canSetCost: false,
      canSetSale: false,
      allowNewCategories: false,
    }
  );

  assert.equal(imported.parts[0].quantity, 9);
  assert.equal(imported.parts[0].costPrice, 180);
  assert.equal(imported.parts[0].salePrice, 250);
});
