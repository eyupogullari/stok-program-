/**
 * KODA GÖMÜLÜ KALICI HATIRLATICI REFERANSI:
 * Tüm iş kuralları, Türkçe düzeltmeler, zarar-koruma garantisi, yetki izolasyonu,
 * düzenlenebilir yasal formlar, WhatsApp bildirimi, log kaydı ve Wi-Fi/yedekleme kuralları
 * /src/EMBEDDED_REMINDER.ts dosyasında kalıcıdır.
 */
import 'dotenv/config';
import crypto from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import express, { type NextFunction, type Request, type Response } from 'express';
import { createServer as createViteServer } from 'vite';
import type {
  ActivityLogEntry,
  AppDataSnapshot,
  AppSettings,
  BackupEntry,
  BulkStockImportMode,
  EsnafMechanic,
  EsnafSale,
  JobStatus,
  MotoPhotos,
  NetworkShareInfo,
  PartCategory,
  PartCategoryConfig,
  PaymentMethod,
  PendingEditRequest,
  Role,
  ServiceJob,
  SessionUser,
  StockImportRowInput,
  StockPart,
  Technician,
  TechnicianPermissions,
} from './src/types/app';
import {
  applyBulkPriceRaise,
  areRequiredMotoPhotosComplete,
  calculateEsnafSalePrice,
  canUserSeePrices,
  DEFAULT_KABUL_FORM_CLAUSES,
  DEFAULT_KABUL_FORM_TITLE,
  DEFAULT_KAYIP_FORM_CLAUSES,
  DEFAULT_KAYIP_FORM_TITLE,
  DEFAULT_LABEL_CONFIG,
  DEFAULT_PART_CATEGORIES,
  DEFAULT_WHATSAPP_TEMPLATE,
  detectDuplicateCustomerJob,
  generateNextPartBarcode,
  normalizeCategoryName,
  normalizeText,
  sanitizeSnapshotForUser,
} from './src/utils/pricing';
import { buildZipBuffer, type ZipInputEntry } from './src/utils/zipBuilder';
import {
  canPerformOneTimeInitialPatronSetup,
  formatRecoveryKeyFromChars,
  normalizeRecoveryKey,
  RECOVERY_ALPHABET,
} from './src/utils/recovery';
import { applyBulkStockImport } from './src/utils/stockExcel';

interface StoredPatronAuth {
  code: string;
  name: string;
  phone?: string;
  salt: string;
  passwordHash: string;
  recoveryKeySalt?: string;
  recoveryKeyHash?: string;
  recoveryKeyCreatedAt?: string;
  oneTimeSetupCompleted?: boolean;
  claimedAt: string;
}

interface StoredTechnician extends Technician {
  salt: string;
  passwordHash: string;
  encryptedPassword?: string;
}

interface PersistedDatabase {
  version: number;
  patronAuth: StoredPatronAuth | null;
  patronResetToFirstRun?: boolean;
  jobs: ServiceJob[];
  parts: StockPart[];
  categories: PartCategoryConfig[];
  pendingEdits: PendingEditRequest[];
  technicians: StoredTechnician[];
  mechanics: EsnafMechanic[];
  esnafSales: EsnafSale[];
  logs: ActivityLogEntry[];
  settings: AppSettings;
  recentPartSearches: string[];
  updatedAt: string;
}

interface AuthenticatedRequest extends Request {
  authUser?: SessionUser;
}

const PORT = Number(process.env.PORT || 3000);
const DATA_DIR = path.resolve(process.cwd(), 'data');
const BACKUPS_DIR = path.join(DATA_DIR, 'backups');
const UPLOADS_DIR = path.join(DATA_DIR, 'uploads');
const DB_FILE = path.join(DATA_DIR, 'eyupogullari-db.json');
const VAULT_KEY_FILE = path.join(DATA_DIR, '.vault.key');
const SETUP_LOCK_FILE = path.join(DATA_DIR, '.setup-locked');
const SESSION_SECRET = process.env.SESSION_SECRET || crypto.randomBytes(32).toString('hex');

fs.mkdirSync(DATA_DIR, { recursive: true });
fs.mkdirSync(BACKUPS_DIR, { recursive: true });
fs.mkdirSync(UPLOADS_DIR, { recursive: true });

function generatePatronRecoveryKey(): string {
  const bytes = crypto.randomBytes(12);
  let chars = '';
  for (let i = 0; i < 12; i++) {
    chars += RECOVERY_ALPHABET[bytes[i] % RECOVERY_ALPHABET.length];
  }
  return formatRecoveryKeyFromChars(chars);
}

const recoveryAttemptsByIp = new Map<string, { failCount: number; lockedUntil: number }>();

function getVaultKey(): Buffer {
  if (process.env.VAULT_KEY && process.env.VAULT_KEY.length >= 32) {
    return crypto.createHash('sha256').update(process.env.VAULT_KEY).digest();
  }
  if (!fs.existsSync(VAULT_KEY_FILE)) {
    const generated = crypto.randomBytes(32).toString('hex');
    fs.writeFileSync(VAULT_KEY_FILE, generated, { mode: 0o600 });
  }
  const hex = fs.readFileSync(VAULT_KEY_FILE, 'utf8').trim();
  return crypto.createHash('sha256').update(hex).digest();
}

const VAULT_KEY = getVaultKey();

function encryptForPatronVault(plainText: string): string {
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv('aes-256-gcm', VAULT_KEY, iv);
  const encrypted = Buffer.concat([cipher.update(plainText, 'utf8'), cipher.final()]);
  const tag = cipher.getAuthTag();
  return `${iv.toString('hex')}.${tag.toString('hex')}.${encrypted.toString('hex')}`;
}

function decryptFromPatronVault(payload: string | undefined): string | null {
  if (!payload) return null;
  try {
    const [ivHex, tagHex, dataHex] = payload.split('.');
    if (!ivHex || !tagHex || !dataHex) return null;
    const decipher = crypto.createDecipheriv(
      'aes-256-gcm',
      VAULT_KEY,
      Buffer.from(ivHex, 'hex')
    );
    decipher.setAuthTag(Buffer.from(tagHex, 'hex'));
    const decrypted = Buffer.concat([
      decipher.update(Buffer.from(dataHex, 'hex')),
      decipher.final(),
    ]);
    return decrypted.toString('utf8');
  } catch {
    return null;
  }
}

function hashPassword(password: string, salt = crypto.randomBytes(16).toString('hex')): {
  salt: string;
  hash: string;
} {
  const hash = crypto.scryptSync(password, salt, 64).toString('hex');
  return { salt, hash };
}

function verifyPassword(password: string, salt: string, expectedHash: string): boolean {
  try {
    const derived = crypto.scryptSync(password, salt, 64);
    const target = Buffer.from(expectedHash, 'hex');
    if (derived.length !== target.length) return false;
    return crypto.timingSafeEqual(derived, target);
  } catch {
    return false;
  }
}

function signSessionToken(payload: { id: string; role: Role; exp: number }): string {
  const encoded = Buffer.from(JSON.stringify(payload), 'utf8').toString('base64url');
  const sig = crypto.createHmac('sha256', SESSION_SECRET).update(encoded).digest('base64url');
  return `${encoded}.${sig}`;
}

function verifySessionToken(token: string): { id: string; role: Role; exp: number } | null {
  try {
    const parts = token.split('.');
    if (parts.length !== 2) return null;
    const [encoded, sig] = parts;
    const expectedSig = crypto
      .createHmac('sha256', SESSION_SECRET)
      .update(encoded)
      .digest('base64url');
    const a = Buffer.from(sig);
    const b = Buffer.from(expectedSig);
    if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) return null;
    const parsed = JSON.parse(Buffer.from(encoded, 'base64url').toString('utf8'));
    if (!parsed || typeof parsed.id !== 'string' || typeof parsed.exp !== 'number') return null;
    if (Date.now() > parsed.exp) return null;
    return parsed;
  } catch {
    return null;
  }
}

function isLocalLanRequest(req: Request): boolean {
  const host = (req.hostname || '').toLowerCase();
  if (
    host === 'localhost' ||
    host === '127.0.0.1' ||
    host === '::1' ||
    host.startsWith('192.168.') ||
    host.startsWith('10.') ||
    /^172\.(1[6-9]|2\d|3[01])\./.test(host) ||
    host.endsWith('.local')
  ) {
    return true;
  }
  return false;
}

function getNetworkShareInfo(): NetworkShareInfo {
  const interfaces = os.networkInterfaces();
  const urls: string[] = [];
  for (const entries of Object.values(interfaces)) {
    for (const item of entries || []) {
      if (item.family === 'IPv4' && !item.internal) {
        urls.push(`http://${item.address}:${PORT}`);
      }
    }
  }
  if (urls.length === 0) {
    urls.push(`http://localhost:${PORT}`);
  }
  return { port: PORT, localUrls: urls };
}

const FULL_PATRON_PERMISSIONS: TechnicianPermissions = {
  viewJobs: true,
  editJobs: true,
  createInvoice: true,
  manageStock: true,
  viewCustomers: true,
  editFees: true,
  viewReports: true,
  manageSettings: true,
  addCustomer: true,
  viewPrices: true,
  bulkPriceRaise: true,
  scanBarcode: true,
  printForms: true,
};

function defaultSettings(now: string): AppSettings {
  return {
    labelPrinter: 'Otomatik Algıla',
    labelPrinterName: 'Sistem Varsayılan Etiket Yazıcısı (Termal)',
    formPrinter: 'Otomatik Algıla',
    formPrinterName: 'Sistem Varsayılan Belge Yazıcısı (A4)',
    formPrintMode: 'two-part-a4',
    labelSize: '50x30',
    labelConfig: { ...DEFAULT_LABEL_CONFIG },
    dailyWaitingFee: 150,
    faultDetectionFee: 300,
    patronControlsPriceVisibility: true,
    remotePatronOnlyLock: false,
    whatsappTemplate: DEFAULT_WHATSAPP_TEMPLATE,
    kabulFormTitle: DEFAULT_KABUL_FORM_TITLE,
    kabulFormClauses: [...DEFAULT_KABUL_FORM_CLAUSES],
    kayipFormTitle: DEFAULT_KAYIP_FORM_TITLE,
    kayipFormClauses: [...DEFAULT_KAYIP_FORM_CLAUSES],
    backupPhoneAuto: true,
    backupPcAuto: true,
    backupCloudAuto: false,
    lastBackupAt: now,
  };
}

function createInitialDatabase(): PersistedDatabase {
  const now = new Date().toISOString();
  return {
    version: 2,
    patronAuth: null,
    jobs: [
      {
        id: 'job-1',
        customerId: 'cust-1',
        customerName: 'Ahmet Yılmaz',
        customerTcNo: '',
        phone: '0532 456 78 90',
        plate: '34 ABC 123',
        chassisNo: 'WB12345CH7890123',
        motorModel: 'Yamaha MT-07 2022',
        initialKm: '18.420',
        existingDamageNote: 'Sağ yan granajda hafif çizik mevcut.',
        price: 1250,
        costEstimate: 780,
        technicianId: 'tech-ahmet',
        technicianName: 'Ahmet',
        status: 'Beklemede',
        deliveryDate: '2026-12-18',
        issueDescription: 'Motor çalışmıyor, marş basmıyor. Zincir ve fren kontrolü gerekli.',
        completedNotifiedAt: null,
        photos: { front: null, left: null, right: null, back: null, oldPart: null },
        createdAt: now,
        updatedAt: now,
      },
      {
        id: 'job-2',
        customerId: 'cust-2',
        customerName: 'Burak Öztürk',
        phone: '0533 221 44 10',
        plate: '34 AB 1298',
        chassisNo: 'JYARM17E00001298',
        motorModel: 'MT-07',
        initialKm: '24.100',
        price: 1850,
        costEstimate: 1100,
        technicianId: 'tech-ahmet',
        technicianName: 'Ahmet',
        status: 'Beklemede',
        deliveryDate: '2026-12-16',
        issueDescription: 'Zincir ve yağ bakımı',
        completedNotifiedAt: null,
        photos: { front: null, left: null, right: null, back: null, oldPart: null },
        createdAt: now,
        updatedAt: now,
      },
      {
        id: 'job-3',
        customerId: 'cust-3',
        customerName: 'Emre Şahin',
        phone: '0544 712 88 99',
        plate: '34 KL 7701',
        chassisNo: 'MLHJC79A0N5007701',
        motorModel: 'Honda CB250',
        initialKm: '11.200',
        price: 2400,
        costEstimate: 1650,
        technicianId: 'tech-ahmet',
        technicianName: 'Ahmet',
        status: 'Devam Ediyor',
        deliveryDate: '2026-12-15',
        issueDescription: 'Lastik değişimi',
        completedNotifiedAt: null,
        photos: { front: null, left: null, right: null, back: null, oldPart: null },
        createdAt: now,
        updatedAt: now,
      },
      {
        id: 'job-4',
        customerId: 'cust-4',
        customerName: 'Caner Aydın',
        phone: '0555 903 11 22',
        plate: '34 MN 3344',
        chassisNo: 'MH3RG46100003344',
        motorModel: 'Yamaha R25',
        initialKm: '15.800',
        price: 950,
        costEstimate: 540,
        technicianId: 'tech-ahmet',
        technicianName: 'Ahmet',
        status: 'Tamamlandı',
        deliveryDate: '2026-12-13',
        issueDescription: 'Fren balata değişimi',
        completedNotifiedAt: now,
        photos: { front: null, left: null, right: null, back: null, oldPart: null },
        createdAt: now,
        updatedAt: now,
      },
      {
        id: 'job-5',
        customerId: 'cust-5',
        customerName: 'Mehmet Demir',
        phone: '0535 618 45 60',
        plate: '34 XYZ 456',
        chassisNo: 'JYARM04E00000456',
        motorModel: 'Yamaha MT-07',
        initialKm: '32.000',
        price: 3100,
        costEstimate: 1950,
        technicianId: 'tech-ahmet',
        technicianName: 'Ahmet',
        status: 'Beklemede',
        deliveryDate: '2026-12-19',
        issueDescription: 'Periyodik bakım ve debriyaj kontrolü',
        completedNotifiedAt: null,
        photos: { front: null, left: null, right: null, back: null, oldPart: null },
        createdAt: now,
        updatedAt: now,
      },
      {
        id: 'job-6',
        customerId: 'cust-6',
        customerName: 'Ayşe Kaya',
        phone: '0536 312 77 89',
        plate: '06 ABC 789',
        chassisNo: 'ZDCKF40A0PF000789',
        motorModel: 'Honda PCX',
        initialKm: '9.450',
        price: 1450,
        costEstimate: 850,
        technicianId: 'tech-ahmet',
        technicianName: 'Ahmet',
        status: 'Devam Ediyor',
        deliveryDate: '2026-12-14',
        issueDescription: 'Varyatör kayış ve ön fren balatası değişimi',
        completedNotifiedAt: null,
        photos: { front: null, left: null, right: null, back: null, oldPart: null },
        createdAt: now,
        updatedAt: now,
      },
    ],
    parts: [
      {
        id: 'part-1',
        barcode: '8691234567890',
        name: 'Fren Balatası',
        category: 'MOTOR',
        subcategory: 'Fren & Balata',
        quantity: 5,
        minCritical: 4,
        costPrice: 175,
        salePrice: 250,
        compatibleModels: 'Honda PCX 125/150, Activa 125, NMAX 155',
        updatedAt: now,
      },
      {
        id: 'part-2',
        barcode: '8691012345678',
        name: 'Zincir Dişlisi 15T',
        category: 'MOTOR',
        subcategory: 'Zincir & Dişli',
        quantity: 12,
        minCritical: 3,
        costPrice: 210,
        salePrice: 310,
        compatibleModels: 'Yamaha YBR 125, Honda CB125F, Suzuki GSX125',
        updatedAt: now,
      },
      {
        id: 'part-3',
        barcode: '8691012345520',
        name: 'Zincir (Motor Zinciri) - 520H',
        category: 'MOTOR',
        subcategory: 'Zincir & Dişli',
        quantity: 9,
        minCritical: 3,
        costPrice: 400,
        salePrice: 460,
        compatibleModels: 'Yamaha MT-07, Honda CB250, Tüm 250-700cc',
        updatedAt: now,
      },
      {
        id: 'part-4',
        barcode: '8691012345681',
        name: 'Zincir 428H 120 Bakla',
        category: 'MOTOR',
        subcategory: 'Zincir & Dişli',
        quantity: 8,
        minCritical: 3,
        costPrice: 245,
        salePrice: 340,
        compatibleModels: 'Honda CB125F, Bajaj Pulsar 125, TVS Apache 125',
        updatedAt: now,
      },
      {
        id: 'part-5',
        barcode: '8691012345689',
        name: 'Zincir Yağı Sprey',
        category: 'MOTOR',
        subcategory: 'Zincir & Dişli',
        quantity: 25,
        minCritical: 5,
        costPrice: 115,
        salePrice: 185,
        compatibleModels: 'Tüm Motosikletler, 100-250cc',
        updatedAt: now,
      },
      {
        id: 'part-6',
        barcode: '8691012345685',
        name: 'Granaj Sağ Panel - Siyah',
        category: 'GRANAJ',
        subcategory: 'Ön & Yan Grenaj',
        quantity: 3,
        minCritical: 4,
        costPrice: 640,
        salePrice: 890,
        compatibleModels: 'Bajaj Pulsar NS200',
        updatedAt: now,
      },
      {
        id: 'part-7',
        barcode: '8691012345692',
        name: 'Ön Lastik 90/90-18',
        category: 'LASTİK',
        subcategory: 'Ön Lastik',
        quantity: 8,
        minCritical: 3,
        costPrice: 920,
        salePrice: 1350,
        compatibleModels: 'Tüm 18" Jant - Scooter',
        updatedAt: now,
      },
    ],
    categories: DEFAULT_PART_CATEGORIES.map((c) => ({
      ...c,
      subcategories: [...c.subcategories],
    })),
    pendingEdits: [],
    technicians: [],
    mechanics: [
      {
        id: 'mech-1',
        initials: 'MU',
        name: 'Mehmet Usta',
        tag: 'Peşin Ödemeci',
        discountRate: 10,
        debt: 3250,
        lastTxLabel: '2 gün önce',
        note: 'Güvenilir müşteri',
        delayDays: 0,
      },
      {
        id: 'mech-2',
        initials: 'AU',
        name: 'Ali Usta',
        tag: 'Sözünde Durur',
        discountRate: 5,
        debt: 0,
        lastTxLabel: '1 hafta önce',
        note: 'Düzenli müşteri',
        delayDays: 0,
      },
      {
        id: 'mech-3',
        initials: 'HU',
        name: 'Hasan Usta',
        tag: 'Geç Ödemeci',
        discountRate: 0,
        debt: 1850,
        lastTxLabel: '14 gün gecikme',
        note: 'Riskli',
        delayDays: 14,
      },
    ],
    esnafSales: [
      {
        id: 'es-1',
        mechanicId: 'mech-1',
        mechanicName: 'Mehmet Usta',
        partId: 'part-3',
        partName: 'Zincir (Motor Zinciri) - 520H',
        quantity: 1,
        costPrice: 400,
        listPrice: 460,
        discountRate: 10,
        finalPrice: 414,
        profit: 14,
        paymentMethod: 'Peşin Nakit',
        createdAt: now,
      },
    ],
    logs: [],
    settings: defaultSettings(now),
    recentPartSearches: ['balata', 'yağ filtresi'],
    updatedAt: now,
  };
}

function loadDatabase(): PersistedDatabase {
  if (!fs.existsSync(DB_FILE)) {
    const initial = createInitialDatabase();
    saveDatabaseAtomic(initial);
    return initial;
  }
  try {
    const raw = fs.readFileSync(DB_FILE, 'utf8');
    const parsed = JSON.parse(raw) as PersistedDatabase;
    const defaults = defaultSettings(new Date().toISOString());
    return {
      ...parsed,
      categories:
        Array.isArray(parsed.categories) && parsed.categories.length > 0
          ? parsed.categories
          : DEFAULT_PART_CATEGORIES.map((c) => ({ ...c, subcategories: [...c.subcategories] })),
      pendingEdits: Array.isArray(parsed.pendingEdits) ? parsed.pendingEdits : [],
      logs: Array.isArray(parsed.logs) ? parsed.logs : [],
      technicians: Array.isArray(parsed.technicians)
        ? parsed.technicians.map((t) => ({ ...t, blocked: Boolean(t.blocked) }))
        : [],
      settings: {
        ...defaults,
        ...(parsed.settings || {}),
      },
    };
  } catch {
    const initial = createInitialDatabase();
    saveDatabaseAtomic(initial);
    return initial;
  }
}

function saveDatabaseAtomic(db: PersistedDatabase): void {
  db.updatedAt = new Date().toISOString();
  const tmpFile = `${DB_FILE}.tmp`;
  fs.writeFileSync(tmpFile, JSON.stringify(db, null, 2), 'utf8');
  fs.renameSync(tmpFile, DB_FILE);
}

function appendActivityLog(
  db: PersistedDatabase,
  actor: { id: string; name: string; role: Role },
  actionType: string,
  summary: string
): void {
  db.logs.unshift({
    id: `log-${crypto.randomUUID().slice(0, 8)}`,
    timestamp: new Date().toISOString(),
    actorId: actor.id,
    actorName: actor.name,
    actorRole: actor.role,
    actionType,
    summary,
  });
  if (db.logs.length > 500) {
    db.logs = db.logs.slice(0, 500);
  }
}

function createBackupFile(db: PersistedDatabase, target: BackupEntry['target']): BackupEntry {
  const stamp = new Date().toISOString().replace(/[:.]/g, '-');
  const filename = `eyupogullari-yedek-${target}-${stamp}.json`;
  const resolved = path.resolve(BACKUPS_DIR, filename);
  if (!resolved.startsWith(BACKUPS_DIR + path.sep)) {
    throw new Error('Geçersiz yedek dosya yolu');
  }
  const payload = {
    app: 'EYÜPOĞULLARI MOTORSİKLET',
    exportedAt: new Date().toISOString(),
    target,
    database: db,
  };
  const json = JSON.stringify(payload, null, 2);
  fs.writeFileSync(resolved, json, 'utf8');
  db.settings.lastBackupAt = payload.exportedAt;
  saveDatabaseAtomic(db);

  const files = fs
    .readdirSync(BACKUPS_DIR)
    .filter((f) => f.endsWith('.json'))
    .sort()
    .reverse();
  for (const old of files.slice(20)) {
    const targetPath = path.resolve(BACKUPS_DIR, old);
    if (targetPath.startsWith(BACKUPS_DIR + path.sep)) {
      fs.unlinkSync(targetPath);
    }
  }

  return {
    filename,
    createdAt: payload.exportedAt,
    sizeBytes: Buffer.byteLength(json, 'utf8'),
    target,
  };
}

function listBackups(): BackupEntry[] {
  if (!fs.existsSync(BACKUPS_DIR)) return [];
  const files = fs
    .readdirSync(BACKUPS_DIR)
    .filter((f) => /^eyupogullari-yedek-[a-z]+-[\w-]+\.json$/.test(f))
    .sort()
    .reverse();

  return files.map((filename) => {
    const stat = fs.statSync(path.join(BACKUPS_DIR, filename));
    const match = filename.match(/^eyupogullari-yedek-([a-z]+)-/);
    return {
      filename,
      createdAt: stat.mtime.toISOString(),
      sizeBytes: stat.size,
      target: (match?.[1] as BackupEntry['target']) || 'auto',
    };
  });
}

let dbState = loadDatabase();
if (listBackups().length === 0) {
  createBackupFile(dbState, 'auto');
}

function buildSnapshotForUser(user: SessionUser): AppDataSnapshot {
  const turnover =
    dbState.jobs.reduce((sum, j) => sum + (j.price || 0), 0) +
    dbState.esnafSales.reduce((sum, s) => sum + s.finalPrice, 0);

  const raw: AppDataSnapshot = {
    user,
    jobs: dbState.jobs,
    parts: dbState.parts,
    categories: dbState.categories,
    pendingEdits: dbState.pendingEdits,
    technicians: dbState.technicians.map(
      ({ salt: _s, passwordHash: _p, encryptedPassword: _e, ...tech }) => tech
    ),
    mechanics: dbState.mechanics,
    esnafSales: dbState.esnafSales,
    logs: dbState.logs,
    settings: dbState.settings,
    backups: listBackups(),
    recentPartSearches: dbState.recentPartSearches,
    monthlyTurnover: turnover,
    totalCustomersCount: dbState.jobs.length,
    networkInfo: getNetworkShareInfo(),
    ...(user.role === 'patron'
      ? {
          patronHasRecoveryKey: Boolean(dbState.patronAuth?.recoveryKeyHash),
          patronRecoveryKeyCreatedAt: dbState.patronAuth?.recoveryKeyCreatedAt || null,
        }
      : {}),
  };

  return sanitizeSnapshotForUser(raw);
}

function resolveSessionUser(tokenPayload: { id: string; role: Role }): SessionUser | null {
  if (tokenPayload.role === 'patron') {
    const envCode = process.env.PATRON_CODE?.trim();
    const patronCode = dbState.patronAuth?.code || envCode || 'PATRON';
    const patronName = dbState.patronAuth?.name || 'Patron';
    return {
      id: 'patron',
      role: 'patron',
      code: patronCode,
      name: patronName,
      phone: dbState.patronAuth?.phone || '',
      permissions: FULL_PATRON_PERMISSIONS,
      canSeePrices: true,
    };
  }

  const tech = dbState.technicians.find(
    (t) => t.id === tokenPayload.id && t.active && !t.blocked
  );
  if (!tech) return null;
  return {
    id: tech.id,
    role: 'technician',
    code: tech.code,
    name: tech.name,
    phone: tech.phone,
    permissions: tech.permissions,
    canSeePrices: canUserSeePrices(
      'technician',
      tech.permissions,
      dbState.settings.patronControlsPriceVisibility
    ),
  };
}

function requireAuth(req: AuthenticatedRequest, res: Response, next: NextFunction): void {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    res.status(401).json({ error: 'Oturum açmanız gerekiyor.' });
    return;
  }
  const token = authHeader.slice('Bearer '.length).trim();
  const payload = verifySessionToken(token);
  if (!payload) {
    res.status(401).json({ error: 'Oturum süresi doldu veya geçersiz.' });
    return;
  }
  const user = resolveSessionUser(payload);
  if (!user) {
    res.status(401).json({ error: 'Kullanıcı hesabı aktif değil veya bloke edilmiş.' });
    return;
  }
  req.authUser = user;
  next();
}

function requirePatron(req: AuthenticatedRequest, res: Response, next: NextFunction): void {
  if (!req.authUser || req.authUser.role !== 'patron') {
    res.status(403).json({ error: 'Bu işlem yalnızca Patron yetkisi ile yapılabilir.' });
    return;
  }
  next();
}

function requirePermission(perm: keyof TechnicianPermissions) {
  return (req: AuthenticatedRequest, res: Response, next: NextFunction): void => {
    if (!req.authUser) {
      res.status(401).json({ error: 'Oturum gerekli.' });
      return;
    }
    if (req.authUser.role === 'patron' || req.authUser.permissions[perm]) {
      next();
      return;
    }
    res.status(403).json({ error: 'Bu işlem için yetkiniz bulunmuyor.' });
  };
}

function saveDataUrlUpload(dataUrl: string): string {
  const match = dataUrl.match(/^data:image\/(jpeg|jpg|png|webp);base64,([A-Za-z0-9+/=]+)$/);
  if (!match) {
    throw new Error('Geçersiz görsel formatı (JPEG, PNG veya WebP bekleniyor).');
  }
  const ext = match[1] === 'jpeg' ? 'jpg' : match[1];
  const buffer = Buffer.from(match[2], 'base64');
  if (buffer.length > 5 * 1024 * 1024) {
    throw new Error('Görsel boyutu 5 MB sınırını aşıyor.');
  }
  const filename = `${crypto.randomUUID()}.${ext}`;
  const resolved = path.resolve(UPLOADS_DIR, filename);
  if (!resolved.startsWith(UPLOADS_DIR + path.sep)) {
    throw new Error('Geçersiz dosya yolu.');
  }
  fs.writeFileSync(resolved, buffer);
  return `/api/uploads/${filename}`;
}

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '16mb' }));

  app.get('/api/uploads/:filename', (req, res) => {
    const filename = path.basename(String(req.params.filename || ''));
    if (!/^[a-f0-9-]+\.(jpg|png|webp)$/i.test(filename)) {
      res.status(400).send('Geçersiz dosya adı');
      return;
    }
    const target = path.resolve(UPLOADS_DIR, filename);
    if (!target.startsWith(UPLOADS_DIR + path.sep) || !fs.existsSync(target)) {
      res.status(404).send('Bulunamadı');
      return;
    }
    res.sendFile(target);
  });

  const isOneTimeBootstrapAllowed = (): boolean => {
    const setupLockedByInstall = fs.existsSync(SETUP_LOCK_FILE);
    return canPerformOneTimeInitialPatronSetup({
      patronExists: Boolean(dbState.patronAuth),
      hasRecoveryKey: Boolean(dbState.patronAuth?.recoveryKeyHash),
      oneTimeSetupCompleted: Boolean(dbState.patronAuth?.oneTimeSetupCompleted),
      setupLockedByInstall,
    });
  };

  app.get('/api/auth/status', (_req, res) => {
    const envConfigured =
      !dbState.patronResetToFirstRun &&
      Boolean(process.env.PATRON_CODE?.trim() && process.env.PATRON_PASSWORD?.trim());
    const patronClaimed = envConfigured || Boolean(dbState.patronAuth);
    res.json({
      patronClaimed,
      technicianCount: dbState.technicians.filter((t) => t.active && !t.blocked).length,
      oneTimeBootstrapAllowed: isOneTimeBootstrapAllowed(),
    });
  });

  app.post('/api/auth/claim-patron', (req, res) => {
    const envConfigured =
      !dbState.patronResetToFirstRun &&
      Boolean(process.env.PATRON_CODE?.trim() && process.env.PATRON_PASSWORD?.trim());
    if (envConfigured || dbState.patronAuth) {
      res.status(409).json({ error: 'Patron hesabı zaten oluşturulmuş.' });
      return;
    }
    const code = String(req.body?.code || '').trim().toUpperCase();
    const name = String(req.body?.name || 'Patron').trim();
    const password = String(req.body?.password || '');

    if (code.length < 3 || password.length < 4) {
      res.status(400).json({
        error: 'Patron kodu en az 3 karakter, gizli şifre en az 4 karakter olmalıdır.',
      });
      return;
    }

    const { salt, hash } = hashPassword(password);
    const initialRecoveryKey = generatePatronRecoveryKey();
    const recHash = hashPassword(normalizeRecoveryKey(initialRecoveryKey));
    const nowIso = new Date().toISOString();

    dbState.patronResetToFirstRun = false;
    dbState.patronAuth = {
      code,
      name: name || 'Patron',
      salt,
      passwordHash: hash,
      recoveryKeySalt: recHash.salt,
      recoveryKeyHash: recHash.hash,
      recoveryKeyCreatedAt: nowIso,
      oneTimeSetupCompleted: true,
      claimedAt: nowIso,
    };
    appendActivityLog(
      dbState,
      { id: 'patron', name: dbState.patronAuth.name, role: 'patron' },
      'KURULUM',
      `Patron hesabı (${code}) ve tek kullanımlık kurtarma anahtarı oluşturuldu.`
    );
    saveDatabaseAtomic(dbState);
    createBackupFile(dbState, 'auto');

    const user = resolveSessionUser({ id: 'patron', role: 'patron' })!;
    const token = signSessionToken({
      id: 'patron',
      role: 'patron',
      exp: Date.now() + 12 * 60 * 60 * 1000,
    });

    res.json({
      token,
      snapshot: buildSnapshotForUser(user),
      recoveryKey: initialRecoveryKey,
    });
  });

  app.post(
    '/api/auth/patron/recovery-key',
    requireAuth,
    requirePatron,
    (req: AuthenticatedRequest, res) => {
      const currentPassword = String(req.body?.currentPassword || '');
      const envCode = process.env.PATRON_CODE?.trim();
      const envPass = process.env.PATRON_PASSWORD?.trim();

      if (dbState.patronAuth) {
        if (
          !verifyPassword(
            currentPassword,
            dbState.patronAuth.salt,
            dbState.patronAuth.passwordHash
          )
        ) {
          res.status(401).json({
            error: 'Güvenlik doğrulaması başarısız: Mevcut Patron şifreniz hatalı.',
          });
          return;
        }
      } else if (envCode && envPass) {
        const passBufA = Buffer.from(currentPassword);
        const passBufB = Buffer.from(envPass);
        const envOk =
          passBufA.length === passBufB.length &&
          crypto.timingSafeEqual(passBufA, passBufB);
        if (!envOk) {
          res.status(401).json({
            error: 'Güvenlik doğrulaması başarısız: Mevcut Patron şifreniz hatalı.',
          });
          return;
        }
        const initialPassHash = hashPassword(currentPassword);
        dbState.patronAuth = {
          code: envCode.toUpperCase(),
          name: 'Patron',
          salt: initialPassHash.salt,
          passwordHash: initialPassHash.hash,
          claimedAt: new Date().toISOString(),
        };
      } else {
        res.status(400).json({ error: 'Patron hesabı henüz oluşturulmamış.' });
        return;
      }

      const nextKey = generatePatronRecoveryKey();
      const recHash = hashPassword(normalizeRecoveryKey(nextKey));
      dbState.patronAuth.recoveryKeySalt = recHash.salt;
      dbState.patronAuth.recoveryKeyHash = recHash.hash;
      dbState.patronAuth.recoveryKeyCreatedAt = new Date().toISOString();
      dbState.patronAuth.oneTimeSetupCompleted = true;

      appendActivityLog(
        dbState,
        req.authUser!,
        'KURTARMA ANAHTARI',
        'Patron tek kullanımlık yeni kurtarma anahtarı oluşturdu.'
      );
      saveDatabaseAtomic(dbState);

      res.json({
        recoveryKey: nextKey,
        snapshot: buildSnapshotForUser(req.authUser!),
      });
    }
  );

  /**
   * Tek Seferlik İlk Kurulum Tamamlama (Yalnızca kurtarma anahtarı hiç oluşturulmamışken
   * ve kurulum henüz kilitlenmemişken 1 kez çalışır; tamamlandığında kalıcı olarak kapanır).
   */
  app.post('/api/auth/patron/one-time-bootstrap', (req, res) => {
    if (!isOneTimeBootstrapAllowed() || !dbState.patronAuth) {
      res.status(403).json({
        error:
          'Tek seferlik kurulum hakkı kalıcı olarak kapatılmıştır. Şifrenizi yalnızca mevcut şifreniz, Kurtarma Anahtarınız veya ana bilgisayardaki "kurulum\\Patron-Sifre-Sifirla.bat" aracıyla değiştirebilirsiniz.',
      });
      return;
    }

    const clientIp = req.ip || req.socket.remoteAddress || 'unknown';
    const attemptState = recoveryAttemptsByIp.get(clientIp);
    const nowMs = Date.now();
    if (attemptState && attemptState.lockedUntil > nowMs) {
      const waitMin = Math.max(1, Math.ceil((attemptState.lockedUntil - nowMs) / 60000));
      res.status(429).json({
        error: `Çok fazla hatalı deneme yapıldı. Güvenlik kilidi nedeniyle ${waitMin} dakika sonra tekrar deneyin.`,
      });
      return;
    }

    const identifier = String(req.body?.identifier || '').trim();
    const newPassword = String(req.body?.newPassword || '');

    if (!identifier) {
      res.status(400).json({ error: 'Patron kodu veya adı zorunludur.' });
      return;
    }
    if (newPassword.length < 4) {
      res.status(400).json({ error: 'Yeni Patron şifresi en az 4 karakter olmalıdır.' });
      return;
    }

    const normId = normalizeText(identifier);
    const matchesPatron =
      identifier.toUpperCase() === dbState.patronAuth.code.toUpperCase() ||
      normalizeText(dbState.patronAuth.name) === normId;

    if (!matchesPatron) {
      const prevFails = attemptState?.failCount || 0;
      const nextFails = prevFails + 1;
      const lockedUntil = nextFails >= 5 ? nowMs + 15 * 60 * 1000 : 0;
      recoveryAttemptsByIp.set(clientIp, { failCount: nextFails, lockedUntil });

      appendActivityLog(
        dbState,
        { id: 'security', name: 'Güvenlik Kalkanı', role: 'patron' },
        'GÜVENLİK UYARISI',
        `Tek seferlik Patron kurulum tamamlamada hatalı kod/ad denemesi (${nextFails}/5).`
      );
      saveDatabaseAtomic(dbState);

      res.status(401).json({
        error:
          nextFails >= 5
            ? '5 hatalı deneme nedeniyle 15 dakika güvenlik kilidi uygulandı.'
            : 'Girilen Patron kodu veya adı mevcut kayıtla eşleşmedi.',
      });
      return;
    }

    recoveryAttemptsByIp.delete(clientIp);

    const nextPass = hashPassword(newPassword);
    const initialRecoveryKey = generatePatronRecoveryKey();
    const recHash = hashPassword(normalizeRecoveryKey(initialRecoveryKey));
    const nowIso = new Date().toISOString();

    dbState.patronAuth.salt = nextPass.salt;
    dbState.patronAuth.passwordHash = nextPass.hash;
    dbState.patronAuth.recoveryKeySalt = recHash.salt;
    dbState.patronAuth.recoveryKeyHash = recHash.hash;
    dbState.patronAuth.recoveryKeyCreatedAt = nowIso;
    dbState.patronAuth.oneTimeSetupCompleted = true;

    appendActivityLog(
      dbState,
      { id: 'patron', name: dbState.patronAuth.name, role: 'patron' },
      'TEK SEFERLİK KURULUM',
      'Patron tek seferlik şifre yenileme ve ilk kurtarma anahtarı oluşturma işlemini tamamladı (yeniden kullanım kalıcı olarak kilitlendi).'
    );
    saveDatabaseAtomic(dbState);
    createBackupFile(dbState, 'auto');

    const user = resolveSessionUser({ id: 'patron', role: 'patron' })!;
    const token = signSessionToken({
      id: 'patron',
      role: 'patron',
      exp: Date.now() + 12 * 60 * 60 * 1000,
    });

    res.json({
      token,
      snapshot: buildSnapshotForUser(user),
      recoveryKey: initialRecoveryKey,
    });
  });

  app.post('/api/auth/patron/reset-with-recovery', (req, res) => {
    const clientIp = req.ip || req.socket.remoteAddress || 'unknown';
    const attemptState = recoveryAttemptsByIp.get(clientIp);
    const nowMs = Date.now();
    if (attemptState && attemptState.lockedUntil > nowMs) {
      const waitMin = Math.max(1, Math.ceil((attemptState.lockedUntil - nowMs) / 60000));
      res.status(429).json({
        error: `Çok fazla hatalı deneme yapıldı. Güvenlik kilidi nedeniyle ${waitMin} dakika sonra tekrar deneyin.`,
      });
      return;
    }

    if (!dbState.patronAuth) {
      res.status(400).json({
        error:
          'Bu Patron hesabı için henüz Kurtarma Anahtarı oluşturulmamış. Güvenlik gereği uzaktan sıfırlama kapalıdır; ana bilgisayardan "kurulum\\Patron-Sifre-Sifirla.bat" ile sıfırlayın.',
      });
      return;
    }

    const identifier = String(req.body?.identifier || '').trim();
    const rawRecoveryKey = String(req.body?.recoveryKey || '');
    const newPassword = String(req.body?.newPassword || '');

    if (!identifier || !rawRecoveryKey.trim()) {
      res.status(400).json({ error: 'Patron kodu ve kurtarma anahtarı zorunludur.' });
      return;
    }
    if (newPassword.length < 4) {
      res.status(400).json({ error: 'Yeni Patron şifresi en az 4 karakter olmalıdır.' });
      return;
    }

    const normId = normalizeText(identifier);
    const matchesPatron =
      identifier.toUpperCase() === dbState.patronAuth.code.toUpperCase() ||
      normalizeText(dbState.patronAuth.name) === normId;

    const normalizedKey = normalizeRecoveryKey(rawRecoveryKey);
    const hasStoredKey = Boolean(
      dbState.patronAuth.recoveryKeyHash && dbState.patronAuth.recoveryKeySalt
    );

    if (!hasStoredKey) {
      res.status(400).json({
        error:
          'Bu Patron hesabı için henüz Kurtarma Anahtarı oluşturulmamış. Güvenlik gereği uzaktan sıfırlama kapalıdır; ana bilgisayardan "kurulum\\Patron-Sifre-Sifirla.bat" ile sıfırlayın.',
      });
      return;
    }

    const keyOk =
      matchesPatron &&
      normalizedKey.length >= 12 &&
      verifyPassword(
        normalizedKey,
        dbState.patronAuth.recoveryKeySalt!,
        dbState.patronAuth.recoveryKeyHash!
      );

    if (!keyOk) {
      const prevFails = attemptState?.failCount || 0;
      const nextFails = prevFails + 1;
      const lockedUntil = nextFails >= 5 ? nowMs + 15 * 60 * 1000 : 0;
      recoveryAttemptsByIp.set(clientIp, { failCount: nextFails, lockedUntil });

      appendActivityLog(
        dbState,
        { id: 'security', name: 'Güvenlik Kalkanı', role: 'patron' },
        'GÜVENLİK UYARISI',
        `Hatalı Patron kurtarma anahtarı denemesi (${nextFails}/5).`
      );
      saveDatabaseAtomic(dbState);

      res.status(401).json({
        error:
          nextFails >= 5
            ? '5 hatalı deneme nedeniyle 15 dakika güvenlik kilidi uygulandı.'
            : 'Patron kodu veya kurtarma anahtarı hatalı.',
      });
      return;
    }

    recoveryAttemptsByIp.delete(clientIp);

    const nextPass = hashPassword(newPassword);
    const rotatedKey = generatePatronRecoveryKey();
    const rotatedHash = hashPassword(normalizeRecoveryKey(rotatedKey));

    dbState.patronAuth.salt = nextPass.salt;
    dbState.patronAuth.passwordHash = nextPass.hash;
    dbState.patronAuth.recoveryKeySalt = rotatedHash.salt;
    dbState.patronAuth.recoveryKeyHash = rotatedHash.hash;
    dbState.patronAuth.recoveryKeyCreatedAt = new Date().toISOString();

    appendActivityLog(
      dbState,
      { id: 'patron', name: dbState.patronAuth.name, role: 'patron' },
      'ŞİFRE SIFIRLAMA',
      'Patron, tek kullanımlık kurtarma anahtarı ile yeni şifre oluşturdu (anahtar otomatik yenilendi).'
    );
    saveDatabaseAtomic(dbState);
    createBackupFile(dbState, 'auto');

    const user = resolveSessionUser({ id: 'patron', role: 'patron' })!;
    const token = signSessionToken({
      id: 'patron',
      role: 'patron',
      exp: Date.now() + 12 * 60 * 60 * 1000,
    });

    res.json({
      token,
      snapshot: buildSnapshotForUser(user),
      nextRecoveryKey: rotatedKey,
    });
  });

  /**
   * Tek Birleşik Giriş Uç Noktası:
   * Kullanıcı Patron/Teknisyen seçimi yapmaz; girdiği kod/ad ve şifreye göre
   * sistem otomatik olarak Patron veya ilgili Teknisyen panelini açar.
   */
  app.post('/api/auth/login', (req, res) => {
    const identifier = String(req.body?.identifier || '').trim();
    const password = String(req.body?.password || '');

    if (!identifier || !password) {
      res.status(400).json({ error: 'Kullanıcı kodu/adı ve gizli şifre zorunludur.' });
      return;
    }

    const envCode = dbState.patronResetToFirstRun ? undefined : process.env.PATRON_CODE?.trim();
    const envPass = dbState.patronResetToFirstRun ? undefined : process.env.PATRON_PASSWORD?.trim();
    const normId = normalizeText(identifier);

    const matchesPatronIdentifier = dbState.patronAuth
      ? identifier.toUpperCase() === dbState.patronAuth.code.toUpperCase() ||
        normalizeText(dbState.patronAuth.name) === normId
      : envCode
        ? identifier.toUpperCase() === envCode.toUpperCase()
        : false;

    if (matchesPatronIdentifier) {
      let ok = false;
      if (dbState.patronAuth) {
        ok = verifyPassword(
          password,
          dbState.patronAuth.salt,
          dbState.patronAuth.passwordHash
        );
      } else if (envCode && envPass) {
        const passBufA = Buffer.from(password);
        const passBufB = Buffer.from(envPass);
        ok =
          passBufA.length === passBufB.length &&
          crypto.timingSafeEqual(passBufA, passBufB);
      }
      if (ok) {
        const user = resolveSessionUser({ id: 'patron', role: 'patron' })!;
        appendActivityLog(
          dbState,
          { id: user.id, name: user.name, role: 'patron' },
          'GİRİŞ',
          'Patron sisteme giriş yaptı.'
        );
        saveDatabaseAtomic(dbState);
        const token = signSessionToken({
          id: 'patron',
          role: 'patron',
          exp: Date.now() + 12 * 60 * 60 * 1000,
        });
        res.json({ token, snapshot: buildSnapshotForUser(user) });
        return;
      }
    }

    // Teknisyen eşleştirme (Kod veya Ad Soyad)
    const tech = dbState.technicians.find(
      (t) =>
        t.code.toUpperCase() === identifier.toUpperCase() ||
        normalizeText(t.name) === normId
    );

    if (tech) {
      if (tech.blocked || !tech.active) {
        res.status(403).json({
          error:
            'Hesabınız geçici olarak pasife alınmış veya şifre blokesi uygulanmıştır. Lütfen yönetici ile görüşün.',
        });
        return;
      }
      if (dbState.settings.remotePatronOnlyLock && !isLocalLanRequest(req)) {
        res.status(403).json({
          error:
            'Dış internet üzerinden yalnızca Patron girişi açıktır. Teknisyenler dükkan Wi-Fi ağı üzerinden bağlanmalıdır.',
        });
        return;
      }
      if (verifyPassword(password, tech.salt, tech.passwordHash)) {
        const user = resolveSessionUser({ id: tech.id, role: 'technician' })!;
        appendActivityLog(
          dbState,
          { id: user.id, name: user.name, role: 'technician' },
          'GİRİŞ',
          `Teknisyen ${tech.name} (${tech.code}) giriş yaptı.`
        );
        saveDatabaseAtomic(dbState);
        const token = signSessionToken({
          id: tech.id,
          role: 'technician',
          exp: Date.now() + 12 * 60 * 60 * 1000,
        });
        res.json({ token, snapshot: buildSnapshotForUser(user) });
        return;
      }
    }

    res.status(401).json({ error: 'Kullanıcı kodu/adı veya gizli şifre hatalı.' });
  });

  app.get('/api/snapshot', requireAuth, (req: AuthenticatedRequest, res) => {
    res.json(buildSnapshotForUser(req.authUser!));
  });

  app.patch('/api/profile/me', requireAuth, (req: AuthenticatedRequest, res) => {
    const user = req.authUser!;
    const currentPassword = String(req.body?.currentPassword || '');
    const newPassword = String(req.body?.newPassword || '');
    const newPhone = req.body?.phone !== undefined ? String(req.body.phone).trim() : undefined;

    if (user.role === 'patron') {
      const envCode = process.env.PATRON_CODE?.trim();
      const envPass = process.env.PATRON_PASSWORD?.trim();
      if (!dbState.patronAuth) {
        if (!(envCode && envPass)) {
          res.status(400).json({ error: 'Patron hesabı bulunamadı.' });
          return;
        }
        const passBufA = Buffer.from(currentPassword);
        const passBufB = Buffer.from(envPass);
        const envOk =
          newPassword
            ? passBufA.length === passBufB.length &&
              crypto.timingSafeEqual(passBufA, passBufB)
            : true;
        if (!envOk) {
          res.status(401).json({ error: 'Mevcut şifreniz hatalı.' });
          return;
        }
        const seedPass = newPassword ? currentPassword : envPass;
        const seeded = hashPassword(seedPass);
        dbState.patronAuth = {
          code: envCode.toUpperCase(),
          name: 'Patron',
          salt: seeded.salt,
          passwordHash: seeded.hash,
          claimedAt: new Date().toISOString(),
        };
      }
      if (newPassword) {
        if (
          !verifyPassword(
            currentPassword,
            dbState.patronAuth.salt,
            dbState.patronAuth.passwordHash
          )
        ) {
          res.status(401).json({ error: 'Mevcut şifreniz hatalı.' });
          return;
        }
        if (newPassword.length < 4) {
          res.status(400).json({ error: 'Yeni şifre en az 4 karakter olmalıdır.' });
          return;
        }
        const { salt, hash } = hashPassword(newPassword);
        dbState.patronAuth.salt = salt;
        dbState.patronAuth.passwordHash = hash;
      }
      if (newPhone !== undefined) {
        dbState.patronAuth.phone = newPhone;
      }
      appendActivityLog(dbState, user, 'PROFİL', 'Patron profil/şifre bilgilerini güncelledi.');
      saveDatabaseAtomic(dbState);
      res.json(buildSnapshotForUser(resolveSessionUser({ id: 'patron', role: 'patron' })!));
      return;
    }

    const tech = dbState.technicians.find((t) => t.id === user.id);
    if (!tech) {
      res.status(404).json({ error: 'Teknisyen kaydı bulunamadı.' });
      return;
    }

    if (newPassword) {
      if (!verifyPassword(currentPassword, tech.salt, tech.passwordHash)) {
        res.status(401).json({ error: 'Mevcut şifreniz hatalı.' });
        return;
      }
      if (newPassword.length < 4) {
        res.status(400).json({ error: 'Yeni şifre en az 4 karakter olmalıdır.' });
        return;
      }
      const { salt, hash } = hashPassword(newPassword);
      tech.salt = salt;
      tech.passwordHash = hash;
      tech.encryptedPassword = encryptForPatronVault(newPassword);
    }
    if (newPhone !== undefined) {
      tech.phone = newPhone;
    }

    appendActivityLog(
      dbState,
      user,
      'PROFİL',
      `Teknisyen ${tech.name} kendi iletişim/şifre bilgilerini güncelledi.`
    );
    saveDatabaseAtomic(dbState);
    res.json(buildSnapshotForUser(resolveSessionUser({ id: tech.id, role: 'technician' })!));
  });

  app.post(
    '/api/jobs',
    requireAuth,
    requirePermission('addCustomer'),
    (req: AuthenticatedRequest, res) => {
      const customerName = String(req.body?.customerName || '').trim();
      const customerTcNo = String(req.body?.customerTcNo || '').trim();
      const phone = String(req.body?.phone || '').trim();
      const plate = String(req.body?.plate || '').trim().toUpperCase();
      const chassisNo = String(req.body?.chassisNo || '').trim().toUpperCase();
      const motorModel = String(req.body?.motorModel || '').trim();
      const initialKm = String(req.body?.initialKm || '').trim();
      const existingDamageNote = String(req.body?.existingDamageNote || '').trim();
      const issueDescription = String(req.body?.issueDescription || '').trim();
      const deliveryDate = String(req.body?.deliveryDate || '').trim();
      const status = (req.body?.status || 'Beklemede') as JobStatus;
      const forceDuplicate = Boolean(req.body?.forceDuplicate);
      const rawPrice = Number(req.body?.price || 0);

      if (!customerName || !plate || !motorModel) {
        res.status(400).json({ error: 'Müşteri adı, plaka ve motor modeli zorunludur.' });
        return;
      }

      const duplicate = detectDuplicateCustomerJob(
        { customerName, plate, chassisNo },
        dbState.jobs
      );
      if (duplicate.hasDuplicate && !forceDuplicate) {
        res.status(409).json({
          requiresConfirmation: true,
          duplicate,
          error: duplicate.summaryText,
        });
        return;
      }

      const requestedTechId = String(req.body?.technicianId || '').trim();
      const matchedTech = dbState.technicians.find((t) => t.id === requestedTechId);
      const assignedTechId =
        req.authUser!.role === 'technician'
          ? req.authUser!.id
          : matchedTech?.id || 'tech-ahmet';
      const assignedTechName =
        req.authUser!.role === 'technician'
          ? req.authUser!.name
          : matchedTech?.name || String(req.body?.technicianName || 'Ahmet');

      const now = new Date().toISOString();
      const job: ServiceJob = {
        id: `job-${crypto.randomUUID().slice(0, 8)}`,
        customerId: `cust-${crypto.randomUUID().slice(0, 8)}`,
        customerName,
        customerTcNo,
        phone,
        plate,
        chassisNo,
        motorModel,
        initialKm,
        existingDamageNote,
        price: Number.isFinite(rawPrice) ? Math.max(0, rawPrice) : 0,
        costEstimate: 0,
        technicianId: assignedTechId,
        technicianName: assignedTechName,
        status,
        deliveryDate: deliveryDate || now.slice(0, 10),
        issueDescription,
        completedNotifiedAt: null,
        photos: { front: null, left: null, right: null, back: null, oldPart: null },
        createdAt: now,
        updatedAt: now,
      };

      dbState.jobs.unshift(job);
      appendActivityLog(
        dbState,
        req.authUser!,
        'YENİ İŞ',
        `${customerName} (${plate} - ${motorModel}) için yeni servis kaydı oluşturuldu.`
      );
      saveDatabaseAtomic(dbState);
      res.json({ job, snapshot: buildSnapshotForUser(req.authUser!) });
    }
  );

  app.patch(
    '/api/jobs/:id',
    requireAuth,
    requirePermission('editJobs'),
    (req: AuthenticatedRequest, res) => {
      const job = dbState.jobs.find((j) => j.id === req.params.id);
      if (!job) {
        res.status(404).json({ error: 'İş / müşteri kaydı bulunamadı.' });
        return;
      }
      const user = req.authUser!;
      if (
        user.role === 'technician' &&
        job.technicianId !== user.id &&
        job.technicianName !== user.name &&
        !user.permissions.viewCustomers
      ) {
        res.status(403).json({ error: 'Bu kaydı düzenleme yetkiniz yok.' });
        return;
      }

      const incoming = req.body || {};
      const changes: Record<string, unknown> = {};
      const previousSnapshot: Record<string, unknown> = {};

      const trackString = (key: keyof ServiceJob, uppercase = false) => {
        if (typeof incoming[key] === 'string') {
          const nextVal = uppercase ? incoming[key].trim().toUpperCase() : incoming[key].trim();
          const curVal = String(job[key] || '');
          if (nextVal !== curVal) {
            changes[key] = nextVal;
            previousSnapshot[key] = curVal;
          }
        }
      };

      trackString('customerName');
      trackString('customerTcNo');
      trackString('phone');
      trackString('plate', true);
      trackString('chassisNo', true);
      trackString('motorModel');
      trackString('initialKm');
      trackString('existingDamageNote');
      trackString('deliveryDate');
      trackString('issueDescription');

      if (
        typeof incoming.status === 'string' &&
        ['Beklemede', 'Devam Ediyor', 'Tamamlandı', 'İptal'].includes(incoming.status) &&
        incoming.status !== job.status
      ) {
        changes.status = incoming.status;
        previousSnapshot.status = job.status;
      }

      if (
        typeof incoming.price === 'number' &&
        Number.isFinite(incoming.price) &&
        (user.role === 'patron' || user.canSeePrices)
      ) {
        const nextPrice = Math.max(0, incoming.price);
        if (nextPrice !== (job.price || 0)) {
          changes.price = nextPrice;
          previousSnapshot.price = job.price || 0;
        }
      }

      if (user.role === 'patron' && typeof incoming.technicianId === 'string') {
        const matchedTech = dbState.technicians.find((t) => t.id === incoming.technicianId);
        const nextTechId = matchedTech?.id || incoming.technicianId;
        const nextTechName = matchedTech?.name || String(incoming.technicianName || job.technicianName);
        if (nextTechId !== job.technicianId) {
          changes.technicianId = nextTechId;
          changes.technicianName = nextTechName;
          previousSnapshot.technicianId = job.technicianId;
          previousSnapshot.technicianName = job.technicianName;
        }
      }

      if (Object.keys(changes).length === 0) {
        res.status(400).json({ error: 'Değişiklik yapılan bir alan bulunamadı.' });
        return;
      }

      if (changes.customerName === '' || changes.plate === '' || changes.motorModel === '') {
        res.status(400).json({ error: 'Müşteri adı, plaka ve motor modeli boş bırakılamaz.' });
        return;
      }

      if (user.role === 'patron') {
        Object.assign(job, changes);
        job.updatedAt = new Date().toISOString();
        appendActivityLog(
          dbState,
          user,
          'MÜŞTERİ DÜZENLEME',
          `${job.customerName} (${job.plate}) müşteri/servis bilgileri güncellendi.`
        );
        saveDatabaseAtomic(dbState);
        res.json({ mode: 'applied', snapshot: buildSnapshotForUser(user) });
        return;
      }

      dbState.pendingEdits = dbState.pendingEdits.filter(
        (p) => !(p.targetType === 'job' && p.targetId === job.id && p.requestedById === user.id)
      );
      const pendingRequest: PendingEditRequest = {
        id: `pe-${crypto.randomUUID().slice(0, 8)}`,
        targetType: 'job',
        targetId: job.id,
        targetLabel: `${job.customerName} (${job.plate})`,
        requestedById: user.id,
        requestedByName: user.name,
        requestedAt: new Date().toISOString(),
        changes,
        previousSnapshot,
      };
      dbState.pendingEdits.unshift(pendingRequest);
      appendActivityLog(
        dbState,
        user,
        'ONAY TALEBİ',
        `${user.name}, ${job.customerName} (${job.plate}) kaydı için düzenleme onayı istedi.`
      );
      saveDatabaseAtomic(dbState);
      res.json({
        mode: 'pending_approval',
        pendingRequest,
        snapshot: buildSnapshotForUser(user),
      });
    }
  );

  app.patch(
    '/api/jobs/:id/status',
    requireAuth,
    requirePermission('editJobs'),
    (req: AuthenticatedRequest, res) => {
      const job = dbState.jobs.find((j) => j.id === req.params.id);
      if (!job) {
        res.status(404).json({ error: 'İş kaydı bulunamadı.' });
        return;
      }
      const nextStatus = req.body?.status as JobStatus;
      if (!['Beklemede', 'Devam Ediyor', 'Tamamlandı', 'İptal'].includes(nextStatus)) {
        res.status(400).json({ error: 'Geçersiz iş durumu.' });
        return;
      }
      const prevStatus = job.status;
      job.status = nextStatus;
      job.updatedAt = new Date().toISOString();
      if (req.body?.whatsappNotified && nextStatus === 'Tamamlandı') {
        job.completedNotifiedAt = job.updatedAt;
      }
      appendActivityLog(
        dbState,
        req.authUser!,
        'DURUM',
        `${job.customerName} (${job.plate}) iş durumu "${prevStatus}" → "${nextStatus}" olarak güncellendi.${
          req.body?.whatsappNotified ? ' (WhatsApp bildirimi başlatıldı)' : ''
        }`
      );
      saveDatabaseAtomic(dbState);
      res.json(buildSnapshotForUser(req.authUser!));
    }
  );

  app.post(
    '/api/jobs/:id/whatsapp-notified',
    requireAuth,
    requirePermission('editJobs'),
    (req: AuthenticatedRequest, res) => {
      const job = dbState.jobs.find((j) => j.id === req.params.id);
      if (!job) {
        res.status(404).json({ error: 'İş kaydı bulunamadı.' });
        return;
      }
      job.completedNotifiedAt = new Date().toISOString();
      job.updatedAt = job.completedNotifiedAt;
      appendActivityLog(
        dbState,
        req.authUser!,
        'WHATSAPP',
        `${job.customerName} (${job.plate}) için "Araç Tamamlandı" WhatsApp bildirimi gönderildi.`
      );
      saveDatabaseAtomic(dbState);
      res.json(buildSnapshotForUser(req.authUser!));
    }
  );

  app.post(
    '/api/jobs/:id/photos',
    requireAuth,
    requirePermission('editJobs'),
    (req: AuthenticatedRequest, res) => {
      const job = dbState.jobs.find((j) => j.id === req.params.id);
      if (!job) {
        res.status(404).json({ error: 'İş kaydı bulunamadı.' });
        return;
      }

      const incoming = req.body?.photos as Partial<MotoPhotos> | undefined;
      if (!incoming) {
        res.status(400).json({ error: 'Fotoğraf verisi bulunamadı.' });
        return;
      }

      const resolvePhotoSlot = (
        val: string | null | undefined,
        current: string | null
      ): string | null => {
        if (val === undefined) return current;
        if (val === null) return null;
        if (val.startsWith('/api/uploads/')) return val;
        if (val.startsWith('data:image/')) return saveDataUrlUpload(val);
        throw new Error('Desteklenmeyen fotoğraf verisi.');
      };

      try {
        const nextPhotos: MotoPhotos = {
          front: resolvePhotoSlot(incoming.front, job.photos.front),
          left: resolvePhotoSlot(incoming.left, job.photos.left),
          right: resolvePhotoSlot(incoming.right, job.photos.right),
          back: resolvePhotoSlot(incoming.back, job.photos.back),
          oldPart: resolvePhotoSlot(incoming.oldPart, job.photos.oldPart),
        };

        if (!areRequiredMotoPhotosComplete(nextPhotos)) {
          res.status(400).json({
            error:
              'Kaydetmek için Ön, Sol, Sağ ve Arka olmak üzere 4 zorunlu fotoğrafı eklemelisiniz.',
          });
          return;
        }

        job.photos = nextPhotos;
        job.updatedAt = new Date().toISOString();
        appendActivityLog(
          dbState,
          req.authUser!,
          'FOTOĞRAF',
          `${job.customerName} (${job.plate}) için 4 zorunlu teslim fotoğrafı kaydedildi.`
        );
        saveDatabaseAtomic(dbState);
        res.json(buildSnapshotForUser(req.authUser!));
      } catch (err) {
        res.status(400).json({ error: (err as Error).message });
      }
    }
  );

  app.post(
    '/api/logs/print',
    requireAuth,
    requirePermission('printForms'),
    (req: AuthenticatedRequest, res) => {
      const docType = String(req.body?.docType || 'Belge');
      const targetLabel = String(req.body?.targetLabel || '');
      appendActivityLog(
        dbState,
        req.authUser!,
        'YAZDIRMA',
        `${docType} yazdırıldı${targetLabel ? `: ${targetLabel}` : ''}.`
      );
      saveDatabaseAtomic(dbState);
      res.json(buildSnapshotForUser(req.authUser!));
    }
  );

  app.post(
    '/api/parts/scan',
    requireAuth,
    requirePermission('scanBarcode'),
    (req: AuthenticatedRequest, res) => {
      const query = String(req.body?.query || '').trim();
      if (query) {
        dbState.recentPartSearches = [
          query,
          ...dbState.recentPartSearches.filter((q) => q.toLowerCase() !== query.toLowerCase()),
        ].slice(0, 6);
        saveDatabaseAtomic(dbState);
      }
      res.json(buildSnapshotForUser(req.authUser!));
    }
  );

  app.post(
    '/api/parts/:id/adjust',
    requireAuth,
    requirePermission('scanBarcode'),
    (req: AuthenticatedRequest, res) => {
      const part = dbState.parts.find((p) => p.id === req.params.id);
      if (!part) {
        res.status(404).json({ error: 'Parça bulunamadı.' });
        return;
      }
      const delta = Number(req.body?.delta || 0);
      if (![1, -1].includes(delta)) {
        res.status(400).json({ error: 'Geçersiz stok değişimi.' });
        return;
      }
      part.quantity = Math.max(0, part.quantity + delta);
      part.updatedAt = new Date().toISOString();
      appendActivityLog(
        dbState,
        req.authUser!,
        'STOK',
        `${part.name} stoğu ${delta > 0 ? '+1 artırıldı' : '-1 düşüldü'} (Güncel: ${part.quantity}).`
      );
      saveDatabaseAtomic(dbState);
      res.json(buildSnapshotForUser(req.authUser!));
    }
  );

  app.post('/api/categories', requireAuth, requirePatron, (req: AuthenticatedRequest, res) => {
    const rawName = String(req.body?.name || '');
    const name = normalizeCategoryName(rawName);
    const initialSub = String(req.body?.initialSubcategory || '').trim();
    if (name.length < 2) {
      res.status(400).json({ error: 'Kategori adı en az 2 karakter olmalıdır.' });
      return;
    }
    if (dbState.categories.some((c) => normalizeCategoryName(c.name) === name)) {
      res.status(409).json({ error: 'Bu kategori zaten tanımlı.' });
      return;
    }
    const category: PartCategoryConfig = {
      id: `cat-${crypto.randomUUID().slice(0, 8)}`,
      name,
      subcategories: initialSub ? [initialSub] : [],
    };
    dbState.categories.push(category);
    appendActivityLog(
      dbState,
      req.authUser!,
      'KATEGORİ',
      `Yeni parça kategorisi eklendi: ${name}${initialSub ? ` (Alt bölüm: ${initialSub})` : ''}.`
    );
    saveDatabaseAtomic(dbState);
    res.json(buildSnapshotForUser(req.authUser!));
  });

  app.post(
    '/api/categories/:id/subcategories',
    requireAuth,
    requirePatron,
    (req: AuthenticatedRequest, res) => {
      const cat = dbState.categories.find((c) => c.id === req.params.id);
      if (!cat) {
        res.status(404).json({ error: 'Kategori bulunamadı.' });
        return;
      }
      const subName = String(req.body?.name || '').trim();
      if (subName.length < 2) {
        res.status(400).json({ error: 'Alt bölüm adı en az 2 karakter olmalıdır.' });
        return;
      }
      if (cat.subcategories.some((s) => normalizeText(s) === normalizeText(subName))) {
        res.status(409).json({ error: 'Bu alt bölüm bu kategoride zaten mevcut.' });
        return;
      }
      cat.subcategories.push(subName);
      appendActivityLog(
        dbState,
        req.authUser!,
        'ALT BÖLÜM',
        `${cat.name} kategorisine "${subName}" alt bölümü eklendi.`
      );
      saveDatabaseAtomic(dbState);
      res.json(buildSnapshotForUser(req.authUser!));
    }
  );

  app.delete('/api/categories/:id', requireAuth, requirePatron, (req: AuthenticatedRequest, res) => {
    const idx = dbState.categories.findIndex((c) => c.id === req.params.id);
    if (idx === -1) {
      res.status(404).json({ error: 'Kategori bulunamadı.' });
      return;
    }
    const cat = dbState.categories[idx];
    const inUseCount = dbState.parts.filter((p) => p.category === cat.name).length;
    if (inUseCount > 0) {
      res.status(409).json({
        error: `Bu kategoride ${inUseCount} adet parça bulunuyor; önce parçaları taşıyın veya güncelleyin.`,
      });
      return;
    }
    if (dbState.categories.length <= 1) {
      res.status(400).json({ error: 'En az bir parça kategorisi kalmalıdır.' });
      return;
    }
    dbState.categories.splice(idx, 1);
    appendActivityLog(dbState, req.authUser!, 'KATEGORİ', `${cat.name} kategorisi silindi.`);
    saveDatabaseAtomic(dbState);
    res.json(buildSnapshotForUser(req.authUser!));
  });

  app.post(
    '/api/parts',
    requireAuth,
    requirePermission('manageStock'),
    (req: AuthenticatedRequest, res) => {
      const requestedBarcode = String(req.body?.barcode || '').trim();
      const wantsAutoBarcode = Boolean(req.body?.autoBarcode) || !requestedBarcode;
      const barcode = wantsAutoBarcode
        ? requestedBarcode && !dbState.parts.some((p) => p.barcode === requestedBarcode)
          ? requestedBarcode
          : generateNextPartBarcode(dbState.parts)
        : requestedBarcode;
      const name = String(req.body?.name || '').trim();
      const category = normalizeCategoryName(String(req.body?.category || 'MOTOR')) as PartCategory;
      const subcategory = String(req.body?.subcategory || '').trim();
      const quantity = Math.max(0, Number(req.body?.quantity || 0));
      const minCritical = Math.max(0, Number(req.body?.minCritical ?? 3));
      const costPrice = Math.max(0, Number(req.body?.costPrice || 0));
      const salePrice = Math.max(costPrice, Number(req.body?.salePrice || 0));
      const compatibleModels = String(req.body?.compatibleModels || '').trim();

      if (!barcode || !name) {
        res.status(400).json({ error: 'Barkod ve parça adı zorunludur.' });
        return;
      }
      if (dbState.parts.some((p) => p.barcode === barcode)) {
        res.status(409).json({ error: 'Bu barkoda sahip bir ürün zaten stokta var.' });
        return;
      }

      const part: StockPart = {
        id: `part-${crypto.randomUUID().slice(0, 8)}`,
        barcode,
        name,
        category,
        subcategory: subcategory || undefined,
        quantity,
        minCritical,
        costPrice,
        salePrice,
        compatibleModels: compatibleModels || 'Tüm Modeller',
        updatedAt: new Date().toISOString(),
      };
      dbState.parts.unshift(part);
      appendActivityLog(
        dbState,
        req.authUser!,
        'YENİ PARÇA',
        `${name} (${category}${subcategory ? ` / ${subcategory}` : ''} · ${barcode}) stoka eklendi (${quantity} adet).`
      );
      saveDatabaseAtomic(dbState);
      res.json(buildSnapshotForUser(req.authUser!));
    }
  );

  app.patch(
    '/api/parts/:id',
    requireAuth,
    requirePermission('manageStock'),
    (req: AuthenticatedRequest, res) => {
      const part = dbState.parts.find((p) => p.id === req.params.id);
      if (!part) {
        res.status(404).json({ error: 'Parça bulunamadı.' });
        return;
      }
      const user = req.authUser!;
      const incoming = req.body || {};
      const changes: Record<string, unknown> = {};
      const previousSnapshot: Record<string, unknown> = {};

      if (typeof incoming.name === 'string' && incoming.name.trim() !== part.name) {
        if (!incoming.name.trim()) {
          res.status(400).json({ error: 'Parça adı boş bırakılamaz.' });
          return;
        }
        changes.name = incoming.name.trim();
        previousSnapshot.name = part.name;
      }
      if (typeof incoming.barcode === 'string' && incoming.barcode.trim() !== part.barcode) {
        const nextBarcode = incoming.barcode.trim();
        if (!nextBarcode) {
          res.status(400).json({ error: 'Barkod boş bırakılamaz.' });
          return;
        }
        if (dbState.parts.some((p) => p.id !== part.id && p.barcode === nextBarcode)) {
          res.status(409).json({ error: 'Bu barkod başka bir ürüne ait.' });
          return;
        }
        changes.barcode = nextBarcode;
        previousSnapshot.barcode = part.barcode;
      }
      if (typeof incoming.category === 'string') {
        const nextCat = normalizeCategoryName(incoming.category);
        if (nextCat && nextCat !== part.category) {
          changes.category = nextCat;
          previousSnapshot.category = part.category;
        }
      }
      if (typeof incoming.subcategory === 'string') {
        const nextSub = incoming.subcategory.trim();
        if (nextSub !== (part.subcategory || '')) {
          changes.subcategory = nextSub;
          previousSnapshot.subcategory = part.subcategory || '';
        }
      }
      if (typeof incoming.compatibleModels === 'string') {
        const nextModels = incoming.compatibleModels.trim() || 'Tüm Modeller';
        if (nextModels !== part.compatibleModels) {
          changes.compatibleModels = nextModels;
          previousSnapshot.compatibleModels = part.compatibleModels;
        }
      }
      if (typeof incoming.quantity === 'number' && Number.isFinite(incoming.quantity)) {
        const nextQty = Math.max(0, Math.floor(incoming.quantity));
        if (nextQty !== part.quantity) {
          changes.quantity = nextQty;
          previousSnapshot.quantity = part.quantity;
        }
      }
      if (typeof incoming.minCritical === 'number' && Number.isFinite(incoming.minCritical)) {
        const nextCrit = Math.max(0, Math.floor(incoming.minCritical));
        if (nextCrit !== part.minCritical) {
          changes.minCritical = nextCrit;
          previousSnapshot.minCritical = part.minCritical;
        }
      }
      if (user.role === 'patron' && typeof incoming.costPrice === 'number' && Number.isFinite(incoming.costPrice)) {
        const nextCost = Math.max(0, incoming.costPrice);
        if (nextCost !== (part.costPrice || 0)) {
          changes.costPrice = nextCost;
          previousSnapshot.costPrice = part.costPrice || 0;
        }
      }
      if (
        (user.role === 'patron' || user.canSeePrices) &&
        typeof incoming.salePrice === 'number' &&
        Number.isFinite(incoming.salePrice)
      ) {
        const effectiveCost =
          typeof changes.costPrice === 'number' ? changes.costPrice : part.costPrice || 0;
        const nextSale = Math.max(effectiveCost, incoming.salePrice);
        if (nextSale !== (part.salePrice || 0)) {
          changes.salePrice = nextSale;
          previousSnapshot.salePrice = part.salePrice || 0;
        }
      }

      if (Object.keys(changes).length === 0) {
        res.status(400).json({ error: 'Değişiklik yapılan bir alan bulunamadı.' });
        return;
      }

      if (user.role === 'patron') {
        Object.assign(part, changes);
        part.updatedAt = new Date().toISOString();
        appendActivityLog(
          dbState,
          user,
          'PARÇA DÜZENLEME',
          `${part.name} (${part.barcode}) parça bilgileri güncellendi.`
        );
        saveDatabaseAtomic(dbState);
        res.json({ mode: 'applied', snapshot: buildSnapshotForUser(user) });
        return;
      }

      dbState.pendingEdits = dbState.pendingEdits.filter(
        (p) => !(p.targetType === 'part' && p.targetId === part.id && p.requestedById === user.id)
      );
      const pendingRequest: PendingEditRequest = {
        id: `pe-${crypto.randomUUID().slice(0, 8)}`,
        targetType: 'part',
        targetId: part.id,
        targetLabel: `${part.name} (${part.barcode})`,
        requestedById: user.id,
        requestedByName: user.name,
        requestedAt: new Date().toISOString(),
        changes,
        previousSnapshot,
      };
      dbState.pendingEdits.unshift(pendingRequest);
      appendActivityLog(
        dbState,
        user,
        'ONAY TALEBİ',
        `${user.name}, ${part.name} parçası için düzenleme onayı istedi.`
      );
      saveDatabaseAtomic(dbState);
      res.json({
        mode: 'pending_approval',
        pendingRequest,
        snapshot: buildSnapshotForUser(user),
      });
    }
  );

  app.post(
    '/api/approvals/:id/approve',
    requireAuth,
    requirePatron,
    (req: AuthenticatedRequest, res) => {
      const idx = dbState.pendingEdits.findIndex((p) => p.id === req.params.id);
      if (idx === -1) {
        res.status(404).json({ error: 'Onay bekleyen talep bulunamadı.' });
        return;
      }
      const pending = dbState.pendingEdits[idx];
      if (pending.targetType === 'job') {
        const job = dbState.jobs.find((j) => j.id === pending.targetId);
        if (!job) {
          dbState.pendingEdits.splice(idx, 1);
          saveDatabaseAtomic(dbState);
          res.status(404).json({ error: 'İlgili müşteri/iş kaydı artık mevcut değil.' });
          return;
        }
        Object.assign(job, pending.changes);
        job.updatedAt = new Date().toISOString();
      } else {
        const part = dbState.parts.find((p) => p.id === pending.targetId);
        if (!part) {
          dbState.pendingEdits.splice(idx, 1);
          saveDatabaseAtomic(dbState);
          res.status(404).json({ error: 'İlgili stok parçası artık mevcut değil.' });
          return;
        }
        Object.assign(part, pending.changes);
        part.updatedAt = new Date().toISOString();
      }
      dbState.pendingEdits.splice(idx, 1);
      appendActivityLog(
        dbState,
        req.authUser!,
        'ONAYLANDI',
        `Patron, ${pending.requestedByName} tarafından istenen "${pending.targetLabel}" değişikliğini onayladı.`
      );
      saveDatabaseAtomic(dbState);
      res.json(buildSnapshotForUser(req.authUser!));
    }
  );

  app.post(
    '/api/approvals/:id/reject',
    requireAuth,
    requirePatron,
    (req: AuthenticatedRequest, res) => {
      const idx = dbState.pendingEdits.findIndex((p) => p.id === req.params.id);
      if (idx === -1) {
        res.status(404).json({ error: 'Onay bekleyen talep bulunamadı.' });
        return;
      }
      const [pending] = dbState.pendingEdits.splice(idx, 1);
      appendActivityLog(
        dbState,
        req.authUser!,
        'REDDEDİLDİ',
        `Patron, ${pending.requestedByName} tarafından istenen "${pending.targetLabel}" değişikliğini reddetti.`
      );
      saveDatabaseAtomic(dbState);
      res.json(buildSnapshotForUser(req.authUser!));
    }
  );

  app.post(
    '/api/parts/bulk-raise',
    requireAuth,
    requirePermission('bulkPriceRaise'),
    (req: AuthenticatedRequest, res) => {
      const category = (req.body?.category || 'TÜMÜ') as PartCategory | 'TÜMÜ';
      const mode = req.body?.mode === 'fixed' ? 'fixed' : 'percent';
      const value = Number(req.body?.value || 0);
      if (!Number.isFinite(value) || value <= 0) {
        res.status(400).json({ error: 'Geçerli bir zam oranı veya tutarı girin.' });
        return;
      }
      dbState.parts = applyBulkPriceRaise(dbState.parts, { category, mode, value });
      appendActivityLog(
        dbState,
        req.authUser!,
        'TOPLU ZAM',
        `${category} kategorisine ${mode === 'percent' ? `%${value}` : `${value} TL`} toplu zam uygulandı.`
      );
      saveDatabaseAtomic(dbState);
      res.json(buildSnapshotForUser(req.authUser!));
    }
  );

  app.post(
    '/api/parts/bulk-import',
    requireAuth,
    requirePermission('manageStock'),
    (req: AuthenticatedRequest, res) => {
      const rawRows = Array.isArray(req.body?.rows)
        ? (req.body.rows as StockImportRowInput[])
        : [];
      const mode: BulkStockImportMode =
        req.body?.mode === 'add_quantity' ? 'add_quantity' : 'upsert';

      if (rawRows.length === 0) {
        res.status(400).json({ error: 'Yüklenecek geçerli parça satırı bulunamadı.' });
        return;
      }
      if (rawRows.length > 2000) {
        res.status(400).json({ error: 'Tek seferde en fazla 2000 satır yüklenebilir.' });
        return;
      }

      const user = req.authUser!;
      const result = applyBulkStockImport(dbState.parts, dbState.categories, rawRows, {
        mode,
        canSetCost: user.role === 'patron',
        canSetSale: user.role === 'patron' || user.canSeePrices,
        allowNewCategories: user.role === 'patron',
        idFactory: () => crypto.randomUUID().slice(0, 8),
      });

      dbState.parts = result.parts;
      dbState.categories = result.categories;
      appendActivityLog(
        dbState,
        user,
        'TOPLU STOK EXCEL',
        `Excel üzerinden ${result.addedCount} yeni parça eklendi, ${result.updatedCount} parça güncellendi.`
      );
      saveDatabaseAtomic(dbState);
      res.json({
        addedCount: result.addedCount,
        updatedCount: result.updatedCount,
        createdCategories: result.createdCategories,
        snapshot: buildSnapshotForUser(user),
      });
    }
  );

  app.post('/api/esnaf/sale', requireAuth, requirePatron, (req: AuthenticatedRequest, res) => {
    const mechanicId = String(req.body?.mechanicId || '');
    const partId = String(req.body?.partId || '');
    const quantity = Math.max(1, Math.floor(Number(req.body?.quantity || 1)));
    const paymentMethod = (req.body?.paymentMethod || 'Peşin Nakit') as PaymentMethod;
    const customDiscount = req.body?.customDiscountRate;

    const mechanic = dbState.mechanics.find((m) => m.id === mechanicId);
    const part = dbState.parts.find((p) => p.id === partId);
    if (!mechanic || !part) {
      res.status(404).json({ error: 'Esnaf veya parça bulunamadı.' });
      return;
    }
    if (part.quantity < quantity) {
      res.status(400).json({ error: `Yetersiz stok! Mevcut stok: ${part.quantity} adet.` });
      return;
    }

    const rate = typeof customDiscount === 'number' ? customDiscount : mechanic.discountRate;
    const calc = calculateEsnafSalePrice(part.costPrice || 0, part.salePrice || 0, rate);

    const totalCost = Math.round(calc.costPrice * quantity * 100) / 100;
    const totalList = Math.round(calc.normalSalePrice * quantity * 100) / 100;
    const totalFinal = Math.round(calc.finalSalePrice * quantity * 100) / 100;
    const totalProfit = Math.round((totalFinal - totalCost) * 100) / 100;

    part.quantity -= quantity;
    part.updatedAt = new Date().toISOString();

    if (paymentMethod === 'Veresiye') {
      mechanic.debt = Math.round((mechanic.debt + totalFinal) * 100) / 100;
      mechanic.lastTxLabel = 'Bugün';
    } else {
      mechanic.lastTxLabel = 'Bugün';
    }

    const sale: EsnafSale = {
      id: `es-${crypto.randomUUID().slice(0, 8)}`,
      mechanicId: mechanic.id,
      mechanicName: mechanic.name,
      partId: part.id,
      partName: part.name,
      quantity,
      costPrice: totalCost,
      listPrice: totalList,
      discountRate: calc.effectiveDiscountRate,
      finalPrice: totalFinal,
      profit: totalProfit,
      paymentMethod,
      createdAt: new Date().toISOString(),
    };
    dbState.esnafSales.unshift(sale);
    appendActivityLog(
      dbState,
      req.authUser!,
      'ESNAF SATIŞ',
      `${mechanic.name} → ${quantity}x ${part.name} (${totalFinal} TL · ${paymentMethod})`
    );
    saveDatabaseAtomic(dbState);
    res.json({ sale, calc, snapshot: buildSnapshotForUser(req.authUser!) });
  });

  app.post('/api/esnaf/debt', requireAuth, requirePatron, (req: AuthenticatedRequest, res) => {
    const mechanic = dbState.mechanics.find((m) => m.id === req.body?.mechanicId);
    if (!mechanic) {
      res.status(404).json({ error: 'Usta bulunamadı.' });
      return;
    }
    const mode = req.body?.mode === 'payment' ? 'payment' : 'add';
    const amount = Number(req.body?.amount || 0);
    if (!Number.isFinite(amount) || amount <= 0) {
      res.status(400).json({ error: 'Geçerli bir tutar girin.' });
      return;
    }
    mechanic.debt =
      mode === 'payment'
        ? Math.max(0, Math.round((mechanic.debt - amount) * 100) / 100)
        : Math.round((mechanic.debt + amount) * 100) / 100;
    mechanic.lastTxLabel = 'Bugün';
    if (mechanic.debt === 0) {
      mechanic.delayDays = 0;
    }
    appendActivityLog(
      dbState,
      req.authUser!,
      mode === 'payment' ? 'TAHSİLAT' : 'VERESİYE',
      `${mechanic.name} hesabına ${amount} TL ${
        mode === 'payment' ? 'ödeme alındı' : 'veresiye yazıldı'
      }.`
    );
    saveDatabaseAtomic(dbState);
    res.json(buildSnapshotForUser(req.authUser!));
  });

  app.post('/api/technicians', requireAuth, requirePatron, (req: AuthenticatedRequest, res) => {
    const name = String(req.body?.name || '').trim();
    const code = String(req.body?.code || '').trim().toUpperCase();
    const phone = String(req.body?.phone || '').trim();
    const password = String(req.body?.password || '');
    const permissions = req.body?.permissions as TechnicianPermissions | undefined;

    if (!name || !code || password.length < 4 || !permissions) {
      res.status(400).json({
        error:
          'Teknisyen adı, giriş kodu (min 2 karakter) ve gizli şifre (min 4 karakter) zorunludur.',
      });
      return;
    }
    if (
      dbState.technicians.some(
        (t) => t.code.toUpperCase() === code || normalizeText(t.name) === normalizeText(name)
      )
    ) {
      res.status(409).json({ error: 'Bu kod veya ad ile kayıtlı bir teknisyen zaten var.' });
      return;
    }

    const { salt, hash } = hashPassword(password);
    const tech: StoredTechnician = {
      id: `tech-${crypto.randomUUID().slice(0, 8)}`,
      code,
      name,
      phone,
      active: true,
      blocked: false,
      permissions,
      createdAt: new Date().toISOString(),
      salt,
      passwordHash: hash,
      encryptedPassword: encryptForPatronVault(password),
    };
    dbState.technicians.push(tech);
    appendActivityLog(
      dbState,
      req.authUser!,
      'TEKNİSYEN',
      `Yeni teknisyen eklendi: ${name} (${code}).`
    );
    saveDatabaseAtomic(dbState);
    res.json(buildSnapshotForUser(req.authUser!));
  });

  app.patch(
    '/api/technicians/:id',
    requireAuth,
    requirePatron,
    (req: AuthenticatedRequest, res) => {
      const tech = dbState.technicians.find((t) => t.id === req.params.id);
      if (!tech) {
        res.status(404).json({ error: 'Teknisyen bulunamadı.' });
        return;
      }

      if (typeof req.body?.name === 'string' && req.body.name.trim()) {
        tech.name = req.body.name.trim();
      }
      if (typeof req.body?.code === 'string' && req.body.code.trim()) {
        const nextCode = req.body.code.trim().toUpperCase();
        if (
          dbState.technicians.some((t) => t.id !== tech.id && t.code.toUpperCase() === nextCode)
        ) {
          res.status(409).json({ error: 'Bu kod başka bir teknisyen tarafından kullanılıyor.' });
          return;
        }
        tech.code = nextCode;
      }
      if (typeof req.body?.phone === 'string') {
        tech.phone = req.body.phone.trim();
      }
      if (req.body?.permissions) {
        tech.permissions = req.body.permissions as TechnicianPermissions;
      }
      if (typeof req.body?.active === 'boolean') {
        tech.active = req.body.active;
      }
      if (typeof req.body?.blocked === 'boolean') {
        tech.blocked = req.body.blocked;
      }
      if (typeof req.body?.password === 'string' && req.body.password.length > 0) {
        if (req.body.password.length < 4) {
          res.status(400).json({ error: 'Yeni şifre en az 4 karakter olmalıdır.' });
          return;
        }
        const { salt, hash } = hashPassword(req.body.password);
        tech.salt = salt;
        tech.passwordHash = hash;
        tech.encryptedPassword = encryptForPatronVault(req.body.password);
      }

      appendActivityLog(
        dbState,
        req.authUser!,
        'TEKNİSYEN DÜZENLEME',
        `${tech.name} (${tech.code}) bilgileri/yetkileri güncellendi.${
          tech.blocked ? ' [Şifre Blokesi Aktif]' : ''
        }`
      );
      saveDatabaseAtomic(dbState);
      res.json(buildSnapshotForUser(req.authUser!));
    }
  );

  app.post(
    '/api/technicians/:id/reveal-password',
    requireAuth,
    requirePatron,
    (req: AuthenticatedRequest, res) => {
      const tech = dbState.technicians.find((t) => t.id === req.params.id);
      if (!tech) {
        res.status(404).json({ error: 'Teknisyen bulunamadı.' });
        return;
      }
      const password = decryptFromPatronVault(tech.encryptedPassword);
      if (!password) {
        res.status(404).json({
          error: 'Bu hesap için kayıtlı şifre kasası bulunamadı; yeni şifre atayabilirsiniz.',
        });
        return;
      }
      appendActivityLog(
        dbState,
        req.authUser!,
        'ŞİFRE GÖRÜNTÜLEME',
        `Patron, ${tech.name} (${tech.code}) teknisyeninin şifresini görüntüledi.`
      );
      saveDatabaseAtomic(dbState);
      res.json({ password, snapshot: buildSnapshotForUser(req.authUser!) });
    }
  );

  app.put(
    '/api/settings',
    requireAuth,
    requirePermission('manageSettings'),
    (req: AuthenticatedRequest, res) => {
      const incoming = req.body as Partial<AppSettings>;
      if (
        (incoming.dailyWaitingFee !== undefined || incoming.faultDetectionFee !== undefined) &&
        req.authUser!.role !== 'patron' &&
        !req.authUser!.permissions.editFees
      ) {
        res.status(403).json({ error: 'Ücret düzenleme yetkiniz yok.' });
        return;
      }

      dbState.settings = {
        ...dbState.settings,
        ...(incoming.labelPrinter ? { labelPrinter: incoming.labelPrinter } : {}),
        ...(typeof incoming.labelPrinterName === 'string'
          ? { labelPrinterName: incoming.labelPrinterName }
          : {}),
        ...(incoming.formPrinter ? { formPrinter: incoming.formPrinter } : {}),
        ...(typeof incoming.formPrinterName === 'string'
          ? { formPrinterName: incoming.formPrinterName }
          : {}),
        ...(incoming.formPrintMode ? { formPrintMode: incoming.formPrintMode } : {}),
        ...(incoming.labelSize ? { labelSize: incoming.labelSize } : {}),
        ...(incoming.labelConfig && typeof incoming.labelConfig === 'object'
          ? {
              labelConfig: {
                ...DEFAULT_LABEL_CONFIG,
                ...(dbState.settings.labelConfig || {}),
                brandTitle: String(
                  incoming.labelConfig.brandTitle ??
                    dbState.settings.labelConfig?.brandTitle ??
                    DEFAULT_LABEL_CONFIG.brandTitle
                ).slice(0, 40),
                footerPrefix: String(
                  incoming.labelConfig.footerPrefix ??
                    dbState.settings.labelConfig?.footerPrefix ??
                    DEFAULT_LABEL_CONFIG.footerPrefix
                ).slice(0, 24),
                customNote: String(
                  incoming.labelConfig.customNote ??
                    dbState.settings.labelConfig?.customNote ??
                    ''
                ).slice(0, 60),
                showBrandTitle: Boolean(incoming.labelConfig.showBrandTitle),
                showCategory: Boolean(incoming.labelConfig.showCategory),
                showPrice: Boolean(incoming.labelConfig.showPrice),
                showCompatibleModels: Boolean(incoming.labelConfig.showCompatibleModels),
                fontScale: Math.min(
                  1.3,
                  Math.max(0.8, Number(incoming.labelConfig.fontScale || 1))
                ),
              },
            }
          : {}),
        ...(typeof incoming.dailyWaitingFee === 'number'
          ? { dailyWaitingFee: Math.max(0, incoming.dailyWaitingFee) }
          : {}),
        ...(typeof incoming.faultDetectionFee === 'number'
          ? { faultDetectionFee: Math.max(0, incoming.faultDetectionFee) }
          : {}),
        ...(typeof incoming.patronControlsPriceVisibility === 'boolean' &&
        req.authUser!.role === 'patron'
          ? { patronControlsPriceVisibility: incoming.patronControlsPriceVisibility }
          : {}),
        ...(typeof incoming.remotePatronOnlyLock === 'boolean' &&
        req.authUser!.role === 'patron'
          ? { remotePatronOnlyLock: incoming.remotePatronOnlyLock }
          : {}),
        ...(typeof incoming.whatsappTemplate === 'string' && req.authUser!.role === 'patron'
          ? { whatsappTemplate: incoming.whatsappTemplate }
          : {}),
        ...(typeof incoming.kabulFormTitle === 'string' && req.authUser!.role === 'patron'
          ? { kabulFormTitle: incoming.kabulFormTitle }
          : {}),
        ...(Array.isArray(incoming.kabulFormClauses) && req.authUser!.role === 'patron'
          ? { kabulFormClauses: incoming.kabulFormClauses.map(String) }
          : {}),
        ...(typeof incoming.kayipFormTitle === 'string' && req.authUser!.role === 'patron'
          ? { kayipFormTitle: incoming.kayipFormTitle }
          : {}),
        ...(Array.isArray(incoming.kayipFormClauses) && req.authUser!.role === 'patron'
          ? { kayipFormClauses: incoming.kayipFormClauses.map(String) }
          : {}),
        ...(typeof incoming.backupPhoneAuto === 'boolean'
          ? { backupPhoneAuto: incoming.backupPhoneAuto }
          : {}),
        ...(typeof incoming.backupPcAuto === 'boolean'
          ? { backupPcAuto: incoming.backupPcAuto }
          : {}),
        ...(typeof incoming.backupCloudAuto === 'boolean'
          ? { backupCloudAuto: incoming.backupCloudAuto }
          : {}),
      };

      appendActivityLog(
        dbState,
        req.authUser!,
        'AYARLAR',
        'Yazıcı, ücret, form şablonu veya güvenlik ayarları güncellendi.'
      );
      saveDatabaseAtomic(dbState);
      res.json(buildSnapshotForUser(req.authUser!));
    }
  );

  app.post(
    '/api/backups/create',
    requireAuth,
    requirePatron,
    (req: AuthenticatedRequest, res) => {
      const target = (['local', 'pc', 'cloud', 'auto'].includes(req.body?.target)
        ? req.body.target
        : 'pc') as BackupEntry['target'];
      appendActivityLog(dbState, req.authUser!, 'YEDEKLEME', `Manuel yedek oluşturuldu (${target}).`);
      const entry = createBackupFile(dbState, target);
      res.json({ entry, snapshot: buildSnapshotForUser(req.authUser!) });
    }
  );

  app.get(
    '/api/backups/download',
    requireAuth,
    requirePatron,
    (_req: AuthenticatedRequest, res) => {
      const payload = {
        app: 'EYÜPOĞULLARI MOTORSİKLET',
        exportedAt: new Date().toISOString(),
        target: 'export',
        database: dbState,
      };
      res.setHeader(
        'Content-Disposition',
        `attachment; filename="eyupogullari-yedek-${new Date().toISOString().slice(0, 10)}.json"`
      );
      res.setHeader('Content-Type', 'application/json; charset=utf-8');
      res.send(JSON.stringify(payload, null, 2));
    }
  );

  app.get(
    '/api/backups/file/:filename',
    requireAuth,
    requirePatron,
    (req: AuthenticatedRequest, res) => {
      const filename = path.basename(String(req.params.filename || ''));
      if (!/^eyupogullari-yedek-[a-z]+-[\w-]+\.json$/.test(filename)) {
        res.status(400).json({ error: 'Geçersiz yedek dosya adı.' });
        return;
      }
      const target = path.resolve(BACKUPS_DIR, filename);
      if (!target.startsWith(BACKUPS_DIR + path.sep) || !fs.existsSync(target)) {
        res.status(404).json({ error: 'Yedek dosyası bulunamadı.' });
        return;
      }
      res.download(target, filename);
    }
  );

  app.post(
    '/api/backups/restore',
    requireAuth,
    requirePatron,
    (req: AuthenticatedRequest, res) => {
      try {
        let restoredDb: PersistedDatabase | null = null;
        if (typeof req.body?.filename === 'string') {
          const filename = path.basename(req.body.filename);
          if (!/^eyupogullari-yedek-[a-z]+-[\w-]+\.json$/.test(filename)) {
            res.status(400).json({ error: 'Geçersiz yedek dosya adı.' });
            return;
          }
          const target = path.resolve(BACKUPS_DIR, filename);
          if (!target.startsWith(BACKUPS_DIR + path.sep) || !fs.existsSync(target)) {
            res.status(404).json({ error: 'Yedek dosyası bulunamadı.' });
            return;
          }
          const parsed = JSON.parse(fs.readFileSync(target, 'utf8'));
          restoredDb = parsed.database || parsed;
        } else if (req.body?.backupData) {
          const parsed = req.body.backupData;
          restoredDb = parsed.database || parsed;
        }

        if (
          !restoredDb ||
          !Array.isArray(restoredDb.jobs) ||
          !Array.isArray(restoredDb.parts) ||
          !restoredDb.settings
        ) {
          res.status(400).json({ error: 'Geçersiz yedek dosyası yapısı.' });
          return;
        }

        const activePatronAuth = restoredDb.patronAuth || dbState.patronAuth;
        dbState = {
          ...restoredDb,
          logs: Array.isArray(restoredDb.logs) ? restoredDb.logs : [],
          patronAuth: activePatronAuth,
          updatedAt: new Date().toISOString(),
        };
        appendActivityLog(dbState, req.authUser!, 'GERİ YÜKLEME', 'Veritabanı yedekten geri yüklendi.');
        saveDatabaseAtomic(dbState);
        res.json(buildSnapshotForUser(req.authUser!));
      } catch {
        res.status(400).json({ error: 'Yedek dosyası okunamadı veya bozuk.' });
      }
    }
  );

  app.get(
    '/api/setup/windows-bundle.zip',
    requireAuth,
    requirePatron,
    (req: AuthenticatedRequest, res) => {
      try {
        const rootDir = process.cwd();
        const zipEntries: ZipInputEntry[] = [];
        const rootPrefix = 'Eyupogullari-Motorsiklet-Kurulum';

        const rootFiles = [
          'package.json',
          'package-lock.json',
          'server.ts',
          'tsconfig.json',
          'vite.config.ts',
          'index.html',
          '.env.example',
          'metadata.json',
        ];
        for (const rel of rootFiles) {
          const full = path.join(rootDir, rel);
          if (fs.existsSync(full) && fs.statSync(full).isFile()) {
            const stat = fs.statSync(full);
            zipEntries.push({
              name: `${rootPrefix}/${rel}`,
              data: fs.readFileSync(full),
              mtime: stat.mtime,
            });
          }
        }

        const collectDir = (relDir: string) => {
          const base = path.join(rootDir, relDir);
          if (!fs.existsSync(base)) return;
          const items = fs.readdirSync(base, { withFileTypes: true });
          for (const item of items) {
            if (
              item.name === 'node_modules' ||
              item.name === '.git' ||
              item.name === '.playwright-cli' ||
              item.name === 'data' ||
              item.name === 'aistudio'
            ) {
              continue;
            }
            const nextRel = path.posix.join(relDir.replace(/\\/g, '/'), item.name);
            const fullPath = path.join(rootDir, nextRel);
            if (item.isDirectory()) {
              collectDir(nextRel);
            } else if (item.isFile()) {
              const stat = fs.statSync(fullPath);
              zipEntries.push({
                name: `${rootPrefix}/${nextRel}`,
                data: fs.readFileSync(fullPath),
                mtime: stat.mtime,
              });
            }
          }
        };

        collectDir('src');
        collectDir('public');
        collectDir('kurulum');

        const zipBuffer = buildZipBuffer(zipEntries);
        appendActivityLog(
          dbState,
          req.authUser!,
          'KURULUM PAKETİ',
          `Windows Setup ZIP paketi indirildi (${zipEntries.length} dosya).`
        );
        saveDatabaseAtomic(dbState);

        res.setHeader('Content-Type', 'application/zip');
        res.setHeader(
          'Content-Disposition',
          'attachment; filename="Eyupogullari-Motorsiklet-Kurulum.zip"'
        );
        res.setHeader('Content-Length', String(zipBuffer.length));
        res.send(zipBuffer);
      } catch (err) {
        console.error('Setup ZIP oluşturma hatası:', err);
        res.status(500).json({ error: 'Kurulum paketi oluşturulamadı.' });
      }
    }
  );

  const isProdMode =
    process.env.NODE_ENV === 'production' || process.argv.includes('--prod');

  if (!isProdMode) {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`EYÜPOĞULLARI MOTORSİKLET sunucusu http://localhost:${PORT} adresinde hazır.`);
  });
}

startServer().catch((err) => {
  console.error('Sunucu başlatma hatası:', err);
  process.exit(1);
});
