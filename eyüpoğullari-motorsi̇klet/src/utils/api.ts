import type {
  AppDataSnapshot,
  AppSettings,
  BackupEntry,
  EsnafSale,
  JobEditPayload,
  JobStatus,
  MotoPhotos,
  PartCategory,
  PartEditPayload,
  PaymentMethod,
  PendingEditRequest,
  ServiceJob,
  TechnicianPermissions,
} from '../types/app';
import type { DuplicateCheckResult, EsnafDiscountResult } from './pricing';

let inMemoryToken: string | null = null;

export function setAuthToken(token: string | null): void {
  inMemoryToken = token;
}

export function getAuthToken(): string | null {
  return inMemoryToken;
}

async function requestJson<T>(url: string, options: RequestInit = {}): Promise<T> {
  const headers = new Headers(options.headers || {});
  if (!headers.has('Content-Type') && options.body) {
    headers.set('Content-Type', 'application/json');
  }
  if (inMemoryToken) {
    headers.set('Authorization', `Bearer ${inMemoryToken}`);
  }

  const res = await fetch(url, { ...options, headers });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    const err = new Error(data.error || 'İşlem başarısız oldu.') as Error & {
      status?: number;
      payload?: unknown;
    };
    err.status = res.status;
    err.payload = data;
    throw err;
  }
  return data as T;
}

export async function fetchAuthStatus(): Promise<{
  patronClaimed: boolean;
  technicianCount: number;
  oneTimeBootstrapAllowed?: boolean;
}> {
  return requestJson('/api/auth/status');
}

export async function claimPatronAccount(params: {
  code: string;
  name: string;
  password: string;
}): Promise<{ token: string; snapshot: AppDataSnapshot; recoveryKey?: string }> {
  return requestJson('/api/auth/claim-patron', {
    method: 'POST',
    body: JSON.stringify(params),
  });
}

export async function loginAccount(params: {
  identifier: string;
  password: string;
}): Promise<{ token: string; snapshot: AppDataSnapshot }> {
  return requestJson('/api/auth/login', {
    method: 'POST',
    body: JSON.stringify(params),
  });
}

export async function generatePatronRecoveryKeyApi(
  currentPassword: string
): Promise<{ recoveryKey: string; snapshot: AppDataSnapshot }> {
  return requestJson('/api/auth/patron/recovery-key', {
    method: 'POST',
    body: JSON.stringify({ currentPassword }),
  });
}

export async function resetPatronWithRecoveryApi(params: {
  identifier: string;
  recoveryKey: string;
  newPassword: string;
}): Promise<{ token: string; snapshot: AppDataSnapshot; nextRecoveryKey: string }> {
  return requestJson('/api/auth/patron/reset-with-recovery', {
    method: 'POST',
    body: JSON.stringify(params),
  });
}

export async function oneTimeBootstrapPatronApi(params: {
  identifier: string;
  newPassword: string;
}): Promise<{ token: string; snapshot: AppDataSnapshot; recoveryKey: string }> {
  return requestJson('/api/auth/patron/one-time-bootstrap', {
    method: 'POST',
    body: JSON.stringify(params),
  });
}

export async function updateMyProfileApi(params: {
  phone?: string;
  currentPassword?: string;
  newPassword?: string;
}): Promise<AppDataSnapshot> {
  return requestJson('/api/profile/me', {
    method: 'PATCH',
    body: JSON.stringify(params),
  });
}

export async function fetchSnapshot(): Promise<AppDataSnapshot> {
  return requestJson('/api/snapshot');
}

export async function createJobApi(payload: {
  customerName: string;
  customerTcNo?: string;
  phone: string;
  plate: string;
  chassisNo: string;
  motorModel: string;
  initialKm?: string;
  existingDamageNote?: string;
  price?: number;
  technicianId?: string;
  technicianName?: string;
  status: JobStatus;
  deliveryDate: string;
  issueDescription: string;
  forceDuplicate?: boolean;
}): Promise<{ job: ServiceJob; snapshot: AppDataSnapshot }> {
  return requestJson('/api/jobs', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export type DuplicateApiPayload = {
  requiresConfirmation?: boolean;
  duplicate?: DuplicateCheckResult;
  error?: string;
};

export async function updateJobStatusApi(
  jobId: string,
  status: JobStatus,
  whatsappNotified = false
): Promise<AppDataSnapshot> {
  return requestJson(`/api/jobs/${encodeURIComponent(jobId)}/status`, {
    method: 'PATCH',
    body: JSON.stringify({ status, whatsappNotified }),
  });
}

export async function markWhatsAppNotifiedApi(jobId: string): Promise<AppDataSnapshot> {
  return requestJson(`/api/jobs/${encodeURIComponent(jobId)}/whatsapp-notified`, {
    method: 'POST',
  });
}

export async function saveJobPhotosApi(
  jobId: string,
  photos: MotoPhotos
): Promise<AppDataSnapshot> {
  return requestJson(`/api/jobs/${encodeURIComponent(jobId)}/photos`, {
    method: 'POST',
    body: JSON.stringify({ photos }),
  });
}

export async function logPrintActionApi(
  docType: string,
  targetLabel: string
): Promise<AppDataSnapshot> {
  return requestJson('/api/logs/print', {
    method: 'POST',
    body: JSON.stringify({ docType, targetLabel }),
  });
}

export async function recordPartSearchApi(query: string): Promise<AppDataSnapshot> {
  return requestJson('/api/parts/scan', {
    method: 'POST',
    body: JSON.stringify({ query }),
  });
}

export async function adjustPartStockApi(
  partId: string,
  delta: 1 | -1
): Promise<AppDataSnapshot> {
  return requestJson(`/api/parts/${encodeURIComponent(partId)}/adjust`, {
    method: 'POST',
    body: JSON.stringify({ delta }),
  });
}

export async function updateJobApi(
  jobId: string,
  payload: JobEditPayload
): Promise<{
  mode: 'applied' | 'pending_approval';
  pendingRequest?: PendingEditRequest;
  snapshot: AppDataSnapshot;
}> {
  return requestJson(`/api/jobs/${encodeURIComponent(jobId)}`, {
    method: 'PATCH',
    body: JSON.stringify(payload),
  });
}

export async function addCategoryApi(payload: {
  name: string;
  initialSubcategory?: string;
}): Promise<AppDataSnapshot> {
  return requestJson('/api/categories', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export async function addSubcategoryApi(
  categoryId: string,
  name: string
): Promise<AppDataSnapshot> {
  return requestJson(`/api/categories/${encodeURIComponent(categoryId)}/subcategories`, {
    method: 'POST',
    body: JSON.stringify({ name }),
  });
}

export async function deleteCategoryApi(categoryId: string): Promise<AppDataSnapshot> {
  return requestJson(`/api/categories/${encodeURIComponent(categoryId)}`, {
    method: 'DELETE',
  });
}

export async function bulkImportPartsApi(payload: {
  rows: import('../types/app').StockImportRowInput[];
  mode: import('../types/app').BulkStockImportMode;
}): Promise<{
  addedCount: number;
  updatedCount: number;
  createdCategories: string[];
  snapshot: AppDataSnapshot;
}> {
  return requestJson('/api/parts/bulk-import', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export async function addPartApi(payload: {
  barcode?: string;
  autoBarcode?: boolean;
  name: string;
  category: PartCategory;
  subcategory?: string;
  quantity: number;
  minCritical: number;
  costPrice: number;
  salePrice: number;
  compatibleModels: string;
}): Promise<AppDataSnapshot> {
  return requestJson('/api/parts', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export async function updatePartApi(
  partId: string,
  payload: PartEditPayload
): Promise<{
  mode: 'applied' | 'pending_approval';
  pendingRequest?: PendingEditRequest;
  snapshot: AppDataSnapshot;
}> {
  return requestJson(`/api/parts/${encodeURIComponent(partId)}`, {
    method: 'PATCH',
    body: JSON.stringify(payload),
  });
}

export async function approvePendingEditApi(approvalId: string): Promise<AppDataSnapshot> {
  return requestJson(`/api/approvals/${encodeURIComponent(approvalId)}/approve`, {
    method: 'POST',
  });
}

export async function rejectPendingEditApi(approvalId: string): Promise<AppDataSnapshot> {
  return requestJson(`/api/approvals/${encodeURIComponent(approvalId)}/reject`, {
    method: 'POST',
  });
}

export async function bulkRaisePartsApi(payload: {
  category: PartCategory | 'TÜMÜ';
  mode: 'percent' | 'fixed';
  value: number;
}): Promise<AppDataSnapshot> {
  return requestJson('/api/parts/bulk-raise', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export async function createEsnafSaleApi(payload: {
  mechanicId: string;
  partId: string;
  quantity: number;
  paymentMethod: PaymentMethod;
  customDiscountRate?: number;
}): Promise<{
  sale: EsnafSale;
  calc: EsnafDiscountResult;
  snapshot: AppDataSnapshot;
}> {
  return requestJson('/api/esnaf/sale', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export async function adjustEsnafDebtApi(payload: {
  mechanicId: string;
  mode: 'payment' | 'add';
  amount: number;
}): Promise<AppDataSnapshot> {
  return requestJson('/api/esnaf/debt', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export async function addTechnicianApi(payload: {
  name: string;
  code: string;
  phone: string;
  password: string;
  permissions: TechnicianPermissions;
}): Promise<AppDataSnapshot> {
  return requestJson('/api/technicians', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export async function updateTechnicianApi(
  id: string,
  payload: {
    name?: string;
    code?: string;
    phone?: string;
    password?: string;
    permissions?: TechnicianPermissions;
    active?: boolean;
    blocked?: boolean;
  }
): Promise<AppDataSnapshot> {
  return requestJson(`/api/technicians/${encodeURIComponent(id)}`, {
    method: 'PATCH',
    body: JSON.stringify(payload),
  });
}

export async function revealTechnicianPasswordApi(
  id: string
): Promise<{ password: string; snapshot: AppDataSnapshot }> {
  return requestJson(`/api/technicians/${encodeURIComponent(id)}/reveal-password`, {
    method: 'POST',
  });
}

export async function updateSettingsApi(
  payload: Partial<AppSettings>
): Promise<AppDataSnapshot> {
  return requestJson('/api/settings', {
    method: 'PUT',
    body: JSON.stringify(payload),
  });
}

export async function createBackupApi(
  target: BackupEntry['target']
): Promise<{ entry: BackupEntry; snapshot: AppDataSnapshot }> {
  return requestJson('/api/backups/create', {
    method: 'POST',
    body: JSON.stringify({ target }),
  });
}

export async function restoreBackupByFilenameApi(
  filename: string
): Promise<AppDataSnapshot> {
  return requestJson('/api/backups/restore', {
    method: 'POST',
    body: JSON.stringify({ filename }),
  });
}

export async function restoreBackupByJsonApi(
  backupData: unknown
): Promise<AppDataSnapshot> {
  return requestJson('/api/backups/restore', {
    method: 'POST',
    body: JSON.stringify({ backupData }),
  });
}

export async function downloadBackupBlob(filename?: string): Promise<Blob> {
  const url = filename
    ? `/api/backups/file/${encodeURIComponent(filename)}`
    : '/api/backups/download';
  const headers = new Headers();
  if (inMemoryToken) {
    headers.set('Authorization', `Bearer ${inMemoryToken}`);
  }
  const res = await fetch(url, { headers });
  if (!res.ok) {
    throw new Error('Yedek dosyası indirilemedi.');
  }
  return res.blob();
}

export async function downloadWindowsSetupZipBlob(): Promise<Blob> {
  const headers = new Headers();
  if (inMemoryToken) {
    headers.set('Authorization', `Bearer ${inMemoryToken}`);
  }
  const res = await fetch('/api/setup/windows-bundle.zip', { headers });
  if (!res.ok) {
    throw new Error('Windows Setup paketi indirilemedi.');
  }
  return res.blob();
}
