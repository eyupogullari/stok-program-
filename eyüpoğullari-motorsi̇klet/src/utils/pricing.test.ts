import test from 'node:test';
import assert from 'node:assert/strict';
import {
  applyBulkPriceRaise,
  areRequiredMotoPhotosComplete,
  buildWhatsAppUrl,
  calculateEsnafSalePrice,
  computeEan13CheckDigit,
  countJobStatuses,
  DEFAULT_PART_CATEGORIES,
  DEFAULT_WHATSAPP_TEMPLATE,
  detectDuplicateCustomerJob,
  formatWhatsAppCompletionMessage,
  generateNextPartBarcode,
  normalizeCategoryName,
  sanitizeSnapshotForUser,
} from './pricing';
import type { AppDataSnapshot, ServiceJob, StockPart, TechnicianPermissions } from '../types/app';

const basePermissions: TechnicianPermissions = {
  viewJobs: true,
  editJobs: true,
  createInvoice: false,
  manageStock: false,
  viewCustomers: true,
  editFees: false,
  viewReports: false,
  manageSettings: false,
  addCustomer: false,
  viewPrices: false,
  bulkPriceRaise: false,
  scanBarcode: true,
  printForms: true,
};

test('Esnaf iskonto her zaman normal satış fiyatı üzerinden hesaplanır (400 TL alış, 460 TL satış, %10 iskonto => 414 TL, +14 TL kâr)', () => {
  const res = calculateEsnafSalePrice(400, 460, 10);
  assert.equal(res.finalSalePrice, 414);
  assert.equal(res.netProfit, 14);
  assert.equal(res.discountAmount, 46);
  assert.equal(res.lossPrevented, false);
});

test('Esnaf iskonto zararına satışı engeller (400 TL alış, 410 TL satış, %10 iskonto => maliyet olan 400 TL ye kilitlenir)', () => {
  const res = calculateEsnafSalePrice(400, 410, 10);
  assert.equal(res.lossPrevented, true);
  assert.equal(res.finalSalePrice, 400);
  assert.equal(res.netProfit, 0);
  assert.ok(res.warningMessage && res.warningMessage.includes('zarar koruma'));
});

test('Mükerrer müşteri/plaka/şase tespiti tüm eşleşen alanları doğru yakalar', () => {
  const jobs: ServiceJob[] = [
    {
      id: 'j1',
      customerId: 'c1',
      customerName: 'Ahmet Yılmaz',
      phone: '0532 456 78 90',
      plate: '34 ABC 123',
      chassisNo: 'WB12345CH7890123',
      motorModel: 'Yamaha MT-07',
      technicianId: 't1',
      technicianName: 'Ahmet',
      status: 'Beklemede',
      deliveryDate: '2026-12-15',
      issueDescription: 'Zincir bakımı',
      photos: { front: null, left: null, right: null, back: null, oldPart: null },
      createdAt: '2026-12-13T10:00:00Z',
      updatedAt: '2026-12-13T10:00:00Z',
    },
  ];

  const dupPlate = detectDuplicateCustomerJob(
    { customerName: 'Yeni Kişi', plate: '34abc123', chassisNo: '' },
    jobs
  );
  assert.equal(dupPlate.hasDuplicate, true);
  assert.deepEqual(dupPlate.matchedFields, ['plate']);
});

test('WhatsApp mesaj şablonu ve telefon numarası doğru oluşturulur', () => {
  const job: ServiceJob = {
    id: 'j1',
    customerId: 'c1',
    customerName: 'Mehmet Demir',
    phone: '0532 456 78 90',
    plate: '34 XYZ 456',
    chassisNo: '',
    motorModel: 'Yamaha MT-07',
    price: 1250,
    technicianId: 't1',
    technicianName: 'Ahmet',
    status: 'Tamamlandı',
    deliveryDate: '2026-12-18',
    issueDescription: 'Bakım',
    photos: { front: null, left: null, right: null, back: null, oldPart: null },
    createdAt: '2026-12-13T10:00:00Z',
    updatedAt: '2026-12-13T10:00:00Z',
  };

  const msg = formatWhatsAppCompletionMessage(DEFAULT_WHATSAPP_TEMPLATE, job, true);
  assert.ok(msg.includes('Mehmet Demir'));
  assert.ok(msg.includes('34 XYZ 456'));
  assert.ok(msg.includes('1.250 TL'));

  const url = buildWhatsAppUrl(job.phone, msg);
  assert.ok(url.startsWith('https://wa.me/905324567890?text='));
});

test('Durum sayacı TÜMÜ, BEKLİYOR, YAPILIYOR, TAMAMLANDI, İPTAL adetlerini hesaplar', () => {
  const makeJob = (status: ServiceJob['status']): ServiceJob => ({
    id: status,
    customerId: 'c',
    customerName: 'Test',
    phone: '',
    plate: '34 AA 1',
    chassisNo: '',
    motorModel: 'MT-07',
    technicianId: 't',
    technicianName: 'Ahmet',
    status,
    deliveryDate: '2026-12-18',
    issueDescription: '',
    photos: { front: null, left: null, right: null, back: null, oldPart: null },
    createdAt: '',
    updatedAt: '',
  });
  const counts = countJobStatuses([
    makeJob('Beklemede'),
    makeJob('Beklemede'),
    makeJob('Devam Ediyor'),
    makeJob('Tamamlandı'),
  ]);
  assert.equal(counts.all, 4);
  assert.equal(counts.waiting, 2);
  assert.equal(counts.inProgress, 1);
  assert.equal(counts.completed, 1);
  assert.equal(counts.cancelled, 0);
});

test('Motor Teslim Alma 4 açı fotoğrafı tamamlanmadan kaydetme izni vermez', () => {
  assert.equal(
    areRequiredMotoPhotosComplete({
      front: 'img1',
      left: 'img2',
      right: 'img3',
      back: null,
      oldPart: 'img5',
    }),
    false
  );
  assert.equal(
    areRequiredMotoPhotosComplete({
      front: 'img1',
      left: 'img2',
      right: 'img3',
      back: 'img4',
      oldPart: null,
    }),
    true
  );
});

test('Teknisyen görünümü yetkisiz modülleri, logları ve fiyat/maliyet/kâr bilgilerini tamamen temizler', () => {
  const parts: StockPart[] = [
    {
      id: 'p1',
      barcode: '8691234567890',
      name: 'Fren Balatası',
      category: 'MOTOR',
      quantity: 5,
      minCritical: 2,
      costPrice: 180,
      salePrice: 250,
      compatibleModels: 'Honda PCX',
      updatedAt: '2026-12-13T10:00:00Z',
    },
  ];

  const snapshot: AppDataSnapshot = {
    user: {
      id: 't1',
      role: 'technician',
      code: 'TEK01',
      name: 'Ahmet',
      permissions: basePermissions,
      canSeePrices: false,
    },
    jobs: [
      {
        id: 'j1',
        customerId: 'c1',
        customerName: 'Mehmet Demir',
        phone: '0532 111 22 33',
        plate: '34 XYZ 456',
        chassisNo: 'CH12345',
        motorModel: 'Yamaha MT-07',
        price: 1250,
        costEstimate: 700,
        technicianId: 't1',
        technicianName: 'Ahmet',
        status: 'Beklemede',
        deliveryDate: '2026-12-20',
        issueDescription: 'Bakım',
        photos: { front: null, left: null, right: null, back: null, oldPart: null },
        createdAt: '2026-12-13T10:00:00Z',
        updatedAt: '2026-12-13T10:00:00Z',
      },
    ],
    parts,
    categories: DEFAULT_PART_CATEGORIES,
    pendingEdits: [
      {
        id: 'pe-1',
        targetType: 'job',
        targetId: 'j1',
        targetLabel: 'Mehmet Demir (34 XYZ 456)',
        requestedById: 't1',
        requestedByName: 'Ahmet',
        requestedAt: '2026-12-13T10:10:00Z',
        changes: { phone: '0532 999 88 77', price: 2500 },
        previousSnapshot: { phone: '0532 111 22 33', price: 1250 },
      },
      {
        id: 'pe-other',
        targetType: 'job',
        targetId: 'j2',
        targetLabel: 'Başkası',
        requestedById: 't2',
        requestedByName: 'Mehmet',
        requestedAt: '2026-12-13T10:10:00Z',
        changes: { phone: '0500' },
        previousSnapshot: { phone: '0501' },
      },
    ],
    technicians: [],
    mechanics: [],
    esnafSales: [],
    logs: [
      {
        id: 'l1',
        timestamp: '2026-12-13',
        actorId: 'patron',
        actorName: 'Patron',
        actorRole: 'patron',
        actionType: 'GİRİŞ',
        summary: 'Giriş yapıldı',
      },
    ],
    settings: {
      labelPrinter: 'Otomatik Algıla',
      labelPrinterName: 'Termal Barkod',
      formPrinter: 'Otomatik Algıla',
      formPrinterName: 'A4 Yazıcı',
      formPrintMode: 'two-part-a4',
      labelSize: '50x30',
      dailyWaitingFee: 150,
      faultDetectionFee: 300,
      patronControlsPriceVisibility: true,
      remotePatronOnlyLock: false,
      whatsappTemplate: DEFAULT_WHATSAPP_TEMPLATE,
      kabulFormTitle: '1. Form',
      kabulFormClauses: [],
      kayipFormTitle: '2. Form',
      kayipFormClauses: [],
      backupPhoneAuto: true,
      backupPcAuto: true,
      backupCloudAuto: false,
      lastBackupAt: null,
    },
    backups: [],
    recentPartSearches: ['balata'],
    monthlyTurnover: 184500,
    totalCustomersCount: 128,
  };

  const sanitized = sanitizeSnapshotForUser(snapshot);
  assert.equal(sanitized.user.canSeePrices, false);
  assert.equal(sanitized.jobs[0].price, undefined);
  assert.equal(sanitized.parts[0].costPrice, undefined);
  assert.equal(sanitized.parts[0].salePrice, undefined);
  assert.equal(sanitized.logs.length, 0);
  assert.equal(sanitized.monthlyTurnover, undefined);
  assert.equal(sanitized.pendingEdits.length, 1);
  assert.equal(sanitized.pendingEdits[0].id, 'pe-1');
  assert.equal(sanitized.pendingEdits[0].changes.price, undefined);
});

test('Toplu zam özel/dinamik kategoriyi de doğru hedefler', () => {
  const parts: StockPart[] = [
    {
      id: 'p1',
      barcode: '1',
      name: 'Ön Fren Diski',
      category: 'FREN',
      subcategory: 'Disk & Kaliper',
      quantity: 5,
      minCritical: 2,
      costPrice: 100,
      salePrice: 200,
      compatibleModels: 'PCX',
      updatedAt: '2026-12-13T10:00:00Z',
    },
  ];
  const raised = applyBulkPriceRaise(parts, { category: 'FREN', mode: 'percent', value: 10 });
  assert.equal(raised[0].salePrice, 220);
  assert.equal(normalizeCategoryName('  fren  sistemi '), 'FREN SİSTEMİ');
});

test('Otomatik parça barkodu geçerli 13 haneli EAN-13 üretir ve mevcutlarla çakışmaz', () => {
  assert.equal(computeEan13CheckDigit('869123456789'), '0');
  const first = generateNextPartBarcode([{ barcode: '8691234567890' }]);
  assert.match(first, /^869\d{10}$/);
  assert.notEqual(first, '8691234567890');
  assert.equal(first[12], computeEan13CheckDigit(first.slice(0, 12)));

  const second = generateNextPartBarcode([
    { barcode: '8691234567890' },
    { barcode: first },
  ]);
  assert.match(second, /^869\d{10}$/);
  assert.notEqual(second, first);
  assert.equal(second[12], computeEan13CheckDigit(second.slice(0, 12)));
});


