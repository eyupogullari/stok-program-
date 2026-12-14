export type Role = 'patron' | 'technician';

export interface TechnicianPermissions {
  viewJobs: boolean;
  editJobs: boolean;
  createInvoice: boolean;
  manageStock: boolean;
  viewCustomers: boolean;
  editFees: boolean;
  viewReports: boolean;
  manageSettings: boolean;
  addCustomer: boolean;
  viewPrices: boolean;
  bulkPriceRaise: boolean;
  scanBarcode: boolean;
  printForms: boolean;
}

export interface Technician {
  id: string;
  code: string;
  name: string;
  phone: string;
  active: boolean;
  blocked: boolean;
  permissions: TechnicianPermissions;
  createdAt: string;
}

export type JobStatus = 'Beklemede' | 'Devam Ediyor' | 'Tamamlandı' | 'İptal';

export interface MotoPhotos {
  front: string | null;
  left: string | null;
  right: string | null;
  back: string | null;
  oldPart: string | null;
}

export interface ServiceJob {
  id: string;
  customerId: string;
  customerName: string;
  customerTcNo?: string;
  phone: string;
  plate: string;
  chassisNo: string;
  motorModel: string;
  initialKm?: string;
  existingDamageNote?: string;
  price?: number;
  costEstimate?: number;
  technicianId: string;
  technicianName: string;
  status: JobStatus;
  deliveryDate: string;
  issueDescription: string;
  completedNotifiedAt?: string | null;
  photos: MotoPhotos;
  createdAt: string;
  updatedAt: string;
}

export type PartCategory = string;

export interface PartCategoryConfig {
  id: string;
  name: string;
  subcategories: string[];
}

export interface StockPart {
  id: string;
  barcode: string;
  name: string;
  category: PartCategory;
  subcategory?: string;
  quantity: number;
  minCritical: number;
  costPrice?: number;
  salePrice?: number;
  compatibleModels: string;
  updatedAt: string;
}

export interface JobEditPayload {
  customerName?: string;
  customerTcNo?: string;
  phone?: string;
  plate?: string;
  chassisNo?: string;
  motorModel?: string;
  initialKm?: string;
  existingDamageNote?: string;
  price?: number;
  technicianId?: string;
  technicianName?: string;
  deliveryDate?: string;
  issueDescription?: string;
  status?: JobStatus;
}

export interface PartEditPayload {
  barcode?: string;
  name?: string;
  category?: PartCategory;
  subcategory?: string;
  quantity?: number;
  minCritical?: number;
  costPrice?: number;
  salePrice?: number;
  compatibleModels?: string;
}

export interface PendingEditRequest {
  id: string;
  targetType: 'job' | 'part';
  targetId: string;
  targetLabel: string;
  requestedById: string;
  requestedByName: string;
  requestedAt: string;
  changes: Record<string, unknown>;
  previousSnapshot: Record<string, unknown>;
}

export type MechanicTag = 'Peşin Ödemeci' | 'Sözünde Durur' | 'Geç Ödemeci';

export interface EsnafMechanic {
  id: string;
  initials: string;
  name: string;
  tag: MechanicTag;
  discountRate: number;
  debt: number;
  lastTxLabel: string;
  note: string;
  delayDays: number;
}

export type PaymentMethod = 'Peşin Nakit' | 'Peşin IBAN' | 'Veresiye';

export interface EsnafSale {
  id: string;
  mechanicId: string;
  mechanicName: string;
  partId: string;
  partName: string;
  quantity: number;
  costPrice: number;
  listPrice: number;
  discountRate: number;
  finalPrice: number;
  profit: number;
  paymentMethod: PaymentMethod;
  createdAt: string;
}

export type LabelPrinterType = 'Otomatik Algıla' | 'Termal' | 'Lazer' | 'Mürekkep Püskürtmeli';
export type FormPrinterType = 'Otomatik Algıla' | 'Normal A4' | 'Termal 80mm';
export type FormPrintMode = 'two-part-a4' | 'full-a4' | 'thermal-80mm';
export type LabelSizeType = '50x30' | '40x20' | '60x40' | '80x50';

export interface LabelTemplateConfig {
  brandTitle: string;
  footerPrefix: string;
  customNote: string;
  showBrandTitle: boolean;
  showCategory: boolean;
  showPrice: boolean;
  showCompatibleModels: boolean;
  fontScale: number;
}

export interface AppSettings {
  labelPrinter: LabelPrinterType;
  labelPrinterName: string;
  formPrinter: FormPrinterType;
  formPrinterName: string;
  formPrintMode: FormPrintMode;
  labelSize: LabelSizeType;
  labelConfig?: LabelTemplateConfig;
  dailyWaitingFee: number;
  faultDetectionFee: number;
  patronControlsPriceVisibility: boolean;
  remotePatronOnlyLock: boolean;
  whatsappTemplate: string;
  kabulFormTitle: string;
  kabulFormClauses: string[];
  kayipFormTitle: string;
  kayipFormClauses: string[];
  backupPhoneAuto: boolean;
  backupPcAuto: boolean;
  backupCloudAuto: boolean;
  lastBackupAt: string | null;
}

export type BulkStockImportMode = 'upsert' | 'add_quantity';

export interface StockImportRowInput {
  barcode?: string;
  name: string;
  category: PartCategory;
  subcategory?: string;
  quantity: number;
  minCritical: number;
  costPrice?: number;
  salePrice?: number;
  compatibleModels: string;
}

export interface BackupEntry {
  filename: string;
  createdAt: string;
  sizeBytes: number;
  target: 'local' | 'pc' | 'cloud' | 'auto';
}

export interface ActivityLogEntry {
  id: string;
  timestamp: string;
  actorId: string;
  actorName: string;
  actorRole: Role;
  actionType: string;
  summary: string;
}

export interface SessionUser {
  id: string;
  role: Role;
  code: string;
  name: string;
  phone?: string;
  permissions: TechnicianPermissions;
  canSeePrices: boolean;
}

export interface NetworkShareInfo {
  port: number;
  localUrls: string[];
}

export interface AppDataSnapshot {
  user: SessionUser;
  jobs: ServiceJob[];
  parts: StockPart[];
  categories: PartCategoryConfig[];
  pendingEdits: PendingEditRequest[];
  technicians: Technician[];
  mechanics: EsnafMechanic[];
  esnafSales: EsnafSale[];
  logs: ActivityLogEntry[];
  settings: AppSettings;
  backups: BackupEntry[];
  recentPartSearches: string[];
  monthlyTurnover?: number;
  totalCustomersCount: number;
  networkInfo?: NetworkShareInfo;
  patronHasRecoveryKey?: boolean;
  patronRecoveryKeyCreatedAt?: string | null;
}

