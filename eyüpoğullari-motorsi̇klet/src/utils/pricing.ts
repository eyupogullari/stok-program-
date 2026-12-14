import type {
  AppDataSnapshot,
  LabelTemplateConfig,
  MotoPhotos,
  PartCategory,
  PartCategoryConfig,
  PendingEditRequest,
  Role,
  ServiceJob,
  StockPart,
  TechnicianPermissions,
} from '../types/app';

export const DEFAULT_LABEL_CONFIG: LabelTemplateConfig = {
  brandTitle: 'EYÜPOĞULLARI',
  footerPrefix: 'Uyumlu:',
  customNote: '',
  showBrandTitle: true,
  showCategory: false,
  showPrice: false,
  showCompatibleModels: true,
  fontScale: 1,
};

export const DEFAULT_PART_CATEGORIES: PartCategoryConfig[] = [
  {
    id: 'cat-motor',
    name: 'MOTOR',
    subcategories: [
      'Silindir Başlığı',
      'Silindir Üst Kapağı',
      'Zincir & Dişli',
      'Fren & Balata',
      'Varyatör & Debriyaj',
    ],
  },
  {
    id: 'cat-granaj',
    name: 'GRANAJ',
    subcategories: ['Ön & Yan Grenaj', 'Arka Kuyruk & Çamurluk', 'Ayna & Aydınlatma'],
  },
  {
    id: 'cat-lastik',
    name: 'LASTİK',
    subcategories: ['Ön Lastik', 'Arka Lastik', 'İç Lastik & Sibop'],
  },
];

export function normalizeCategoryName(name: string): string {
  return name.trim().toLocaleUpperCase('tr-TR').replace(/\s+/g, ' ');
}

/**
 * 12 haneli sayısal gövdeden standart EAN-13 kontrol basamağını (13. rakam) hesaplar.
 */
export function computeEan13CheckDigit(twelveDigits: string): string {
  const clean = twelveDigits.replace(/\D/g, '').padStart(12, '0').slice(0, 12);
  let sum = 0;
  for (let i = 0; i < 12; i++) {
    const digit = Number(clean[i]);
    sum += i % 2 === 0 ? digit : digit * 3;
  }
  return String((10 - (sum % 10)) % 10);
}

/**
 * Mevcut stoktaki barkodlarla çakışmayan, Türkiye (869) önekli geçerli 13 haneli EAN-13 barkod üretir.
 */
export function generateNextPartBarcode(existingParts: Array<{ barcode: string }>): string {
  const existingSet = new Set(existingParts.map((p) => p.barcode.trim()));
  let maxBody = 123456789;

  for (const part of existingParts) {
    const digits = part.barcode.trim();
    if (/^869\d{10}$/.test(digits)) {
      const bodyNum = Number(digits.slice(3, 12));
      if (Number.isFinite(bodyNum) && bodyNum < 900000000 && bodyNum > maxBody) {
        maxBody = bodyNum;
      }
    }
  }

  let candidateBody = maxBody + 1;
  while (candidateBody < 999999999) {
    const base12 = `869${String(candidateBody).padStart(9, '0')}`;
    const full13 = `${base12}${computeEan13CheckDigit(base12)}`;
    if (!existingSet.has(full13)) {
      return full13;
    }
    candidateBody++;
  }

  // Güvenli yedek: rastgele çakışmasız EAN-13
  let fallbackBody = 100000001;
  while (true) {
    const base12 = `869${String(fallbackBody).padStart(9, '0')}`;
    const full13 = `${base12}${computeEan13CheckDigit(base12)}`;
    if (!existingSet.has(full13)) {
      return full13;
    }
    fallbackBody++;
  }
}


export const DEFAULT_WHATSAPP_TEMPLATE =
  'Sayın {MUSTERI_ADI}, {PLAKA} plakalı {MODEL} motosikletinizin servis ve onarım işlemleri tamamlanmıştır. Toplam tutar: {TUTAR}. Günlük bekleme ücreti başlamaması için aracınızı teslim almanızı rica ederiz. — EYÜPOĞULLARI MOTORSİKLET';

export const DEFAULT_KABUL_FORM_TITLE = '1. MOTOSİKLET SERVİS KABUL VE TESLİMAT FORMU';

export const DEFAULT_KABUL_FORM_CLAUSES: string[] = [
  '1. Tamir Süresi Rızası: Müşteri, parça temini, servis yoğunluğu veya ek arıza tespiti nedeniyle azami tamir süresi kısıtlaması olmaksızın aracını onarım için bıraktığını kabul ve beyan eder; süre uzaması nedeniyle servis aleyhine tazminat veya hak talebinde bulunmayacağını onaylar.',
  '2. Bildirim Sonrası Yer İşgal Ücreti: Aracın onarımı tamamlanıp müşteriye (WhatsApp, SMS veya telefon ile) bilgi verildikten sonra teslim alınmayan her gün için serviste geçerli Günlük Bekleme / Yer İşgal Ücreti uygulanır ve araç tesliminden önce tahsil edilir.',
  '3. Değerli ve Kişisel Eşya Sorumluluğu: Motosiklet üzerinde, sepetinde veya çantasında bırakılan kask, eldiven, kamera, ruhsat, nakit para ve her türlü kişisel ya da değerli eşyanın sorumluluğu tamamen müşteriye aittir; bu eşyaların kaybolmasından veya zarar görmesinden servis sorumlu değildir.',
  '4. Çıkan Eski Parçalar: Onarım sırasında değiştirilen eski parçalar araç teslim anında müşteri tarafından talep edilip alınmazsa, sonraki günlerde eski parça üzerinde hiçbir hak veya iade talep edilemez; servis tarafından hurdaya ayrılır.',
  '5. Ek Arıza ve Arıza Tespit Ücreti: Söküm sonrası tespit edilen ek arızalarda müşteriye bilgi verilerek onay alınır. Müşteri onarımdan vazgeçerse Arıza Tespit Ücreti ve o ana kadar kullanılan parça/işçilik bedeli tahsil edilir.',
  '6. Yol Kontrolü ve Teslim Şartı: Onarımın düzgün yapıldığını doğrulamak amacıyla servis yetkilisinin kısa kontrol sürüşü yapmasına müşteri izin verir. Servis ve varsa bekleme ücretleri tamamen ödenmeden araç teslim edilmez.',
];

export const DEFAULT_KAYIP_FORM_TITLE =
  '2. FORM GETİRMEDİ — KAYIP BEYANI VE ARAÇ TESLİM TUTANAĞI';

export const DEFAULT_KAYIP_FORM_CLAUSES: string[] = [
  '1. Kayıp Form ve Hükümsüzlük Beyanı: İşbu tutanağı imzalayan müşteri, araç kabulünde kendisine verilen 1. Nüsha Kabul Formunu kaybettiğini veya yanında getirmediğini beyan eder; eski formun sonradan ibraz edilmesi halinde hiçbir geçerliliği kalmadığını kabul eder.',
  '2. Mülkiyet ve Yetki Taahhüdü: Aracı teslim almaya kanunen yetkili kişi/malik olduğunu; ruhsat sahibi veya üçüncü kişilerin ileride doğabilecek tüm itiraz ve taleplerinden bizzat sorumlu olduğunu ve servisi her türlü hukuki/maddi sorumluluktan ari tuttuğunu kabul eder.',
  '3. Eksiksiz Teslim ve İbra: Motosikleti kontrol ederek çalışır ve eksiksiz teslim aldığını, tüm servis ve varsa yer işgal ücretlerini ödediğini, teslim anında almadığı eski parçalar ve kişisel eşyalar için sonradan hak talep etmeyeceğini imzalar.',
];

export interface EsnafDiscountResult {
  costPrice: number;
  normalSalePrice: number;
  requestedDiscountRate: number;
  rawDiscountedPrice: number;
  finalSalePrice: number;
  discountAmount: number;
  netProfit: number;
  profitMarginPercent: number;
  lossPrevented: boolean;
  effectiveDiscountRate: number;
  warningMessage: string | null;
}

/**
 * Esnaf İskonto Hesaplama (Zarar Etmeme Garantisi)
 * - İndirim her zaman Alış Fiyatı yerine Normal Müşteri Satış Fiyatı üzerinden uygulanır.
 * - Eğer uygulanan indirim fiyatı Alış Fiyatının altına düşürürse fiyat alış fiyatına çekilerek
 *   zararına satış engellenir ve kullanıcıya uyarı döndürülür.
 */
export function calculateEsnafSalePrice(
  costPrice: number,
  normalSalePrice: number,
  discountRate: number
): EsnafDiscountResult {
  const safeCost = Math.max(0, Math.round(costPrice * 100) / 100);
  const safeNormalSale = Math.max(safeCost, Math.round(normalSalePrice * 100) / 100);
  const clampedRate = Math.min(100, Math.max(0, discountRate));

  const rawDiscountedPrice = Math.round(safeNormalSale * (1 - clampedRate / 100) * 100) / 100;
  const lossPrevented = rawDiscountedPrice < safeCost;
  const finalSalePrice = lossPrevented ? safeCost : rawDiscountedPrice;
  const discountAmount = Math.round((safeNormalSale - finalSalePrice) * 100) / 100;
  const netProfit = Math.round((finalSalePrice - safeCost) * 100) / 100;
  const profitMarginPercent =
    safeCost > 0 ? Math.round((netProfit / safeCost) * 1000) / 10 : 0;
  const effectiveDiscountRate =
    safeNormalSale > 0
      ? Math.round(((safeNormalSale - finalSalePrice) / safeNormalSale) * 1000) / 10
      : 0;

  return {
    costPrice: safeCost,
    normalSalePrice: safeNormalSale,
    requestedDiscountRate: clampedRate,
    rawDiscountedPrice,
    finalSalePrice,
    discountAmount,
    netProfit,
    profitMarginPercent,
    lossPrevented,
    effectiveDiscountRate,
    warningMessage: lossPrevented
      ? `%${clampedRate} iskonto alış fiyatının (${safeCost.toFixed(2)} TL) altına düştüğü için zarar koruma kilidi devreye girdi. Satış fiyatı maliyet sınırında (${safeCost.toFixed(2)} TL) sabitlendi.`
      : null,
  };
}

export interface DuplicateCheckResult {
  hasDuplicate: boolean;
  matchedFields: Array<'name' | 'plate' | 'chassisNo'>;
  matchedJobs: ServiceJob[];
  summaryText: string;
}

export function normalizeText(val: string): string {
  return val
    .trim()
    .toLocaleLowerCase('tr-TR')
    .replace(/\s+/g, ' ');
}

export function normalizeCode(val: string): string {
  return val.trim().toUpperCase().replace(/[^A-Z0-9]/g, '');
}

/**
 * Yeni müşteri/iş kaydında daha önce kaydedilmiş İsim, Plaka veya Şase No olup olmadığını kontrol eder.
 */
export function detectDuplicateCustomerJob(
  candidate: { customerName: string; plate: string; chassisNo: string },
  existingJobs: ServiceJob[]
): DuplicateCheckResult {
  const normName = normalizeText(candidate.customerName);
  const normPlate = normalizeCode(candidate.plate);
  const normChassis = normalizeCode(candidate.chassisNo);

  const matchedFields = new Set<'name' | 'plate' | 'chassisNo'>();
  const matchedJobs: ServiceJob[] = [];

  for (const job of existingJobs) {
    let hit = false;
    if (normName.length >= 3 && normalizeText(job.customerName) === normName) {
      matchedFields.add('name');
      hit = true;
    }
    if (normPlate.length >= 4 && normalizeCode(job.plate) === normPlate) {
      matchedFields.add('plate');
      hit = true;
    }
    if (normChassis.length >= 5 && normalizeCode(job.chassisNo) === normChassis) {
      matchedFields.add('chassisNo');
      hit = true;
    }
    if (hit) {
      matchedJobs.push(job);
    }
  }

  const labels: string[] = [];
  if (matchedFields.has('plate')) labels.push('plaka');
  if (matchedFields.has('name')) labels.push('isim');
  if (matchedFields.has('chassisNo')) labels.push('şase no');

  return {
    hasDuplicate: matchedJobs.length > 0,
    matchedFields: Array.from(matchedFields),
    matchedJobs,
    summaryText:
      labels.length > 0
        ? `Dikkat! Bu ${labels.join(' / ')} sistemde daha önce kaydedilmiş!`
        : '',
  };
}

export function areRequiredMotoPhotosComplete(photos: MotoPhotos): boolean {
  return Boolean(photos.front && photos.left && photos.right && photos.back);
}

export function countRequiredMotoPhotos(photos: MotoPhotos): number {
  return [photos.front, photos.left, photos.right, photos.back].filter(Boolean).length;
}

export function countJobStatuses(jobs: ServiceJob[]): {
  all: number;
  waiting: number;
  inProgress: number;
  completed: number;
  cancelled: number;
} {
  let waiting = 0;
  let inProgress = 0;
  let completed = 0;
  let cancelled = 0;
  for (const job of jobs) {
    if (job.status === 'Beklemede') waiting++;
    else if (job.status === 'Devam Ediyor') inProgress++;
    else if (job.status === 'Tamamlandı') completed++;
    else if (job.status === 'İptal') cancelled++;
  }
  return {
    all: jobs.length,
    waiting,
    inProgress,
    completed,
    cancelled,
  };
}

export function formatWhatsAppCompletionMessage(
  template: string,
  job: ServiceJob,
  includePrice: boolean
): string {
  const baseTemplate = template.trim() || DEFAULT_WHATSAPP_TEMPLATE;
  const priceText =
    includePrice && typeof job.price === 'number' && job.price > 0
      ? `${job.price.toLocaleString('tr-TR')} TL`
      : 'Serviste bildirilecektir';

  return baseTemplate
    .replace(/\{MUSTERI_ADI\}/g, job.customerName)
    .replace(/\{PLAKA\}/g, job.plate)
    .replace(/\{MODEL\}/g, job.motorModel)
    .replace(/\{TUTAR\}/g, priceText)
    .replace(/\{TARIH\}/g, new Date().toLocaleDateString('tr-TR'));
}

export function normalizeTurkishPhoneForWhatsApp(phone: string): string {
  const digits = phone.replace(/\D/g, '');
  if (!digits) return '';
  if (digits.startsWith('90') && digits.length >= 12) return digits;
  if (digits.startsWith('0') && digits.length === 11) return `9${digits}`;
  if (digits.startsWith('5') && digits.length === 10) return `90${digits}`;
  return digits;
}

export function buildWhatsAppUrl(phone: string, message: string): string {
  const cleanPhone = normalizeTurkishPhoneForWhatsApp(phone);
  const encoded = encodeURIComponent(message);
  return cleanPhone
    ? `https://wa.me/${cleanPhone}?text=${encoded}`
    : `https://wa.me/?text=${encoded}`;
}

export function applyBulkPriceRaise(
  parts: StockPart[],
  options: {
    category: PartCategory | 'TÜMÜ';
    mode: 'percent' | 'fixed';
    value: number;
  }
): StockPart[] {
  const safeVal = Math.max(0, options.value);
  return parts.map((part) => {
    if (options.category !== 'TÜMÜ' && part.category !== options.category) {
      return part;
    }
    const currentSale = part.salePrice ?? 0;
    const nextSale =
      options.mode === 'percent'
        ? Math.round(currentSale * (1 + safeVal / 100) * 100) / 100
        : Math.round((currentSale + safeVal) * 100) / 100;

    return {
      ...part,
      salePrice: nextSale,
      updatedAt: new Date().toISOString(),
    };
  });
}

export function canUserSeePrices(
  role: Role,
  permissions: TechnicianPermissions,
  patronControlsPriceVisibility: boolean
): boolean {
  if (role === 'patron') return true;
  if (patronControlsPriceVisibility) return false;
  return permissions.viewPrices;
}

export function sanitizeSnapshotForUser(
  snapshot: AppDataSnapshot
): AppDataSnapshot {
  const { user, settings } = snapshot;
  if (user.role === 'patron') {
    return snapshot;
  }

  const canSeePrices = canUserSeePrices(
    user.role,
    user.permissions,
    settings.patronControlsPriceVisibility
  );

  const sanitizedJobs =
    user.permissions.viewJobs || user.permissions.viewCustomers
      ? snapshot.jobs
          .filter(
            (job) =>
              job.technicianId === user.id ||
              job.technicianName === user.name ||
              user.permissions.viewCustomers
          )
          .map((job) => {
            if (canSeePrices) return job;
            const copy = { ...job };
            delete copy.price;
            delete copy.costEstimate;
            return copy;
          })
      : [];

  const sanitizedParts =
    user.permissions.manageStock || user.permissions.scanBarcode
      ? snapshot.parts.map((part) => {
          const copy = { ...part };
          delete copy.costPrice;
          if (!canSeePrices) {
            delete copy.salePrice;
          }
          return copy;
        })
      : [];

  const stripPriceKeys = (obj: Record<string, unknown>): Record<string, unknown> => {
    const copy = { ...obj };
    delete copy.costPrice;
    delete copy.costEstimate;
    if (!canSeePrices) {
      delete copy.salePrice;
      delete copy.price;
    }
    return copy;
  };

  const sanitizedPendingEdits: PendingEditRequest[] = (snapshot.pendingEdits || [])
    .filter((req) => req.requestedById === user.id)
    .map((req) => ({
      ...req,
      changes: stripPriceKeys(req.changes),
      previousSnapshot: stripPriceKeys(req.previousSnapshot),
    }));

  return {
    ...snapshot,
    user: {
      ...user,
      canSeePrices,
    },
    jobs: sanitizedJobs,
    parts: sanitizedParts,
    categories: snapshot.categories || DEFAULT_PART_CATEGORIES,
    pendingEdits: sanitizedPendingEdits,
    technicians: [],
    mechanics: [],
    esnafSales: [],
    logs: [],
    backups: [],
    monthlyTurnover: undefined,
    networkInfo: undefined,
    patronHasRecoveryKey: undefined,
    patronRecoveryKeyCreatedAt: undefined,
  };
}

